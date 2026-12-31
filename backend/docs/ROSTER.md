# Student Records

## Local PassItOn replica

With MONGO_URI set to mongodb://127.0.0.1:27018/passiton?replicaSet=passitonLocal, npm start and npm run dev check the local replica and restart it if needed. The data directory is backend/.local-mongo. Keep it out of file synchronization while running and back it up with MongoDB tools. The original standalone database on port 27017 is independent. Future writes do not sync. For a fresh empty local instance only, run node scripts/local-replica.mjs --init from backend. This command does not copy any data.

## Local demo data

From backend, run `node scripts/demo.mjs seed` only for a fresh demo campus. For the original demo campus use `node scripts/demo.mjs link` to connect DEMO-001 and DEMO-002 to the roster. This leaves pending accounts and real identities alone.

## Database and first administrator

Use a MongoDB replica set or transaction-capable sharded cluster. Startup checks the topology and waits for the user, roster and event indexes. For a new local database, create an empty data directory, run `mongod --replSet rs0 --bind_ip 127.0.0.1 --dbpath <empty-directory>`, then run `rs.initiate()` once in mongosh. Set MONGO_URI to the replica set URI in .env.example. Use separate ports and data directories if MongoDB is already running. Back up existing deployments and arrange a managed replica set migration with the database operator before switching the application URI.

Create the campus with `node src/campus.ts add "Example College"`. Existing verified admins sign in with OTP as usual. For a fresh installation a trusted operator must verify the first administrator's authority and insert a dedicated account in mongosh using a real college ID and a unique institutional email. Reserve a unique internal enrollment identifier. Example for a new staff account only

    db.users.insertOne({
      collegeId: ObjectId("<collegeId>"), name: "Campus administrator",
      enrollmentNumber: "STAFF-001", email: "administrator@example.org",
      role: "admin", isEmailVerified: true, verificationStatus: "verified",
      verificationMethod: "manual", createdAt: new Date(), updatedAt: new Date()
    })

Confirm the email address with the institution before provisioning. Every sign-in still requires a valid OTP. Never overwrite a student's email, link or role to provision an unrelated person. No public endpoint creates administrators.

## Rollout and rollback

1. Back up users, colleges, listings, exchange data and indexes. Rehearse on a private copy. Record current role assignments and verify that each campus has an independent administrator. Check normalized email uniqueness globally and verified enrollment uniqueness within each college. Resolve conflicts with the registrar before building unique indexes.
2. Restrict access during cutover. Deploy backend and built UI together. Sign in as each college admin and import that college's authoritative roster through Staff workspace → Student Records. Check totals and preview differences. Never use the sample file for production.
3. In backend run `node src/campus.ts link` for a dry run. Review unmatched IDs and run `node src/campus.ts link --apply` to link exact verified student matches transactionally. The command is repeatable. It keeps user IDs, display names, historical data and staff assignments. Inactive or expired records stay blocked. The same exact link is attempted on the next successful OTP login for verified students. Unlinked student sessions cannot access the marketplace.
4. Pending, rejected and password-era users complete OTP and enrollment. Only matching existing identity fields may be reused. The original account ID survives and campus-less historical listings get the matched campus on legacy activation. No user is removed. Review outstanding reservations before opening access. Mismatched legacy identities require independent investigation. Never reassign a linked record.
5. Smoke-test login, a deactivation and staff access. Resume traffic only after validating access. For rollback, pause writes, take another snapshot, restore the previous application and matching pre-cutover database together, and reconcile subsequent activity before reopening. Older builds do not enforce roster restrictions.

## Operating policy

The roster is authoritative for access. Each record has a unique campus/email and campus/enrollment pair. One user can have at most one linked row globally. Enrollment uses trimmed uppercase text, preserving zeros. Emails are trimmed and lowercased. A new registration requires exactly one matching pair across campuses, an active college and an eligible record. Ambiguities, missing records, inactive memberships and conflicting identities produce the same error. Report corrections via the configured ROSTER_SUPPORT_EMAIL mail link or address the draft to the college registrar. Reports do not create approvals.

Membership must be active. The UTC calendar year must be at most graduationYear plus GRADUATION_GRACE_YEARS (default 0, nonnegative integer). Explicit inactive or graduated status always blocks access. Each protected request rechecks membership, including photos and staff requests from promoted students. Independent verified staff retain existing access. Reactivation restores access for eligible accounts, including still-valid cookies. Roster edits change eligibility immediately. Profile fields are copied at activation, so a roster name edit preserves the user's chosen display name. Linked email and enrollment are immutable.

## Admin API

All routes under /api/staff/records require a college administrator. Provide X-PassItOn: 1 for writes. The server always takes the college from the current account.

- GET / supports q, status, registered=yes|no and page (1-based, 25 rows). Returns rows and more.
- POST / adds a JSON record. PUT /{id} edits it using updatedAt from the latest read. Fields match the CSV headers. An edit cannot change a linked identity.
- POST /preview accepts multipart field file. POST /import accepts the same file and the returned token. A stale preview must be repeated. No partial imports. A fresh preview of unchanged input produces zero additions and updates.
- GET /events lists the last 20 committed imports and edits with actor, timestamp and results. Use before=<last event ID> for older activity.

Download [synthetic CSV](../../frontend/static/student-records.csv) or use /student-records.csv. Upload UTF-8 .csv files, up to 512 KiB and 1,000 students. Use one physical line per record. Quote commas and escape quotes by doubling them. Required headers are enrollmentNumber, name, email and graduationYear. Optional headers are department and status (active, inactive, graduated). Omitting optional columns preserves existing values. New records default to active. Format enrollment numbers as text before exporting. Matching email and enrollment permit previewed updates. Duplicate or conflicting keys block the whole import. Omitted rows are preserved.

Run `npm run test:replica` in backend with mongod on PATH or MONGOD set to its full executable path. This uses an isolated temporary database directory and port 27891. `npm test` also uses the disposable replica. For a running replica, set TEST_MONGO_PORT to its port and run `npm run test:existing`. Tests intercept outbound email.
