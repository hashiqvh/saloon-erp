# Validation — 3 December 2026

- TypeScript typecheck passed.
- Production Next.js build passed, including the WhatsApp webhook route.
- 42 PostgreSQL/unit tests passed: inherited tenant/branch isolation, financial approvals/ledgers and the added salon scenario.
- 8 foundation browser scenarios passed: tenant administration, roles, subscriptions, MFA, custom domains and staff access.
- 3 final salon/finance browser scenarios passed: appointment booking/status/mobile layout; combo editor and inventory receive; expense attachment, approval, partial payment and closing.
- New database assertions cover concurrent booking conflicts, opening hours/time-off, cross-tenant foreign keys, idempotency, immutable stock, negative-stock rejection, advance approval separation, salary recovery, immutable payments, wedding reservation/cancellation, combo duration/price and simulated WhatsApp confirmation/deduplication.
- WhatsApp outbound delivery tested with an injected HTTP stub. No real Meta account, number, token, outbound message or production deployment was used.
- Dependency audit reported zero vulnerabilities after the inherited cross-spawn update.

All tests used the separate local saloon_erp database. Typing-center source files and business database were not changed. Production restore, real WhatsApp delivery and statutory payroll/tax acceptance remain deployment work.

## Navigation performance (2026-12-03)

Warm local development renders against Supabase Mumbai, before/after removal of duplicate session reads and scoped transactions:

| Page | Before | After |
| --- | ---: | ---: |
| Overview | 3.49 s | 2.54 s |
| Clients | 6.12 s | 3.46 s |
| Appointments | 3.81 s | 2.41 s |

These are two-pass browser observations, not latency guarantees; cloud/network load and development compilation vary. Authentication and domain memoization use React's request-scoped cache, not shared persistent caching. Tenant membership, branch access, section permissions, and RLS remain enforced. Navigation also has a streaming loading boundary. Vercel functions are configured for Mumbai (`bom1`) to match the database.

Validation: typecheck, all 42 unit/PostgreSQL security tests (local test database), all three salon browser scenarios (Supabase demo fixtures), and production build passed. Repeated measurement logins reached the demo login rate limit; the demo counter was reset before rerunning the two affected browser scenarios. No rate-limit implementation was changed.


## Dedicated entry pages and mobile UX (2026-12-03)

- Overview appointment creation, treatment creation/editing, and combo creation use dedicated pages with back links.
- Wedding enquiries, staff blocks, inventory products/movements, salary requests, suppliers, expense categories, account creation, direct income, transfers and opening shifts use explicit entry screens reached from header actions.
- Existing operations, idempotency, tenant/branch checks, approval workflows, and finance posting rules are retained. Record-specific review/status actions remain with their records.
- Salon loader uses lightweight CSS animation, a stable accessible status message, and reduced-motion support. No artificial loading delay or progress percentage.
- Verified 12 list/entry routes at 375px with no horizontal overflow; inspected treatment, combo and wedding mobile layouts. Phone forms use single columns and touch-sized controls.
- Latest validation: 42 unit/security tests passed; salon combo/inventory and treatment create/edit/navigation browser scenarios passed; typecheck and production build passed.

The finance browser workflow also passed against the local PostgreSQL test database using the production build: draft expense, private attachment, approval, partial payment, income entry, daily closing and rejection of income in a closed period. Its closing assertion now checks the persisted approval screen after the existing redirect.
