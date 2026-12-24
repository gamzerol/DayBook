# DayBook 🌿

A personal daily planner with collaborative calendars, tasks, routines, productivity insights and a human-approved AI scheduling assistant.

## Stack

- **Web:** Next.js App Router, TypeScript, Tailwind CSS, existing shadcn components, React Hook Form/Zod, TanStack Query, FullCalendar and Recharts.
- **API:** NestJS modular monolith, REST, Passport/JWT, Argon2id, Prisma 7 with the PostgreSQL adapter, Swagger and Vitest.
- **Data/infrastructure:** PostgreSQL 17, pnpm workspaces, Docker Compose, GitHub Actions.
- **AI:** OpenAI Responses API, structured proposals, server-side validation and explicit user approval.

## Local development

Requires Node.js 22.13+ and pnpm 11.25.0, Docker with Compose, and an available host port **5434**.

```bash
npm install -g pnpm@11.25.0
pnpm install --frozen-lockfile
cp .env.example .env
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local
```

Set the same database password in the root `.env` and API `DATABASE_URL`. URL-encode special characters in the URL. Generate a strong signing secret with `openssl rand -base64 32` and set `JWT_ACCESS_SECRET` in the API env. Do not commit any actual env or secret.

```bash
docker compose up -d postgres
pnpm --filter @daybook/api db:deploy
pnpm --filter @daybook/api db:generate
pnpm dev
```

- Web: http://localhost:3000
- API health: http://localhost:4000/api/health
- Swagger development docs: http://localhost:4000/api/docs

Register a new account; no seed data is required. Create a second account to test shared calendars. Invitations appear in the invited user's calendar screen.

## Verification

```bash
pnpm build
pnpm lint
pnpm test
```

For database E2E tests, create a **separate** PostgreSQL database named `daybook_test_db`, copy `apps/api/.env.test.example` to `apps/api/.env.test`, set the URL/secret, and apply migrations to that test database only.

```bash
# Example (adapt credentials/port to your local test database):
cd apps/api
DATABASE_URL=postgresql://daybook:your_password@localhost:5434/daybook_test_db pnpm db:deploy
pnpm test:e2e
cd ../..
```

Browser smoke (use a disposable environment or test DB, because it creates data):

```bash
pnpm --filter @daybook/web exec playwright-core install chromium
# Start API/Web locally with the test DB first.
pnpm --filter @daybook/web test:browser
```

Set `CHROMIUM_PATH` to use an existing Chromium executable. The smoke script does not call the paid AI API.

## Deployment

See [Deployment guide](docs/DEPLOYMENT.md). Local and production Compose definitions are separate. Real deployment requires your hosting account, HTTPS origin, PostgreSQL credentials and (optionally) an OpenAI key. The API/database should not be exposed publicly.

## Technical interview guide

Read [DayBook Technical & Interview Handbook (Türkçe)](docs/TECHNICAL_HANDBOOK_TR.md) for the actual architecture, data modeling, authentication, authorization, SQL, AI planning, trade-offs, code references, and common interview questions.
