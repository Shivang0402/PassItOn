# Marketplace email

The backend uses the same Brevo HTTP API and sender as login codes. Configure BREVO_API_KEY, OTP_FROM and optionally OTP_FROM_NAME. Keep credentials outside source control.

Set PUBLIC_SITE_URL to the HTTPS origin of the frontend to enable action buttons. Without a valid HTTPS origin, emails name the section to open instead. Sign-in codes never include action links. Both formats use src/services/emailTemplate.ts.

After a successful state change, the controller calls src/services/notifications.ts to look up eligible recipients in the same college. Each address gets a separate HTML email with a plain-text alternative through src/services/mail.ts.

| Event | Recipients |
| --- | --- |
| Listing decision | Owner |
| New request | Owner |
| Counteroffer | Other participant |
| Reservation accepted | Both participants |
| Booking or rescheduling | Both participants, with desk-local times |
| Participant cancellation | Both participants |
| Handover completed | Both participants |
| Issue opened | Both participants and independent college moderators and admins |
| Issue resolved | Both participants, including the cancellation outcome when applicable |

The API waits for recipient lookup and starts delivery without waiting for Brevo. Delivery failures are logged and do not reverse marketplace changes. There is no persistent queue, retry worker or scheduled email. A process restart can interrupt in-flight delivery. The server timer only handles reservation expiry. Automatic expiry, no-shows and reminders do not send mail.

Run npm test from the backend directory to exercise the workflows with mocked Brevo responses.
