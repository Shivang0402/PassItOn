# College staff access

Each account belongs to one college. New accounts and legacy accounts without a role default to student. GET /api/auth/me returns the assigned role. Staff routes also require verified email and verified college membership. The server reloads these fields on every request.

## First administrator

A trusted database operator must independently confirm the person's identity, college membership and authorization to administer that college. In mongosh, select the intended database and substitute the confirmed account and college IDs. Check that exactly one record matched.

```js
db.users.updateOne(
  { _id: ObjectId("<account-id>"), collegeId: ObjectId("<college-id>"),
    isEmailVerified: true, role: { $in: ["student", null] } },
  { $set: { role: "admin", verificationStatus: "verified", verificationMethod: "manual" } }
)
```

## Staff API

Use a signed-in session. Writes require the X-PassItOn header set to 1 and an application/json body.

- GET /api/staff lists verified moderators and admins in the caller's college. Only verified moderators and admins may read it.
- PUT /api/staff/members/:id/role accepts only {"role":"moderator"} or {"role":"student"}. Only verified college admins may change another non-admin member in their college. Appointment requires verified membership and email. Demotion remains possible after verification lapses.
- No API grants admin access. Staff retain ordinary marketplace access and ownership restrictions.

The membership review workflow is pending. Until then, a trusted operator must verify moderator candidates manually and record verificationStatus as verified and verificationMethod as manual on the confirmed college account before appointment.
