# WhatsApp booking setup (Meta Cloud API)

Live delivery is not enabled: no Meta account or business number has been connected yet. The ERP's staff-assisted WhatsApp source and phone booking work without an API account.

1. Create a Meta developer/business app, connect a WhatsApp Business Account and phone number, and obtain its phone-number ID, app secret and a suitable access token. Begin with Meta's test number and approved test recipients.
2. Create a dedicated tenant staff login/role with `appointments.manage`, `customers.create`, `services.view`, plus its selected branch. Do not use a platform user. Configure each business phone ID to exactly one tenant/branch/service user.
3. Set the following **server-only** environment variables (never commit tokens):

```dotenv
WHATSAPP_APP_SECRET=your-meta-app-secret
WHATSAPP_VERIFY_TOKEN=a-random-webhook-verification-token
WHATSAPP_GRAPH_VERSION=v27.0
WHATSAPP_LUMIERE_TOKEN=your-access-token
WHATSAPP_CHANNELS_JSON=[{"phoneId":"123456789","tenantId":"tenant-id","branchId":"branch-id","userId":"service-user-id","tokenEnv":"WHATSAPP_LUMIERE_TOKEN"}]
```

Choose the supported Graph API version shown for your Meta app; v27.0 is the example in the current Meta documentation. All configured numbers must belong to the app whose secret verifies this webhook. Deploy behind HTTPS; set `APP_URL` to the main hostname. Configure callback `https://your-host/api/whatsapp`, supply the verify token, and subscribe to message events. The raw request signature is required. Unknown phone IDs cannot choose another tenant through message text.

4. Run `npm run whatsapp:work` every 10 seconds using your process manager. Each invocation drains up to 100 messages per configured channel. A PostgreSQL advisory lock prevents overlapping workers. Membership, role, subscription and branch are rechecked for each transaction.
5. Customer sends **BOOK**, then a treatment number, date (`YYYY-MM-DD`), available slot number and **CONFIRM**. Menu includes the first 20 active services/combos; slot response includes the first 24 available staff/time combinations. A conversation expires after 15 minutes. Restart with BOOK. Confirmation rechecks current availability and creates a persisted appointment; PostgreSQL prevents double-booking. Cancellation/rescheduling currently goes through salon staff.
6. Verify a real inbound message, confirm that the appointment appears once, confirm the reply arrives, and replay the webhook to verify deduplication before rollout.

Incoming provider IDs are unique. Booking and prepared reply commit together before delivery. Network-ambiguous outbound attempts become `uncertain` and are not automatically resent. A crash during sending leaves `sending`; an operator must check the provider before retrying. Explicit provider rejections retry up to three attempts. The status screen does not claim provider acceptance means delivery/read. Automatic replies older than 23 hours are expired; future outbound reminders need approved templates and appropriate customer consent. No reminders or marketing messages are sent by this implementation.

Primary references:
- [Meta service messages and customer service window](https://developers.facebook.com/documentation/business-messaging/whatsapp/messages/send-messages)
- [Meta webhook verification and signature handling](https://whatsapp.github.io/WhatsApp-Nodejs-SDK/api-reference/webhooks/start/)

The archived Node SDK is not installed; the integration uses HTTPS requests directly.
