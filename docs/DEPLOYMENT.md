# DayBook deployment guide

## Scope and release process

The repo contains source, a production build, Docker recipes and a CI workflow. No paid hosting account or production database is provisioned by this repository. Configure actual credentials and a domain outside Git.

1. Review the pull request; CI should be green.
2. Choose a Docker host with persistent disk and HTTPS reverse proxy, or deploy the two services to a managed container host. Keep PostgreSQL/ API private.
3. Make a database backup before applying production migrations. Start on an empty PostgreSQL 17 database for a first deployment.
4. Build images once; apply migrations as a release step, before starting the API. Do not run `migrate dev`, `migrate reset` or `db push` against production.
5. Verify health, registration/login, a calendar invitation, a task completion, a habit check-in, and insights. If enabling AI, verify draft generation with a real configured API key and budget.

## Docker host

Copy the production example locally (never commit the result):

```bash
cp .env.production.example .env.production
openssl rand -base64 32
# Edit .env.production: strong DB password, URL-encoded PASSWORD in DATABASE_URL,
# secret, exact HTTPS origin (no subpath), optional AI key.
docker compose --env-file .env.production -f compose.production.yml up -d --build
docker compose --env-file .env.production -f compose.production.yml ps
docker compose --env-file .env.production -f compose.production.yml logs migrate api web
```

The Compose stack exposes only the web service on 127.0.0.1:3000. Install your own HTTPS reverse proxy for the domain and forward to 127.0.0.1:3000. Set `APP_ORIGIN=https://your-domain` exactly (scheme, host and port). Session cookies are Secure in production, so use HTTPS. Preserve the user's Origin header. No browser request should target the internal Nest endpoint directly. Production Swagger is off by default.

The migration service exits successfully before the API starts; PostgreSQL has a persistent named volume. For upgrades, take a backup and deploy the reviewed commit; if an application rollback is needed, keep schema changes backward compatible. Never delete the data volume as part of rollback.

## Managed services

- API: build `Dockerfile.api`; set `DATABASE_URL`, `JWT_ACCESS_SECRET`, token durations, `PORT=4000`, optional model/key. Health: `/api/health`.
- Web: build `Dockerfile.web`; set `API_BASE_URL=https://<internal-api>/api` (or private HTTP within trusted network) and `APP_ORIGIN=https://<public-web>`.
- Database: PostgreSQL 17, restricted network ACL, TLS when remote, backups, least-privilege application user and a migration role if supported.
- Run `pnpm db:deploy` once with release credentials; then start both services.
- Configure secret rotation, production logging, an external health monitor, and rate limits at the edge.

## CI / delivery

GitHub Actions runs frozen dependency install, PostgreSQL migration, unit and DB E2E suites, build, lint, and browser smoke in a disposable database. A separate tag-triggered workflow builds and publishes OCI images only when a release tag is pushed (requires repository package permissions). It does not provision hosting or deploy to a domain automatically. For actual CD, configure a host-specific deployment job and environment approval once the target account is known.

## Production caveats

- Application rate limiting is process-local and may see a shared BFF IP. Use a trusted edge limiter and distributed storage/user-based buckets when scaling.
- Refresh token CAS is database-backed; browser refresh uses Web Locks when available and tab-local single flight. No distributed browser refresh lock on browsers without Web Locks.
- App logs exclude tokens and AI prompt bodies; external telemetry, alerting, backup/restore drills, e-mail verification and password recovery are not configured.
- OpenAI sends task context only when the user requests a draft. Configure your organization's provider data policy and billing; the model call is not required for non-AI functionality.
- Docker recipes require verification on a Docker-capable host. Do not claim a hosted production URL exists until it has actually been deployed and checked.
