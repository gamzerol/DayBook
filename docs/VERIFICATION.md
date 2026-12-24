# Local verification — 2026-12-24

Verified against the actual DayBook repository snapshot and new MVP code on an isolated disposable PostgreSQL database, not the user's local or live database.

| Check | Observed result |
|---|---|
| pnpm frozen install of existing repository and dependency resolution | Passed (pnpm 11.25.0; all new dependency versions locked) |
| Prisma generation and migration deploy | Passed, all 3 migrations on PostgreSQL 17.12 |
| Backend unit suite | Passed: 63 tests, 9 files |
| Backend real-database E2E suite | Passed: 23 tests, 3 files |
| Next.js production build | Passed: 12 routes, TypeScript check |
| NestJS production build | Passed |
| Lint | Passed; one pre-existing unused-variable warning in auth.service.spec.ts |
| API health while production builds run | Passed: database connected |
| Browser smoke against built API/Web | Passed: register/login, HttpOnly cookies, forced access-cookie expiry and refresh rotation, CSRF rejection, task completion, habit check-in, calendar event, insights, settings, mobile width, logout |
| Actual live OpenAI generation | Not run: no real provider key supplied; no paid call made. No-key response and deterministic validation/apply tested. |
| Docker image build / running Compose on production host | Not run: Docker daemon unavailable in this execution environment. Recipes included. |
| Hosted production URL | Not deployed: hosting, domain and secrets not provided. |

The execution runtime used Node 24.24.0; project CI targets Node 22. The browser smoke uses a temporary Chromium build, not a user's real browser profile. CI workflow runs these checks on Node 22 / PostgreSQL 17 with an installed Playwright browser.

Tests run sequentially against a disposable database named `daybook_test_db`. No production secrets, account tokens or test records are shipped. Database performance load testing, independent security audit and operational monitoring are not claimed.
