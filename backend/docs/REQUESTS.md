# Requests and reservations

All routes require a verified member session. Send JSON and X-PassItOn: 1 on writes.
PUT /api/items/:id/claim returns 410. Clients must use the following flow.

1. Read the approved listing via GET /api/items/:id.
2. POST /api/items/:id/requests with {"revision":0} using the listing's actual revision. Omit amount for asking price or donation. For a sale, an optional amount must be a positive number with up to two decimal places in the same units as the listing. The server returns requestId, version and amount.
3. GET /api/items/requests lists up to 25 listings in descending ID order. Continue with ?before=<last itemId>. Sellers see all requests on their own listings. Other members see only their own requests. The request \_id is the requestId. Offers are chronological.
4. PUT /api/items/:id/requests/:requestId with {"action":"counter","version":1,"amount":85} or {"action":"accept","version":2}. Use the current offer version. Only the recipient can counter or accept. Donations skip counteroffers. A seller may decline and a buyer may withdraw. Either participant can cancel an accepted reservation. Each action requires the current version. Refresh after a 409 conflict.

Acceptance records the final offer amount as agreedPrice. A single conditional document update checks the revision, request state, offer count and listing availability. Other open requests appear on standby. Cancellation or expiry restores availability and reopens standby requests without accepting any automatically. Edits invalidate earlier requests. New reservations cannot be completed via the legacy received update.

Pilot defaults are two counters per side, one submission per buyer per listing revision, 500 total submissions per listing and 24 hours to schedule. The server checks up to 100 expired reservations on startup and each minute. Deadlines persist across restarts. Booking removes the scheduling deadline. See SCHEDULING.md for appointment and cancellation rules.
