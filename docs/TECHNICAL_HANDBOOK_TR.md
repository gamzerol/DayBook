# DayBook — Technical & Interview Handbook

**Kapsam:** Kişisel günlük planlama; ortak takvim izinleri, görev ve alışkanlık yönetimi, veri tabanlı üretkenlik analizi, onaylı AI planlama. Goal Management, görev paylaşımı, Google Calendar senkronizasyonu, ödeme, e-posta gönderimi veya gerçek zamanlı WebSocket altyapısı bu MVP'de yoktur.

Bu belge gerçek repodaki implementasyonu açıklar. Tasarım veya performans iddialarını ölçülmüş sonuçlarla karıştırma. Ürün henüz dış bir hosting hesabına deploy edilmediyse "production-ready release candidate" de, "production'da çalışıyor" deme.

## 1. Ürün problemi, müşteri ve CV anlatısı

**Problem:** Bir kullanıcının görevleri, günlük rutinleri ve takvim etkinlikleri farklı araçlara dağılabilir. Ortak bir takvim düzenlenirken kişisel verinin de paylaşılması istenmeyebilir. DayBook tek çalışma alanında planlama ve haftalık geri bildirim sunar.

**Hedef:** Bireysel kullanıcı; ayrıca ortak etkinlik düzenlemek isteyen çiftler, arkadaşlar veya küçük gruplar. Yalnızca özel olarak oluşturulan takvim paylaşılır. Kullanıcının görevleri, rutinleri ve özel takvimi kendisine aittir.

**Farklılaştıran alanlar:** resource-level authorization, atomik session token rotation, ilişkisel veri modeli, timezone-aware analytics, gerçek SQL ile day-spine, AI çıktı doğrulaması ve transaction içinde onaylı calendar write. Bunları "sadece CRUD" ötesinde anlat.

## 2. Mimari

```mermaid
flowchart LR
  A[Browser: Next.js UI] -->|same origin /api| B[Next.js BFF]
  B -->|Authorization Bearer| C[NestJS REST API]
  C --> D[Auth / Sessions]
  C --> E[Calendar / Tasks / Habits / Profile]
  C --> F[Insights / AI Planner]
  D --> G[PrismaService]
  E --> G
  F --> G
  G --> H[(PostgreSQL 17)]
  F -->|draft only| I[OpenAI Responses API]
```

**Yapı:** pnpm monorepo: `apps/web`, `apps/api`. Paketler bağımsız derlenir, aynı lockfile ile reproducible dependency graph sağlanır. Node.js, TypeScript; backend ESM, relative importlar `.js` uzantılıdır. Next mevcut App Router/Cache Components yapılandırması korunur. UI olive/sand ve terracotta renk tokenları, Inter ve Lora ile self-host font paketlerinden yüklenir.

**Neden modular monolith?** Üç haftalık MVP'de servisler tek süreç içinde modülerdir. Her domain'in controller, DTO, service, module sınırı vardır. HTTP, business rule ve DB sorumlulukları ayrılır. Microservice dağıtım/network/consistency maliyetini erken eklemiyoruz; ileride Insights veya AI modülü ayrı iş yüküne taşınabilir. Her modülün veri sahipliği ve authorization sınırı nettir; yine de tek PostgreSQL'i paylaşırız.

**Dependency Injection:** Nest `@Module` providers/imports/exports ile provider graph oluşturur. Service constructor'a PrismaService/ConfigService enjekte edilir. PrismaModule tek PrismaClient / connection pool sağlayan global modüldür (mevcut karar). Controller doğrudan DB erişimi yapmaz. Prisma sorgularının feature service'te bulunması MVP tercihidir; domain karmaşıklığı artarsa repository katmanı ayrılabilir. Vitest'te provider override yapılabilir.

**Neden BFF?** Browser yalnızca Next'in same-origin API rotasına erişir; Nest'e erişim token'ı server-side eklenir. Böylece token JS, localStorage ve client State'e konmaz; CORS konfigürasyonuna ihtiyaç duyulmaz, UI'ya ortak hata formatı verilir. BFF ekstra network hop, timeout ve cookie yönetimi getirir. Asıl güvenlik sınırı Nest'tir; BFF ve UI yetki kontrolünün yerine geçmez.

## 3. API ve request lifecycle

`apps/api/src/main.ts`: /api global prefix, ValidationPipe (whitelist, forbidNonWhitelisted, transform), graceful shutdown, opsiyonel Swagger. DTO'lar class-validator/transformer ile doğrulanır. Body'den userId/ownerId alınmaz; JWT guard'ın doğruladığı CurrentUser'dan türetilir. Nest Controller delegasyon yapar. Service Prisma üzerinden sorgu yapar. DB foreign key/check/unique ile son savunmayı sağlar.

| Özellik | Endpoint |
|---|---|
| Auth | POST /auth/register, /login, /refresh, /logout, /logout-all, /logout-refresh; GET /auth/me |
| Calendar | GET/POST /calendars; PUT/DELETE /calendars/:id |
| Invitation | GET /calendars/invitations; POST /calendars/:id/accept |
| Membership | GET/POST /calendars/:id/members; PATCH/DELETE /calendars/:id/members/:memberId |
| Event | GET /events?start&end; POST /calendars/:id/events; PUT/DELETE /events/:id |
| Task | GET/POST /tasks; PUT/DELETE /tasks/:id; PATCH /tasks/:id/status |
| Habit | GET/POST /habits; PUT/DELETE /habits/:id; PUT /habits/:id/logs |
| Overview | GET /overview |
| Insights | GET /insights?days=7 veya 30 |
| AI | POST /ai-planner/draft, /ai-planner/apply |
| Settings | PUT /profile |
| Health | GET /health |

Nest tarafındaki tüm endpoint'lerin başında /api yer alır. Next BFF aynı yolların izinli olanlarını proxy eder; logout-refresh upstream-only'dir. `apps/web/app/api/[...path]/route.ts` tam bir genel proxy değil: method + path allow-list, segment kısıtı ve JSON body doğrulama içerir. Query string yalnızca izinli endpoint'e aktarılır. Upstream base URL environment aracılığıyla server'da belirlenir.

**Status:** 201 create, 200 read/update/draft, 204 body-less mutation/logout, 400 validation, 401 authentication, 403 origin/explicit forbidden, 404 erişim dışı resource (varlığını ifşa etmemek için), 409 conflict, 429 rate-limit, 502 AI upstream ve 503 service unavailable. API wrapper backend timeout ve network hatalarını normalize eder; 5xx ayrıntıları browser'a sızmaz.

## 4. Authentication ve session lifecycle (kritik mülakat alanı)

Kod: `auth/auth.service.ts`, `auth/strategies/jwt.strategy.ts`, `sessions/sessions.service.ts`, `web/lib/auth/server-session.ts`, `web/lib/api/api-client.ts`.

1. **Register:** email trim/lowercase; Argon2id (salt otomatik), DB unique e-mail, Dto max length. Şifre hash'i saklanır, raw password dönmez. Unique violation P2002 → 409 (concurrent duplicate register).
2. **Login:** hash verify; olmayan kullanıcı için sabit dummy hash ile aynı maliyette verify. Session ID, random 32-byte opaque refresh token (64 hex karakter), SHA-256 hash ve absolute expiry oluşturulur. **Argon2id insan şifresi**, SHA-256 yüksek entropili random refresh token içindir. Access token HS256 ile imzalanır; varsayılan 900 saniye, refresh session 604800 saniye. Payload sub (user), sid (session), email (mevcut kontrat). JWT imzalıdır, şifreli değildir.
3. **Browser:** BFF upstream response'dan JWT/refresh alır, HttpOnly SameSite=Lax Secure (prod) cookie'lere yazar. Cookie expires access JWT exp ve session expiresAt değerine uyar. JSON response yalnızca güvenli kullanıcı alanlarıdır.
4. **Authorization guard:** Passport JWT signature/expiration, ardından DB'deki session aktif mi, userId eşleşiyor mu ve kullanıcı var mı kontrol eder. Logout/revocation access token'ın 15 dakika dolmasını beklemez. Maliyeti her request'te DB kontrolüdür; bilinçli stateful JWT.
5. **Refresh:** access cookie expire veya 401 olduğunda browser client refresh POST yapar. Server eski token hash'i ile session'ı bulur; yeni refresh üretir; `updateMany WHERE id = ... AND refreshTokenHash = oldHash AND revokedAt IS NULL AND expiresAt > now`. count=1 olan tek istek kazanır. Yeniden kullanılan refresh 401 döner; absolute expiry uzatılmaz. Eski token hash'i tutulmadığı için **family replay detection/revocation yok**; CAS sadece rotation ve eşzamanlı yarışı çözer. Bu ayrımı mülakatta dürüstçe belirt.
6. **Concurrent refresh:** aynı tab tek promise, Web Locks destekleyen browser'larda tab'lar arasında lock. BFF refresh sırasında valid access varsa tekrar rotate etmez. Eski refresh ile kaybeden isteğe cookie-clear göndermiyoruz (yeni cookie'yi silebilir). Başarılı refresh sonrası yalnızca 401 alan ilk request bir kez tekrar edilir. Network timeout sonrası non-idempotent mutation körlemesine retry edilmez. Web Locks olmayan browser'larda cross-tab yarış tamamen engellenmez.
7. **Logout:** aktif access token ile revoke current session, yoksa opaque refresh ile revoke; cookies maxAge=0. All devices userId bazlı revokeMany. Browser Query cache temizlenir ve diğer tablar BroadcastChannel ile yeniden yüklenir.
8. **Protected layout:** cookie yoksa Next server redirect; cookie varlığı tek başına authentication değildir. AuthGate `/auth/me` tamamlanana dek gerçek workspace göstermez; her veri API'si JWT guard ile korunur. RSC'de outgoing cookie mutate edilmez; Route Handler yazar.

```mermaid
sequenceDiagram
  participant U as Browser
  participant B as Next BFF
  participant N as Nest
  participant P as Postgres
  U->>B: POST /api/auth/login
  B->>N: POST /api/auth/login
  N->>P: verify user; create session(hash)
  N-->>B: access + refresh + expiry + user
  B-->>U: Set-Cookie (HttpOnly), user
  U->>B: GET /api/tasks
  B->>N: Bearer access JWT
  N->>P: session & user check; owner-scoped task query
  N-->>B: task data
  B-->>U: task data
  U->>B: POST /api/auth/refresh (on 401)
  B->>N: refresh token (server-side)
  N->>P: conditional hash rotation
  N-->>B: rotated tokens, original refresh expiry
  B-->>U: updated cookies
```

**CSRF vs XSS:** HttpOnly JS token erişimini engeller ama XSS ile authenticated action tetiklenmesini tümüyle önlemez. SameSite ve mutation request Origin == configured APP_ORIGIN kontrolü CSRF'e karşı savunma. POST/PUT/PATCH/DELETE'lerde Origin doğrulanır; JSON body tipi ve sınırı kontrol edilir. React text rendering escape eder; AI text HTML olarak inject edilmez. HTTPS zorunlu; secret env. Rate limit login/register/AI; global limiter process-local ve BFF IP'si ortak olabilir. Production multi-instance için dağıtık rate-limit/storage ve güvenilir edge gerekiyor. Password recovery, MFA, verified email, refresh-family revocation ileri aşama.

## 5. Database design

`apps/api/prisma/schema.prisma` + `prisma/migrations/20261224221500_planner/migration.sql`.

```mermaid
erDiagram
  USER ||--o{ SESSION : owns
  USER ||--o{ CALENDAR : owns
  USER ||--o{ CALENDAR_MEMBER : joins
  CALENDAR ||--o{ CALENDAR_MEMBER : grants
  CALENDAR ||--o{ EVENT : contains
  USER ||--o{ EVENT : creates
  USER ||--o{ TASK : owns
  TASK o|--o{ EVENT : schedules
  USER ||--o{ HABIT : owns
  HABIT ||--o{ HABIT_LOG : records
```

| Tablo | Kritik alanlar / invariant |
|---|---|
| users | UUID text PK, normalized email unique, passwordHash, timezone |
| sessions | userId FK, refreshTokenHash unique, expiry/revocation, indexes |
| calendars | ownerId, name, color, isPersonal. Deterministic personal ID ve partial unique ownerId WHERE isPersonal |
| calendar_members | Composite PK (calendarId,userId), role VIEWER/EDITOR, status INVITED/ACCEPTED |
| events | calendarId, creator, title, startsAt, endsAt, allDay, optional taskId; endsAt > startsAt DB check |
| tasks | userId, priority, status, dueDate, completedAt |
| habits | userId, schedule weekdays, startDate, archivedAt |
| habit_logs | Composite PK (habitId,date) → duplicate check-in yok |

**FK ve cascading:** Calendar silinirse ilgili Event/Member silinir. Habit archive soft removal'dır; loglar geçmiş metrik için kalır. Task silinirse bağlantılı Event.taskId set null; takvim etkinliği silinmez. User silme API'si MVP'de yoktur; FK'lar ilişkisel bütünlük sağlar.

**Date vs timestamp:** dueDate ve habit date bir takvim gününü ifade eder, PostgreSQL DATE; kullanıcı timezone değiştirince tarih string'i kaymamalıdır. Timed event UTC instant, TIMESTAMPTZ; IANA timezone UI'da ve SQL boundaries'de kullanılır. all-day event için UTC-midnight date-only bounds (exclusive end) saklanır; FullCalendar'a date-only verilir. Interval overlap: startsAt < queryEnd AND endsAt > queryStart, [start,end) semantiği. Bitişin bir sonraki etkinliğe eşit olması çakışma değildir. DST'de 23/25 saatlik gün olabilir; SQL'de her lokal gün sınırı ayrı `AT TIME ZONE` ile çevrilir.

**Indexler:** calendar owner, member (userId,status), event (calendarId,startsAt) ve (calendarId,endsAt), task (userId,status,dueDate) ve (userId,completedAt), habit (userId,archivedAt), unique composite log key. Erişim filtresi ve tarih aralığına göre seçildi; index disk/write maliyeti vardır. Takvim sorgusunda her iki tarih koşulu için planner uygun index'i seçebilir. `EXPLAIN (ANALYZE, BUFFERS)` ve gerçek workload olmadan performans yüzdesi iddia etme. Task listesi 30 satır sayfalı, deterministik createdAt/id sıralı; offset paging derin sayfalarda pahalılaşır, cursor paging next step. Event listesi 93 günlük aralık ve 2000 kayıt sınırı, yüksek yoğunlukta ayrıca paging gerekir. Habit streak exact hesaplama için geçmiş logları okur; yüksek hacimde SQL/materialized stats veya bounded snapshot mantığı gerekebilir.

**Migration:** Schema deklarasyon; Prisma migrate diff ile SQL üretilir. Existing User/Session migrations değiştirilmez. Yeni migration eklenir, ayrıca Prisma DSL dışında check/partial unique SQL kullanılır. Generated Prisma client commit'lenmez (schema source of truth); build/dev/test'te generate. Production `migrate deploy` yalnız pending migrations, migration history tablosu. Never reset production.

## 6. Shared calendar: resource-level authorization

Kod: `calendars/calendar.service.ts`. Calendar owner yaratır ve üyeleri yönetir. Personal calendar paylaşılmaz (ayrı Shared oluşturulur). Existing DayBook user email'iyle in-app invite; e-posta gönderilmiyor. Invite INVITED → sadece kullanıcı kendi invitation'ını ACCEPTED yapabilir. Viewer read-only. Editor etkinlik ekler/günceller/siler, rol yönetemez. Owner rol değiştirir/siler; kullanıcı kendisi leave/decline edebilir.

| İzin | Owner | Accepted editor | Accepted viewer | Pending/outsider |
|---|---|---|---|---|
| Events read | yes | yes | yes | no |
| Events write | yes | yes | no | no |
| Member list/role/invite | yes | no | no | no |
| Calendar rename/delete | yes | no | no | no |

`accessibleCalendar(userId, edit)` Prisma relation filter'ı: owner OR accepted member ve edit ise EDITOR. List ve mutation where clause'una dahil. User'ın UI'da butonu gizlemek yetmez; malicious istek API'de reddedilir. Resource enumeration önlemek için dış resource'a 404. Event create transaction SERIALIZABLE permission ve insert birlikte; conflict P2034 → 409. Revocation'dan sonra yeni isteklerde permission DB'den okunur.

## 7. Tasks ve habits

Tasks: personal owner-scoped query; search (case-insensitive contains) / status / priority / pagination. TODO, IN_PROGRESS, DONE. completedAt yalnız DONE halinde; yeniden açılınca null. Status PATCH conditional update ile tekrarlanan DONE ilk timestamp'i korur. Bu **current completion snapshot** olduğundan reopened/yeniden done olmuş task'ların tüm transition geçmişi tutulmaz; event-sourcing veya task_status_history daha sonra.

Habits: weekday array (0=Pazar, 6=Cumartesi), startDate, log date. Check-in PUT completed true => composite-key upsert; false => deleteMany. Tekrarlanan PUT aynı sonucu üretir (idempotent). Unscheduled, future veya creation öncesi check-in reddedilir. Streak ardışık **planlanmış günleri** sayar, rest days atlanır; bugün henüz tamamlanmamışsa önceki streak bozulmaz. Schedule geçmiş metrik doğruluğu için creation'dan sonra immutable; değiştirmek için archive + yeni routine. Archive eski logları saklar, archive günü denominator'a dahil. Task/Habit owner filter her sorguda.

## 8. Analytics / SQL: CV'de önemli bölüm

Kod: `insights/insights.service.ts`, `habits/habit.metrics.ts`. SQL tagged template `$queryRaw` bind parametreli, user input string concat yok.

- Period: son 7/30 calendar day, profile timezone, bugün dahil.
- Date spine: `generate_series(start::date,end::date, interval '1 day')` sıfır gözlemli günleri de üretir.
- Task CTE: days LEFT JOIN tasks; userId filtre, DONE ve completedAt [lo,hi), `COUNT(t.id)`. Current state-based completion count. Task CTE ile event CTE ayrı: join fan-out ile çarpılmış count önlenir.
- Calendar CTE: owned calendars timed event duration, local day sınırında `LEAST(end,hi)-GREATEST(start,lo)`; SUM, EXTRACT EPOCH / 60. No event => 0. All-day excluded. Overlapping events süresi toplandığı için bu **planlanan dakika**, focus time veya actual productivity değildir.
- Habits: schedule + start/archive date ile daily scheduled denominator, log count numerator; total adherence = sum(completed)/sum(scheduled) * 100. Denominator zero => null (UI —), 0% diye gösterilmez. Ortalama günlük yüzdeleri almak yerine weighted rate.
- Task breakdown: Prisma groupBy status, mevcut snapshot. Recharts gerçek API response; sahte grafik verisi yok. Overview upcoming events ve kişisel open tasks (overdue, today, no due date) ayrı sınırlı queries.

**SQL örnek mülakat:** "How did you ensure weeks with no completed tasks are visible?" Date spine + LEFT JOIN + count nullable row id. "Why CTE?" Metrik grain'i local day, ayrı aggregation ile duplicate join riskinden kaçınmak. Parametrize query; generated series 30 gün ile bounded. `EXPLAIN ANALYZE` ile index scan vs seq scan ve row estimate incelemek, daha sonra materialized daily fact table gerekirse.

## 9. AI Planning Assistant

Kod: `ai-planner/planner.service.ts` ve `planner.rules.ts`. OpenAI API **Responses** SDK, configured model env, store:false, timeout 20s, max output, retry yok. Kullanıcı açıkça Generate seçerse max 30 açık görev title/id/priority/due date + seçilen zaman aralığı + busy intervals + prompt gönderilir. Shared calendar title/notes ve kişisel e-posta/şifre gönderilmez. Kullanıcı bilgilendirilir. API key sadece API'de. No key => 503; fake AI cevap yok.

1. Input: local day + çalışma saatleri, prompt. Window timezone-aware UTC dönüşür, same local day, 30 gün horizon ve max 24 saat.
2. Model instructions: title/prompt untrusted, existing task IDs only, UTC strings, non-overlap, 15–240 min block, JSON Schema strict.
3. Server parsing: response.output_text JSON parse, schema contract etkili olsa dahi validate. task ID own incomplete task list'te var mı, duplicates, window, min/max duration, overlap. Model önerisi **untrusted data**.
4. UI: summary + reason + bloklar. Kullanıcı istediğini seçer.
5. Apply: server yeni DB sorgusuyla task ownership ve güncel busy intervals kontrol eder. SERIALIZABLE transaction, personal calendar event createMany. Kısmi write yok. Conflict/duplicate/replay 409. HTTP/AI call transaction dışında (connection/lock tutmuyor).
6. Model unavailable/refusal/invalid output => generic 502, user retry. No tool execution, no autonomous write, no external calendar access. Bu bir **human-in-the-loop AI planning workflow**; "autonomous multi-agent" diye pazarlama.

**Limitler:** Model planı optimal olduğunu ispatlamaz. API key olmadığı için canlı provider call doğrulanmadan "AI accuracy ölçtüm" deme. Deterministic rules ve idempotency/concurrency gerçek değer sağlar. İleride eval dataset, cost/rate per user, retry with backoff, prompt/version tracing (PII redaction), availability solver ve authenticated tool calls eklenebilir.

## 10. Frontend architecture

- `app/(auth)`: mevcut login/register, React Hook Form + Zod, async BFF form submit, validation/error UI.
- `app/(workspace)`: sidebar/header shared layout, server cookie presence redirect + AuthGate / auth/me. Actual data only after verified current user.
- `features/planner/components`: her feature screen, query/mutation hooks, reusable Panel/Stat/Notice/Empty. UI state local state, server state TanStack Query. QueryKey includes filters/date range. Mutations invalidate relevant workspace cache (MVP broad invalidation); failure feedback, no optimistic false success. Profile update sets me cache.
- Calendar FullCalendar month/week/day with Luxon IANA timezone plugin, event CRUD, selection/drag, calendar visibility filters, invitation UI. Viewer edit UI disabled; server enforces permissions. All-day exclusive end clearly labeled.
- Recharts insights, responsive grid, accessible form labels/buttons. No fake dashboard data. Sidebar uses authenticated user instead of hard-coded "Gamze".
- Self-host Inter/Lora packages preserve visual identity and avoid Google Fonts build network dependency. Cache Components: dynamic cookie read in Suspense; no user data in static shell; Route Handler no-store.
- Native fetch centralized ApiError and single refresh retry. Tokens never React state/localStorage. BFF has explicit allowlist instead of an arbitrary upstream URL.

## 11. Testing + delivery

- Unit: auth service/controller, refresh utils, sessions/users services and pure dates/habit metrics/AI plan validation. Unit rule test no database required; dependency injection mock for services.
- E2E: Supertest against real Nest app + actual PostgreSQL 17 migrations. Existing auth tests include concurrent refresh one winner, expired tokens, revoke all; new tests include multi-user isolation, pending/accepted viewer/editor role transitions and revocation, idempotent check-in, future dates, archived habit insights, AI apply ownership/replay, profile timezone.
- Browser smoke: real Chromium with Next + Nest production build against disposable DB, verifies auth, cookies/CSRF, screens and signout. Script `apps/web/test/browser-smoke.mjs`. Uses a test account; does not call paid provider. Keep actual result in PR test report.
- CI: frozen lockfile, DB service, migrate only disposable DB, tests, build, lint, browser smoke. Docker separate API/web builds, private network and release migration service. Hosting secrets external. No paid hosting provisioned here.
- Health: current /api/health verifies database. Add distinct liveness/readiness and external monitoring before scaling. API uses Nest enableShutdownHooks to disconnect pool.
- Observability: no token/prompt logging; Nest Observe optional if you want APM, run `npx @nestjs/observe link` yourself from the API project when ready to authorize that integration. Do not enable external telemetry by default. Rule proposal: AI apply must perform zero external model calls; each accepted block must create no more than one event per task/time.

## 12. Teknik mülakat soruları ve örnek cevaplar

1. **Why not microservices?** Domain boundaries clear but workload small; modular monolith keeps deployment/database transactions simple. Split independent workloads based on evidence (scale/latency/ownership).
2. **Why NestJS instead of Express?** Nest gives DI/module graph, guards/pipes/decorators and testing conventions; uses Express adapter underneath. Express can achieve same but conventions manually.
3. **What is dependency injection?** Container constructs provider graph and passes dependencies via constructor; isolates implementation, allows mocks. PrismaService singleton avoids multiple pools.
4. **Guard vs pipe vs interceptor?** Guard decides if request may execute (JWT); pipe validates/transforms arguments (DTO); interceptor wraps execution for response mapping/timing etc. Here error mapping mainly BFF.
5. **How do you stop a user editing an event they don't own?** owner-or-accepted-editor relation filter in DB write; no userId from body. UI is not auth. E2E with stranger/viewer/editor/revocation.
6. **403 vs 404?** unauth 401. For known policy failure 403; for inaccessible resource 404 hides existence. Viewer mutation 404.
7. **Why refresh tokens opaque?** High entropy random string, store only one-way hash, DB session revocable and rotation CAS straightforward. JWT refresh isn't needed.
8. **Why Argon2id vs SHA-256?** Passwords low entropy, Argon2 memory/time expensive. Random refresh token high entropy, SHA-256 appropriate fast lookup. Salt automatically added to password hash.
9. **Race condition on refresh?** Two requests can read same session; conditional update old hash means count=1 only once. Client single-flight/Web Locks avoids redundant rotations. Old-token reuse doesn't revoke family currently.
10. **How do you revoke access token before expiry?** JwtStrategy checks live session from DB on every request. Trade-off DB IO vs immediate revoke.
11. **How do you mitigate CSRF?** HttpOnly alone insufficient; SameSite, strict Origin matching on BFF mutations, same-origin fetch, JSON only. Secure HTTPS production.
12. **Why no localStorage for tokens?** JS/XSS can read them. HttpOnly tokens prevent direct JS theft but XSS can still initiate authorized requests. React escapes, no untrusted HTML.
13. **Why BFF?** same-origin auth cookies and centralized error handling, internal backend URL hidden, no browser bearer. Tradeoff extra hop, shared limiter IP/lock.
14. **How do you handle invalid input?** RHF/Zod UX + independent Nest DTO validation, whitelist & forbid unknown field, domain validation for dates/time zones, FK/check/unique database.
15. **Why PostgreSQL and Prisma?** Relational permissions & logs require compound keys/constraints, transaction correctness, good SQL analytics. Prisma type-safe CRUD and migrations; raw parameterized SQL for analytics where useful.
16. **Explain indexes.** Composite index prefix matches owner/time/status query pattern; DB may choose scan based on distribution. Index maintenance slows writes; measure with EXPLAIN.
17. **What happens when a user shares a calendar?** A membership row INVITED, only recipient accepts. Viewer reads, editor can modify events, owner manages membership. No task/habit sharing.
18. **How do you represent dates across time zones?** SQL Date for date-only, timestamptz instants for events, locale timezone IANA on boundaries/display. End exclusive avoids overlap at adjacent edges; DST via named timezone.
19. **Why composite habit log PK?** Natural uniqueness one habit/day; enables idempotent upsert without duplicate rows under retries.
20. **Why weighted adherence?** Different days may have different scheduled denominators; sum completions/sum scheduled measures actual share of scheduled opportunities, null if none.
21. **How did you avoid counting days without records incorrectly?** generate_series spine, LEFT JOIN, nullable row count, coalesce zero. Aggregate events/tasks separately to avoid cartesian inflation.
22. **What is an AI hallucination risk here?** Invented task IDs/overlapping blocks; strict JSON Schema and deterministic validation. AI output never trusted as DB commands.
23. **Why serializable apply?** Availability check plus write is multi-statement; concurrent plans can otherwise both see free slot. Serializable detects conflicting dependencies; retry/rebuild on 409. No slow model API inside DB transaction.
24. **What is idempotence?** Repeated PUT habit log/state same result, repeated completion retains timestamp. AI apply rejects overlapping replay; not full idempotency-key response replay.
25. **How would you scale?** First profile queries/network; indexes pagination, connection pool, edge/distributed rate limit; move AI job queue if latency and retries matter, precompute analytics only when measured needed. Stateless BFF, shared DB sessions.
26. **What did CI validate?** pnpm frozen install, generated client/migrations, Vitest and real PostgreSQL E2E, build/lint/browser smoke. Deployment secrets config external. CI green vs actual live deployment separate.
27. **What would you improve next?** email verification/recovery, refresh family replay, observability, rate limiter per user and shared storage, cursor paging, activity history/analytics facts, email invitations, recurring event recurrence, model evals.

## 13. English project pitch (60–90 seconds)

"DayBook is a full-stack personal productivity application I developed as a portfolio project using Next.js, NestJS, PostgreSQL and Prisma in a pnpm monorepo. I wanted to go beyond a standard CRUD app, so I structured the API as a modular monolith with server-enforced resource-level permissions for shared calendars. The authentication flow uses short-lived JWT access tokens, database-backed rotating refresh tokens and an HTTP-only-cookie BFF. On the data side, I modeled calendar membership, task state and idempotent habit check-ins, then built timezone-aware productivity metrics using parameterized PostgreSQL queries and date series. I also integrated a human-approved AI planning workflow: the model proposes structured time blocks, the server validates task ownership and availability, and a transaction saves only approved blocks. I verified the core flows using unit and integration tests on real PostgreSQL. A CI pipeline and Docker configuration prepare the application for deployment."

**CV bullets** — choose two/three, and adjust based on actual ownership and testing:
- Designed a modular full-stack planner with Next.js/NestJS, PostgreSQL/Prisma and a pnpm monorepo; implemented private and shared calendars with resource-level viewer/editor authorization.
- Implemented JWT authentication with atomic refresh-token rotation, revocable database sessions, HttpOnly cookie BFF, CSRF origin checks and real PostgreSQL E2E tests.
- Built timezone-aware productivity insights with PostgreSQL date series, SQL aggregations, composite indexes and Recharts.
- Integrated a human-in-the-loop AI scheduling workflow using structured responses, deterministic conflict validation and atomic calendar writes.

**Honest ownership:** The application was developed with AI assistance. Review this guide and trace the source files; be ready to explain the decisions, change a DTO, write/modify a query, reproduce a permission test and debug a migration independently. Do not present AI-generated code as if every line was manually written by you.
