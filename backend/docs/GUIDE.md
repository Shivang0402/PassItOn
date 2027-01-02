# PassItOn API walkthrough

Use this guide to complete a sale or donation against a local development database. The [OpenAPI file](openapi.json) lists every request and response. With the server running, [browse the reference](http://localhost:3000/docs) or use the optional [Swagger UI](http://localhost:3000/docs?swagger=1).

## Before the first request

Follow the [setup guide](../../README.md#local-development) for Node 24, MongoDB, a configured Brevo sender and at least one college. Use a different browser profile or cookie jar for the buyer, seller and independent staff member. The first administrator needs [manual setup](RBAC.md). These actions write to the configured database and may send email.

All paths below start at http://localhost:3000/api. Send X-PassItOn: 1 on every POST and PUT, including those without a body. Use JSON unless uploading a photo or roster CSV. Cookies are HTTP-only. Keep the same hostname throughout. Production cookies require HTTPS.

## 1. Sign in and verify membership

Run this example in PowerShell from the repository root. Use an email address that you control.

    $api = "http://localhost:3000/api"
    $headers = @{ "X-PassItOn" = "1" }
    $email = Read-Host "Email"
    $body = @{ email = $email } | ConvertTo-Json
    Invoke-RestMethod "$api/auth/code" -Method Post -Headers $headers -ContentType application/json -Body $body -SessionVariable session
    $code = Read-Host "Six-digit code"
    $body = @{ email = $email; code = $code } | ConvertTo-Json
    $login = Invoke-RestMethod "$api/auth/verify" -Method Post -Headers $headers -ContentType application/json -Body $body -WebSession $session
    if ($login.onboarding) {
      $body = @{ enrollmentNumber = Read-Host "Enrollment number" } | ConvertTo-Json
      Invoke-RestMethod "$api/auth/profile" -Method Post -Headers $headers -ContentType application/json -Body $body -WebSession $session
    } else {
      Invoke-RestMethod "$api/auth/me" -WebSession $session
    }

Complete enrollment within 15 minutes. The verified email and enrollment number must match the [preloaded roster](ROSTER.md). Staff and active registered accounts go directly to the marketplace. Check GET /auth/me with the same cookie.

## 2. Submit and approve

1. Seller sends POST /items with {"title":"Physics textbook","description":"Second edition","price":350}. Use 0 for a donation. For photos use multipart/form-data with the same fields and repeat the image field for up to six files of 5 MiB each. The first photo is the cover. Fetch uploaded images using the returned /uploads/... path on the same origin, outside /api.
2. Independent staff find the submission in GET /staff/listings/pending. PUT /staff/listings/{id}/review with {"action":"approve","revision":0} using the actual listing revision.
3. Buyer searches GET /items?q=physics and opens GET /items/{id}. An edit creates a new revision that requires another review.

## 3. Agree on terms

Buyer sends POST /items/{id}/requests with {"revision":0,"amount":300}. Omit amount for the asking price or a donation. Save requestId and version.

The seller can PUT /items/{id}/requests/{requestId} with {"action":"accept","version":1}. Alternatively, counter with {"action":"counter","amount":325,"version":1}. The buyer can now accept version 2. Use GET /items/requests to refresh the offer history. Only the recipient of the latest offer may accept it.

| Identifier        | Source                                          | Used for                                  |
| ----------------- | ----------------------------------------------- | ----------------------------------------- |
| Listing ID        | Listing \_id                                    | Editing, moderation and requests          |
| Exchange ID       | Accepted requestId or request \_id              | Availability, booking and issue reports   |
| Desk and slot IDs | GET /desks and GET /desks/{id}/slots            | Picking a staffed time                    |
| Appointment ID    | Booking result \_id                             | Check-in, inspection, closure and receipt |
| Issue ID          | Report result issueId or staff queue issue.\_id | Staff resolution                          |

## 4. Book a desk and complete the handover

An admin must first [publish a desk and future slots](SCHEDULING.md). The scheduling deadline is normally 24 hours after acceptance.

1. Seller sends PUT /exchanges/{id}/availability with {"slotIds":["<slotId>"]}. Buyer sends POST /exchanges/{id}/appointments with {"slotId":"<slotId>"}. To move a booking include previousId with the original appointment ID.
2. Use the appointment ID for all remaining actions. GET /appointments/{id} shows the next step.
3. During the slot each participant sends POST /appointments/{id}/pass. Staff send POST /appointments/{id}/check-ins once per person using their side and code. Keep codes private.
4. Buyer sends POST /appointments/{id}/inspection with {"accepted":true} after checking the item.
5. For a sale, the buyer pays directly and the seller sends POST /appointments/{id}/payment only after confirming receipt. Skip this action for donations.
6. After receiving the item, the buyer sends POST /appointments/{id}/possession. Independent staff send POST /appointments/{id}/close. Each participant can retrieve the private record through GET /appointments/{id}.

If a problem arises, stop the handover. Either participant can POST /exchanges/{id}/issues with {"description":"The item differs from the listing."}. See [issue resolution](SCHEDULING.md#report-a-problem) for the staff workflow. The service does not transfer money.

## Troubleshooting

| Status | What to check                                                               |
| ------ | --------------------------------------------------------------------------- |
| 400    | Body, path ID, cursor, code format or required reason                       |
| 401    | Missing session, expired cookie or wrong onboarding stage                   |
| 403    | Write header, college verification, staff role or participant permissions   |
| 404    | Resource ID, college, visibility or current appointment state               |
| 409    | Reload the latest revision, offer, booking or handover step before retrying |
| 410    | Replace direct claiming with POST /items/{id}/requests                      |
| 429    | Wait out the code cooldown or hourly request limit                          |
| 503    | Check Brevo credentials and verified sender configuration                   |

Errors can be JSON or plain text. Inspect the response content type before parsing. The integration suite uses a disposable local MongoDB database and mocked email. See [email behavior](NOTIFICATIONS.md) for delivery limitations.
