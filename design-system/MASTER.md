# Salon ERP — Frappe-inspired workspace

The user requested Frappe design on 2026-12-05. Preserve the current WaitHere/Paddlecraft application and its shared Next.js layout.

- Neutral canvas (#fafafa), white content surfaces, subtly tinted sidebar (#f8f8f8), charcoal primary actions, 8px panels and 6–7px controls.
- Inter/system typography. Compact 13–14px desktop UI, clear 24px page headings, readable muted text (#666), and restrained borders instead of decorative shadows.
- Sidebar workspace navigation, a slim breadcrumb header, an account footer, and four mobile navigation tabs. Active navigation follows exact route boundaries.
- Theme variables provide light, dark, and system modes. Never hardcode white dialog backgrounds or low-contrast secondary text.
- Mobile controls use 44px touch targets and 16px form text. Reserve bottom space for tab navigation and safe areas. Tables may scroll within their containers; pages must not overflow.
- Keep visible focus, semantic main/navigation landmarks, a skip link, labels, and reduced-motion support. Use existing Lucide icons.
- Preserve all underlying operational actions, permission checks, and data semantics. Display actual persisted metrics; preview fixtures must never become application data.

Reference: [Frappe UI sidebar anatomy](https://ui.frappe.io/docs/components/sidebar). Apply the visual language to the existing React components; do not introduce the Vue component package.

Validation: current application source passes TypeScript checking. Authenticated Home, Analytics, Ledger and Settings were checked on desktop and at 375px; light/dark presentation inspected. Desktop and keyboard mobile navigation, plus service dialog open/cancel, passed browser smoke checks. The repository-wide production build currently fails on older scripts/tests referencing modules removed before this UI update.
