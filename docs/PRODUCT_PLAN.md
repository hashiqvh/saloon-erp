# Salon & Beauty ERP

## Scope
Multi-tenant salon/beauty business software, multi-branch, UAE defaults (AED, Asia/Dubai). Independent database and deployment. The typing-center ERP provides the design and security/finance foundation; reference documents describe inherited behavior, not a claim that every salon requirement is finished.

## Implemented first version
Tenant/branch membership, custom roles, platform onboarding, subscriptions, staff access, client directory, treatment catalog, stylist directory, daily appointment booking and status progression. Appointment snapshots preserve treatment name, pre-tax price and duration. An exclusion constraint prevents concurrent overlapping stylist bookings, including across branches. Cancellation/no-show releases the slot. Booking mutations require appointments.manage; viewing requires appointments.view; owner and branch-manager presets have access.

Inherited billing, collections, refunds through approval, suppliers, expenses, cash/bank accounts, shifts, closed-period locks and reports remain available. Appointment completion does not trigger billing. A booking is one treatment or fixed-price combo with one stylist; wedding parties link multiple appointments for multiple stylists.

## Added operational modules
- Slot availability: 15-minute starts, service duration, branch hours/closed weekdays, employee blocks and existing appointments. Sources: phone, reception, WhatsApp and wedding.
- Fixed-price combo packages with snapshotted components and total service time.
- Branch inventory, SKUs, decimal quantities, immutable signed movements and reorder flags. Stock updates and financial posting are separate explicit workflows.
- Wedding enquiries, client/date/venue/ready-by/party size/estimate, reserved stylist appointments, confirmation/completion/cancellation.
- Salary and advance approval/payment register, immutable payments, owner override reasons, signed cash/bank posting, outstanding advance deductions and duplicate-month salary protection. No WPS/statutory payroll calculations.
- Meta WhatsApp webhook, verified signatures, tenant-specific service accounts, durable queue and booking dialogue. Account not connected; live activation remains external setup. See WHATSAPP.md.

## Next milestones
1. Rescheduling history, multiple staff within a single combo, chairs/rooms and client overlap policy.
2. Integrated appointment/retail checkout and automatic consumable depletion instead of separate financial and stock entry.
3. Membership redemption, loyalty, stylist commissions, customer self-service cancellation and reminder templates.
4. Simplify inherited typing-center fields while preserving financial controls and migrations.

## Boundaries
Operational finance, not general ledger/payroll or tax-filing software. No online payment gateway or SMS enabled; WhatsApp integration is implemented but not connected. No production business data copied. Provision and validate separate production infrastructure before launch. Appointments use tenant and branch authorization; a platform administrator receives no default operational appointment access. Current lists cap at 500 and display this limit where applicable; larger salons need paginated/searchable selection.
