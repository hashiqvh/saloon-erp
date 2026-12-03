# Salon ERP
- Read docs/PRODUCT_PLAN.md. This is independent of typing-center-erp; never reuse its environment or live database.
- Read relevant Next.js guides in node_modules/next/dist/docs before changing framework code.
- Preserve tenantAccess on every tenant read/write, scoped transactions and PostgreSQL RLS.
- Never use DIRECT_DATABASE_URL in request handlers. Runtime must be non-owner, NOSUPERUSER, NOBYPASSRLS.
- Operational mutations enter through src/lib/operations.ts. Salon operations delegate to salon-operations.ts after permission and idempotency checks.
- Preserve decimal money, billing snapshots, composite foreign keys, financial integrity triggers, immutable ledgers, approval separation and closed-period locks.
- Appointment conflicts require the database exclusion constraint; application-only checks are insufficient.
- Run typecheck, PostgreSQL security tests, relevant browser tests and production build for permission or authentication changes.
- Preserve the inherited light dashboard design and responsive shell.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
