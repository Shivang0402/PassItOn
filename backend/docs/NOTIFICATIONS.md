# Notification delivery

PassItOn creates a separate inbox entry and sends an individual email for each eligible recipient in the originating college. The inbox uses the same event details as the HTML and plain-text email templates. OTPs are sent only by email.

| Event                                                        | Recipients                                                              |
| ------------------------------------------------------------ | ----------------------------------------------------------------------- |
| Listing decision or new request                              | Listing owner                                                           |
| Counteroffer                                                 | Other participant                                                       |
| Reservation, booking, rescheduling, cancellation or handover | Both participants                                                       |
| Issue opened                                                 | Both participants and independent college staff, with separate messages |
| Issue resolved                                               | Both participants                                                       |

Set BREVO_API_KEY and OTP_FROM in backend/.env. OTP_FROM_NAME defaults to PassItOn. Set PUBLIC_SITE_URL to the HTTPS origin of the frontend to enable email buttons. Without a valid origin, messages name the section to open.

The inbox refreshes every 30 seconds and on opening. The API supports unread counts, cursor pagination and marking one or all messages read. Staff alerts require a current staff role.

Marketplace actions complete before notifications are prepared. The server waits for the inbox write and starts email delivery in the background. Failures are logged without retry. Automatic expiry, no-shows and scheduled reminders do not generate notifications.
