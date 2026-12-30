# College staff access

## First administrator

Follow [Student Records setup and migration](ROSTER.md). Existing verified staff retain OTP login.

## Staff roles

Users start as students. Verified moderators and admins can read GET /api/staff and supervise independent handovers. Only admins can PUT /api/staff/members/{id}/role with {"role":"moderator"} or {"role":"student"}. The target must be a non-admin at the same college. Promotion requires verified membership. Permissions refresh on the next request.

## Student verification

Only admins manage student records. An exact active roster match verifies enrollment automatically. The server checks eligibility on each protected request. See [Student Records](ROSTER.md) for import rules and migration.

## Listing moderation

Verified members can post. New and edited listings wait for approval. Editing an available rejected listing resubmits it. Existing available records without moderation fields enter review at revision 0. Claimed records keep their existing lifecycle.

- GET /api/staff/listings/pending lists available submissions for moderators and admins, excluding their own.
- PUT /api/staff/listings/:id/review uses the listing's revision.
- GET /api/items/:id returns approved available listings to verified members of the same college. Search and claims require the same approval. Owners can read rejectionReason through GET /api/items/mine.

The listing queue returns up to 50 results. Pass ?after=<last _id> for another page. Both decision endpoints accept {"action":"approve","revision":0} or {"action":"reject","revision":0,"reason":"Explain the correction"}. Use the actual revision from the queue. Reasons are required for rejection and limited to 500 characters. Refresh after a 409 conflict.

College admins can read GET /api/staff/members/:id/history and GET /api/staff/listings/:id/history. Each new review decision, role assignment, and listing edit appends an event in the same database write. Events include actor ID, time, action and applicable reason or revision. No earlier history is reconstructed.
