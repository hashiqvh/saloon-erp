# Tenant website studio

The platform owner signs in at `/login` and is routed to `/platform/websites`. Select a salon to change its theme (Scissor, Botanical, Rose), accent, headline, introduction, about text, photographs and gallery. Publishing controls both the public page and live queue endpoint. Each salon retains its own settings in `Tenant.workflowSettings.website`; other workflow data is preserved. No schema migration is required.

Salon identity, contact information, branch hours and published services come from existing business settings. The public website is at `/<tenant-slug>`. Prices remain decimals until serialized as two-decimal strings. WhatsApp/call actions are enquiries; they do not claim to reserve a slot or create an appointment. The live queue uses the selected branch and reports unavailable status on request errors. Queue polling no longer creates artificial page-view increments every 30 seconds.

See TENANT_DOMAINS.md for DNS verification and hosting requirements. Each tenant supports one custom hostname in addition to its slug URL. No external domain was connected during this implementation.

## Reference evidence

Reference: https://scissor.framer.website/ inspected using the reverse-engineer-anything skill, REA `capture_browser_scenario`.
Evidence: `ev_9cb73f0cc8cea7dbb95dac9178d1b02cc7c1bb313b9d4777d6992c5d754a98ab`.
Observed desktop viewport: 1280 × 720. Screenshot, DOM and accessibility snapshot retained; owned browser cleanup reported `terminated-owned-process`.

Observed structure: photograph-led hero, ivory/brown palette (#f7f5f0, #302c28, #e5d9ca), large sans-serif headlines, numbered sections, expandable service categories, lookbook, booking/contact footer. Adapted to real tenant data and live branch queues; reference reviews, team biographies and before/after claims were not presented as salon facts. Two reference photographs are default template artwork loaded from Framer; replace them with salon-owned images in the editor. The implementation uses its own React/CSS components, not Framer runtime code. Full reference navigation/forms were not exercised; this is a visual adaptation of observed structure.

## Verification (5 December 2026)

- Production build and TypeScript passed.
- Eight website settings/domain unit tests passed.
- Browser checks at 375, 768 and 1440 pixels: no page overflow, mobile menu and section navigation, platform/editor responsiveness.
- Disposable browser fixture: save a theme and headline, preserve unrelated JSON, render changed theme, unpublish page/API, save unverified domain/remove it, revoke platform status and reject subsequent platform access. Fixture cleaned up.
- Public unknown-branch request returns 404; unauthenticated platform requests redirect to login.
- Platform-owner account login verified separately without exposing its password in logs.

### Existing security failures

`tests/security.test.ts` currently fails two checks after the earlier database/code reset: the encryption helper imported by the legacy MFA test no longer exists; PostgreSQL unscoped tenant reads return rows instead of being denied. Read-only inspection found no policies on Tenant, Branch, Service or SalonHours. The runtime database role is non-owner, NOSUPERUSER and NOBYPASSRLS, but those flags do not replace RLS policies. This change uses scoped transactions, explicit tenant filters and platform authorization; the missing database policies still require restoration before treating multi-tenant isolation as production-verified. No unrelated schema or financial policies were changed here.
