### Manual college verification

Admins check campus credentials in person. Do not put identity documents or private details in reasons. New enrollments enter the admin queue automatically. Email verification alone allows profile access and GET /api/items/mine for historical records.

- GET /api/staff/members/pending lists unverified and review accounts.
- PUT /api/staff/members/:id/verification uses the member's verificationRevision as revision.
- GET /api/auth/me includes verificationStatus and verificationReason. After rejection, POST /api/auth/verification/resubmit requests another check of the same credentials.

Before rollout, check existing verified accounts for duplicate college and enrollment pairs. Resolve conflicts before enabling writes and confirm MongoDB built the verified_enrollment partial unique index. No automatic data cleanup is performed.

## Listing moderation

Verified members can post. New and edited listings wait for approval. Editing an available rejected listing resubmits it. Existing available records without moderation fields enter review at revision 0. Claimed records keep their existing lifecycle.

- GET /api/staff/listings/pending lists available submissions for moderators and admins, excluding their own.
- PUT /api/staff/listings/:id/review uses the listing's revision.
- GET /api/items/:id returns approved available listings to verified members of the same college. Search and claims require the same approval. Owners can read rejectionReason through GET /api/items/mine.

Both queues return up to 50 results. Pass ?after=<last _id> for another page. Both decision endpoints accept {"action":"approve","revision":0} or {"action":"reject","revision":0,"reason":"Explain the correction"}. Use the actual revision from the queue. Reasons are required for rejection and limited to 500 characters. Refresh after a 409 conflict.

College admins can read GET /api/staff/members/:id/history and GET /api/staff/listings/:id/history. Each new review decision, role assignment, membership resubmission and listing edit appends an event in the same database write. Events include actor ID, time, action and applicable reason or revision. No earlier history is reconstructed.
