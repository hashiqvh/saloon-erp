# Salon & Beauty ERP

Independent multi-tenant Next.js / PostgreSQL ERP, created from the typing-center ERP foundation. Same light canvas, compact navigation, rounded panels, typography, theme switching and finance controls. Runs separately on port **3001**.

## Local development

```sh
npm ci
python3 scripts/local-db.py  # once, creates only saloon_erp + saloon_erp_app
npm run db:generate
npm run db:migrate
npm run db:grants
# Optional demo account. Supply a unique password of at least 12 characters.
DEMO_PASSWORD='your-long-local-password' npm run db:seed
npx tsx scripts/seed-salon.ts
npm run dev
```

Open http://localhost:3001. Demo owner: `owner@example.test`, password supplied to seed. For the prepared local installation, credentials are in ignored `.env.demo`. Create platform administrators with `npm run admin:create` (see script for environment variables); tenants and their owners can then be provisioned in the platform UI.

## Implemented

- Separate platform administration, tenants, subscriptions, roles, branch scopes, owners and staff logins.
- Salon overview and daily appointment list, booking, arrivals, in-service, completion, cancellation and no-shows.
- Stylist assignment with branch validation and concurrent double-booking prevention in PostgreSQL.
- Treatment catalog with editable decimal prices, categories and durations; booking snapshots.
- Client and employee directories; inherited invoices, payments, expenses, accounts, approvals, daily close, reports and audit.
- RLS on tenant data, scoped serializable transactions, idempotent operations and distinct session cookie.

## Salon workflows

- **Phone/reception booking:** choose a client, service or combo, date and available stylist slot. Source is recorded. Availability includes branch opening hours, closed weekdays, staff blocks and current appointments; final booking is revalidated atomically.
- **Combos:** select component treatments, set a fixed combo price; durations add together. Components and prices are snapshotted. One stylist handles the full combo; book separate linked appointments for multiple stylists.
- **Inventory:** products/SKUs by branch, decimal quantities, receive/use/sell/correct movements, low-stock indicators and immutable history. Negative stock is rejected. Stock is separate from invoice/payment posting; enter financial transactions in the corresponding modules.
- **Wedding bookings:** client, party size, event date, ready-by time, venue, estimate and requirements. Link appointments to reserve stylists; confirmation requires reservations, cancellation releases unstarted appointments. Deposits and invoices use the existing finance screens.
- **Salaries/advances:** submit, independently approve (or explicit audited owner override), pay from a branch account. Paid advances accumulate a recoverable balance; salary deductions reduce that balance. Decimal immutable payment records, no duplicate salaries per month, cash availability/shift and period checks. No statutory payroll/WPS generation.
- **WhatsApp:** signed Meta webhook, tenant/branch-specific service identity, durable inbound queue, treatment/date/slot/confirmation dialogue, idempotent booking and outbound delivery state. **Not live until a Meta account, number and credentials are connected.** See [setup](docs/WHATSAPP.md). Phone and staff-assisted WhatsApp bookings work immediately.

Booking does not automatically issue an invoice or collect money. Inventory sales and supplier purchases also require their financial records. Online card payments, loyalty/membership redemption, automatic reminder templates, commission payroll and statutory reporting are not implemented. Some inherited document/billing forms retain typing-center-specific fields pending simplification.

## Checks

```sh
npm run typecheck
npm test
npm run test:e2e -- tests/browser/salon.spec.ts
npm run build
```

The database tests require the isolated local PostgreSQL database and grants. Do not point test commands at a live business database. All schema migrations, including composite foreign keys, financial integrity triggers and RLS, are retained. Migration credentials are used only by setup/maintenance. Runtime uses a non-owner NOSUPERUSER NOBYPASSRLS role. Fresh deployment requires `btree_gist` for appointment exclusion constraints.

# saloon-erp
