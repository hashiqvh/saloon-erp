# Supabase test environment

Project: `saloon-erp-test` (`txrsdgsrlzhiawjjagjv`), Free plan, Mumbai.
The local app on port 3001 now uses this cloud PostgreSQL database. Vercel project: `hashiqs-projects/saloon-erp`; production domain: `saloon-erp-sigma.vercel.app`.

## Connections

- `.env` contains the active environment. `.env.supabase` contains the two cloud connection URLs. Both are private and ignored by Git.
- `DATABASE_URL` connects as `saloon_erp_app`, a non-owner role without superuser, RLS bypass, role creation, or database creation privileges.
- `DIRECT_DATABASE_URL` is the migration/maintenance account, never the request-handler account. It uses Supabase's IPv4-compatible session pooler on port 5432.
- Both URLs require `sslmode=verify-full` and the Supabase root CA in `.data/supabase-ca.crt`. Keep the certificate file available wherever these URLs are used. Vercel uses the public CA bundled at `assets/certs/supabase-ca.crt`, included in server function traces; its database URL uses that relative path.
- Data API is disabled; this app uses its existing authentication, Prisma, and PostgreSQL RLS, not Supabase Auth.
- The session pooler preserves the session-level advisory locks used by the current worker. Do not switch workers to transaction pooling without changing their locking strategy.

## Data and access

All 30 schema migrations and runtime grants have been applied. A fresh salon demo workspace and platform admin were initialized using the existing `.env.demo` login credentials. Existing local records were not copied; the original local database remains intact.

The original local connection configuration is preserved in `.env.local-backup`. To return to local testing, stop the app, restore that file to `.env`, and restart. Preserve the cloud configuration first if adding other environment settings.

## Managed PostgreSQL compatibility

The invitation lookup migrations 002 and 003 set and restore `app.platform` inside a narrow SECURITY DEFINER function. Supabase's managed owner cannot attach that custom setting using ALTER FUNCTION SET. The function restores context on both success and error; security tests check that a lookup cannot leave platform privileges behind. These are fresh-environment migration corrections. Existing installations retain their equivalent original function until explicitly updated; do not reset an existing database to reapply migration history.

## Verification and deployment boundaries

Local PostgreSQL tests, typecheck, and production build were run. Cloud smoke checks verify restricted role flags, forced RLS on core tenant tables, hidden unscoped tenants, and restored invitation context. Run the full test suite against the local test database: its fixture cleanup assumes a local superuser and is unsuitable for the managed cloud owner.

Before using uploads, PDF generation, or WhatsApp delivery on Vercel, configure private object storage, PDF browser support, and a scheduled/hosted WhatsApp outbox worker. WhatsApp still needs a Meta Business account configuration.

Cloud browser checks use longer assertion waits for network round trips:

```sh
E2E_EXPECT_TIMEOUT_MS=15000 npx playwright test tests/browser/salon.spec.ts --timeout=180000
```

The default local assertion wait remains 5 seconds. The cloud booking test exercises login, slots, booking, status changes, and responsive layouts; the operations test covers module screens, combos, and inventory movements.

## Vercel build

`vercel.json` selects Next.js and `npm run build`. Prisma client generation works without the migration-owner URL; migration commands still require it. Production variables are `DATABASE_URL` (restricted role), `AUTH_SECRET`, and `APP_URL`. The prepared `.env.vercel` is ignored by Git and must never be committed. Do not run migrations or demo seeds during the web build.
