# PassItOn | Campus resource exchange

**Project owner** Shivang Pandey  
**Document version** 1.0 · 28 December 2026  
**Repository** [Shivang0402/PassItOn](https://github.com/Shivang0402/PassItOn)  
**Baseline** [2c608cf](https://github.com/Shivang0402/PassItOn/commit/2c608cf6f367f012820d1c86dedd7b906a34fe42) · Partial MVP  
**Purpose** Product record, proposed technical design and implementation handoff for a solo developer or coding agent.

> **Read first.** Shivang asked for planning and a record. This document alone grants no permission to modify the repository, push commits, deploy, rotate credentials or migrate data. When asked to implement, confirm the actual checkout and follow the agreed scope. Treat earlier scratch experiments as unmerged work. This document records no deployed upgrade.

## 1. Product decisions

PassItOn helps students reuse books, stationery, calculators, lab equipment, electronics and hostel essentials. Students list items and request them through a private college marketplace. A campus authority maintains listing quality and facilitates handovers. Students inspect the item in person before paying.

| Decision status     | Scope                                                                                                                                                                                                          |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Owner direction     | Campus community, meaningful authority involvement, protection against communication abuse, no advance online payment. Build a useful backend project for a 2027 portfolio and gain experience beyond MongoDB. |
| Recommended pilot   | One college, verified students, sales and donations, moderator approval of every listing, supervised handovers at a staffed desk, structured actions instead of open chat.                                     |
| Provisional choices | Exact moderation policy, technology stack, verification method, time limits and staffing. Validate with Shivang and the pilot organizer.                                                                       |
| Future options      | Exchanges, borrowing, rentals, multiple colleges, automated matching and configurable supervision. These are separate releases.                                                                                |

### Example transaction

A senior lists a calculator for ₹500 and discloses a scratch. A moderator checks the listing. A junior offers ₹450. The seller accepts and selects suitable desk hours. The buyer books a shared slot. Both students check in at the desk. The junior tests the calculator and pays the senior directly by cash or UPI. The seller confirms payment and hands it over. The buyer confirms receipt. The moderator closes the exchange. Both students receive a record of the agreed terms.

If the calculator fails inspection, the buyer can walk away without paying. A reported defect pauses the listing for review. A simple change of mind can release the reservation immediately.

### What the platform promises

- Only verified members of the same college can discover listings or participate.
- The platform coordinates the exchange. It never collects money, operates escrow, requests a payment PIN or guarantees product quality.
- A moderator can review, witness and record events. Approval means the listing passed a content review. Physical inspection happens at the desk.
- The seller keeps the item until handover. The desk needs no permanent inventory or storage.
- The pilot has no direct messaging, public phone numbers, private meetup addresses or external contact links.

## 2. Current application at the baseline

The original source review was dated 26 December 2026. GitHub HEAD still matched the reviewed commit on 28 December. This section describes the repository. All later implementation sections describe proposed work.

| Component                    | Present                                                                                            | Gap                                                                                                                                   |
| ---------------------------- | -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Frontend                     | Static HTML, CSS, vanilla JS, landing, About, dashboard, auth, account and listing pages           | Missing scripts and incomplete initialization block core journeys. No build step.                                                     |
| Authentication               | Node.js, CommonJS, Express 5, bcrypt, seven-day bearer JWTs, registration, login and profile edits | Ordinary email accounts, no campus verification or roles. Password reset accepts an email and a new password without ownership proof. |
| Data                         | MongoDB, Mongoose 9, User and Item models                                                          | Copied names may become stale. No college, request, appointment, audit or dispute models.                                             |
| Listings                     | Owner creation and editing, one optional image through Multer, newest-first public list            | All statuses and identifying fields are exposed. No dedicated detail or deletion endpoint.                                            |
| Claims                       | Non-owner claims an available item. Owner marks it received. Owned and claimed lists exist.        | Separate read and save allow competing claims. No acceptance workflow, cancellation, reopening or scheduling.                         |
| Administration               | README describes administrative features                                                           | No implemented admin roles, middleware or dashboard found.                                                                            |
| Verification of the baseline | Thirteen application JS files passed syntax checks in the original review                          | Baseline API, database and browser journeys were unverified. The existing test script is a placeholder.                               |

### Source map

Work from the inner Git root containing README.md, backend/ and frontend/. Check git status and any applicable AGENTS.md before editing.

- `backend/src/server.js` loads configuration, connects to MongoDB and starts the server. `backend/src/app.js` mounts routers and serves the frontend and uploads.
- `backend/database/db.js`, `backend/models/User.js`, `backend/models/Item.js` define persistence.
- `backend/routes/`, `backend/middleware/auth.js` and `backend/controllers/` handle requests and authorization. Image uploads go to `uploads/` at the Git root.
- `frontend/index.html`, `frontend/pages/`, `frontend/css/` and `frontend/js/` contain the browser application. Treat `pages/text.html` as a sample.
- For local baseline work, run `npm ci` in `backend/` with a disposable local MongoDB database, a fresh private JWT secret and a local port. The original defaults are database `passiton` and port 3000. Verify configuration before starting. Never use repository credentials or expose the baseline publicly.

### Existing API

| Method   | Route                                   | Baseline behavior                                         |
| -------- | --------------------------------------- | --------------------------------------------------------- |
| POST     | `/api/auth/register`, `/api/auth/login` | Returns user and token                                    |
| POST     | `/api/auth/forgot-password`             | Unsafe direct reset. Disable before exposure.             |
| GET, PUT | `/api/auth/me`                          | Read or edit name and email                               |
| GET      | `/api/items`                            | Public collection, including claimed and received records |
| GET      | `/api/items/mine`, `/api/items/claimed` | Personal lists                                            |
| POST     | `/api/items`                            | Create item using multipart field `image`                 |
| PUT      | `/api/items/:id`                        | Owner edits or marks claimed item received                |
| PUT      | `/api/items/:id/claim`                  | Direct claim by another student                           |

### Recovery notes for the next implementation session

1. Compare the actual branch with `2c608cf`. Preserve any newer work. Inspect `git diff b30c7de HEAD -- frontend/js` and the removal commit `740b9bc`.
2. Use `b30c7de` as a reference for api.js, ui.js, cards.js, account.js, list-item.js and the emptied auth.js. Avoid a wholesale rollback. Preserve the newer search behavior.
3. Fix startup in app.js. Missing identifiers are evaluated before safeCall runs. The dashboard should call initSearchPage. Check script order and closing markup on account, my-listings and list-item. Bind each form only once.
4. Check the old receipt handler for `_1d` instead of `_id`. Render user content as text. Avoid a full collection request on every keystroke.
5. Disable unverified resets, require a configured signing secret and replace tracked configuration with a blank example. Coordinate removal of tracked `backend/.env` and rotation of exposed credentials with the owner. Never print or copy values. Removing the file does not erase Git history.
6. If keeping the old API temporarily, make claims conditional on availability and non-ownership in one database operation. Retire direct claim and owner-only completion when the supervised flow launches. No legacy endpoint may bypass the new rules.

## 3. People and permissions

One student may buy and sell using the same account. Privileged roles are assigned per college. Every action requires server-side authorization.

| Role                   | Responsibilities                                                                                                     | Limits                                                                                                       |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Student                | Manage own listings, requests, offers, appointments, confirmations, reviews and reports                              | No self-request, self-review or access to unrelated private transactions                                     |
| Moderator              | Review submissions, manage assigned desk sessions, verify attendance, document exceptions and resolve assigned cases | Cannot approve own listing, supervise own deal, impersonate a student or decide an appeal against own action |
| College administrator  | Appoint moderators, define locations and hours, handle appeals, review audit history and suspend memberships         | Limited to their college. No authority to mark a student's payment confirmed                                 |
| Platform administrator | Onboard colleges and authorize initial college administrators                                                        | Later multi-college role. Exceptional access should be justified and logged                                  |

**Pilot staffing prerequisite.** Identify a willing student council, campus club or welfare committee and an accountable coordinator. Get permission before claiming college endorsement. Publish actual staffed hours, cap appointments and designate a backup moderator. If a desk closes, pause new reservations or offer rescheduling. Do not silently switch to unsupervised meetings.

## 4. Student and moderator workflows

### 4.1 Join a college

- Select a college and verify an approved institutional email with an expiring, single-use code. Rate-limit requests and attempts. A domain match alone is insufficient.
- If institutional email is unavailable, offer a manual verification queue only if the organizer can support it. Prefer an in-person check over storing ID scans.
- Keep email, phone number, enrollment number and room details private. Show a campus alias, verification indicator and completed exchange count. Participants may meet in person, so promise limited disclosure rather than anonymity.
- Reverify membership periodically. A changed email must be verified before granting access under it. Suspended or expired members need a controlled path to resolve existing commitments.

### 4.2 Submit and approve a listing

The owner selects sale or donation, category, title, condition, defects, photos, price and available desk windows. Sales use positive integer paise. A donation has zero price and no payment step. Require explicit mode selection.

A moderator checks category, ownership declaration, prohibited goods, misleading claims, contact information and image quality. Publish, request correction with a reason, or reject. Material edits require another review. Freeze the accepted version while reserved. Allow withdrawal when no active commitment exists.

### 4.3 Discover and negotiate without chat

- Browse approved, available items in the student's college. Filter by category, condition, mode, price and desk availability. Support pagination, sorting, detail pages and saved items.
- Buyers can request at the asking price, make a numeric offer, request a specific photo or select a question such as “Does it include the charger?”
- Sellers can accept, decline, counter, provide a preset answer or update listing evidence for review. Donations skip bargaining.
- Cap repeated requests and counteroffers. Provide block and report controls. Review descriptions and photos for contact details. Keep private case evidence separate from negotiation.
- Record each offer and its author. Only the other party may accept the latest valid terms. An accepted counteroffer reserves the item just like seller acceptance of a buyer's offer.

### 4.4 Reserve and schedule

Allow multiple interested students but one active reservation per item. On acceptance, save the agreed terms and put other eligible requests on standby. A waitlisted student has no automatic purchase obligation.

The seller provides suitable staffed windows. The buyer chooses one. Reserve desk capacity and create the appointment together. If a slot fills, offer alternatives. If no slot works, allow cancellation without penalty. Expiry releases capacity and offers the next student a chance to proceed.

### 4.5 Inspect, settle and close

1. Issue each participant a distinct, short-lived check-in pass tied to the appointment. A signed-in moderator scans each once. Provide an audited manual check-in for accessibility or device failure.
2. The moderator checks that the correct item and participants are present. The buyer inspects it and accepts or declines. No payment is requested before inspection.
3. For a sale, the buyer pays the seller directly in person. The seller verifies receipt independently and confirms through their own account. A screenshot or QR scan alone is insufficient.
4. The seller hands over the item. The buyer confirms possession through their own account. For a donation, start this step immediately after inspection.
5. The moderator closes only after the required acknowledgments. Issue a private handover record with item, agreed terms, date, desk, status and reference number. The record documents acknowledgments and is not bank verification.

**Critical exception.** If money or the item may already have changed hands, freeze automatic cancellation, relisting and waitlist promotion. Open a case. A moderator records the evidence and outcome. Financial disagreements require the parties to settle directly.

### 4.6 Handle exceptions and accountability

| Event                                   | Expected response                                                                                |
| --------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Seller or buyer cancels before handover | Record reason, notify the other party and release inventory and slot exactly once                |
| One party fails to attend               | Moderator records attendance after the grace period. Allow review before applying restrictions   |
| Item differs materially from listing    | Pause the listing, record the reason and require correction or review                            |
| Desk unavailable                        | Offer replacement slots without penalizing either student                                        |
| Harassment or contact sharing           | Block further contact, preserve limited evidence and route to an uninvolved moderator            |
| Dispute or appeal                       | Create a private ticket with reference, evidence, assignee, timestamps, decision and appeal path |
| Completed exchange                      | Permit one review per participant. Reveal after both submit or a defined deadline                |

Show completed exchanges and verified outcomes before introducing a reliability score. Avoid automatic penalties based on unreviewed complaints. Define evidence retention and deletion with the organizer before the pilot.

## 5. State and consistency rules

Keep transaction type separate from progress. The existing `available → claimed → received` sequence cannot represent moderation, offers or appointments.

| Record             | Typical progression                                                                           | Other outcomes                                                                 |
| ------------------ | --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Membership         | Pending → verified                                                                            | Expired, suspended, revoked                                                    |
| Listing moderation | Draft → submitted → approved                                                                  | Changes requested, rejected, paused, withdrawn                                 |
| Item availability  | Available → reserved → transferred                                                            | Return to available after a safe release                                       |
| Request            | Pending → negotiating → accepted                                                              | Standby, declined, withdrawn, expired, closed                                  |
| Appointment        | Booked → checked in → finished                                                                | Cancelled, rescheduled, no-show                                                |
| Exchange           | Reserved → scheduled → inspecting → accepted → payment acknowledged → handed over → completed | Donation skips payment. Cancel, expire or freeze for review according to stage |
| Case               | Open → assigned → under review → resolved                                                     | Appealed, reopened, closed                                                     |

### Rules the backend must enforce

- A listing is discoverable only when approved, available and in the viewer's college. Enforce the same scope on detail, image, search, export and notification endpoints.
- Never trust client-supplied owner, college, role, price total or completion flags. Derive identity from authenticated membership and terms from the accepted offer.
- Accept the request and reserve the item within a single PostgreSQL transaction. Lock or conditionally update the item, verify the latest offer version and enforce one active exchange per listing with a unique constraint or partial index. Return HTTP 409 to a losing request.
- Book a slot only when remaining capacity is positive. Reserve one unit per exchange, even though two students attend. Enforce one active appointment per exchange. Rescheduling must preserve the old booking if the new slot fills.
- Use idempotency keys for repeatable writes. Store a unique event per actor and confirmation type. Make irreversible steps conditional on the current state. A double click or retried worker must not create duplicate records.
- Validate pass purpose, appointment, participant, desk, expiry and prior use. Store a digest instead of a reusable pass. Check-in never confirms payment or possession.
- Expiry workers must reread the current state and deadline. Stop automatic releases once check-in begins. Route incomplete handovers to a human.
- Commit state changes and pending notification events together. Retry delivery separately. A failed email must never undo a confirmed booking.

**Trial settings for discussion** — 24 hours to schedule after acceptance, 10-minute arrival grace period, two counteroffers per side, one active request per student per item. Store settings per college. Adjust using pilot feedback and desk hours.

## 6. Proposed engineering design

Start with one backend application divided into modules and a separate worker process when scheduled tasks are needed. Keep one pilot campus while making college ownership explicit in the data model.

| Layer      | Recommendation                                                                                                            | Reason                                                            |
| ---------- | ------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| Backend    | Node.js and TypeScript. Consider NestJS for a redesigned service or keep Express for incremental migration                | Typed boundaries, modular services and authorization              |
| Database   | PostgreSQL, SQL migrations, one ORM such as Drizzle or Prisma                                                             | Relationships, constraints, transactions and concurrent bookings  |
| Web client | Recover the existing HTML and JS first if useful. React and TypeScript are optional later                                 | Keep the working flow testable during backend changes             |
| Jobs       | Start with a durable scheduled task and an event table. Add Redis and BullMQ for retries and queue management when needed | Expiry, reminders, verification delivery and waitlist invitations |
| Storage    | Private S3-compatible object storage with authorized reads                                                                | Protect campus images and case evidence                           |
| Search     | PostgreSQL full-text search and indexed filters                                                                           | Support useful discovery before adding AI                         |
| Quality    | Docker Compose, OpenAPI, automated integration tests, Playwright and GitHub Actions                                       | Repeatable setup, documented contracts and browser verification   |

Use a supported Node.js version compatible with the chosen dependencies. Keep secrets outside Git, validate configuration at startup and provide a blank example. Limit uploads by size and decoded dimensions, validate actual image data, strip metadata and use generated filenames. Avoid logging tokens, contact details or payment information.

### Proposed relational model

| Tables                                                 | Key relationships and constraints                                                                                                      |
| ------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------- |
| colleges, college_domains, policies                    | College owns allowed domains and policy versions. Preserve the policy version used by an exchange.                                     |
| users, memberships, verification_challenges            | Unique user and college pair, verified status, role and expiry. Scope permissions to membership.                                       |
| listings, listing_versions, photos, moderation_actions | Seller membership, mode, amount in paise, category, condition, approval and availability. Review actions reference a specific version. |
| requests, offers                                       | Buyer and listing, latest offer version, author and amount. Prevent duplicate active requests.                                         |
| exchanges, confirmations                               | Accepted request, snapshot of terms, participants, deadline and stage. One active exchange per listing.                                |
| desks, slots, appointments, check_ins                  | College location, staff, capacity, start and end, participant attendance and one-time pass use.                                        |
| reports, cases, case_events, reviews                   | Restricted evidence, decision history, appeal assignment and one review per participant per exchange.                                  |
| audit_events, outbox_events, notifications             | Actor, action, entity, timestamp, reason and delivery state. Restrict audit access and avoid storing secrets.                          |

Use foreign keys that prevent cross-college relationships. Store timestamps in UTC and display them in the college's time zone. Index approved listings by college and creation time, active exchanges by deadline and appointments by desk and start time.

### Candidate API surface

These are design examples for a versioned API. They do not exist at the baseline. Use explicit actions for protected transitions.

| Area       | Representative routes under `/api/v2`                                                                                                  |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Membership | `POST /memberships/verify`, `GET /me`, `GET /me/exchanges`                                                                             |
| Listings   | `GET /listings`, `POST /listings`, `GET /listings/:id`, `POST /listings/:id/submit`                                                    |
| Moderation | `GET /moderation/queue`, `POST /listings/:id/reviews`                                                                                  |
| Requests   | `POST /listings/:id/requests`, `POST /requests/:id/offers`, `POST /offers/:id/accept`, `POST /requests/:id/decline`                    |
| Scheduling | `GET /desks/:id/slots`, `POST /exchanges/:id/appointments`, `POST /exchanges/:id/cancel`                                               |
| Desk       | `POST /appointments/:id/check-ins`, `POST /exchanges/:id/inspection`, `POST /exchanges/:id/confirmations`, `POST /exchanges/:id/close` |
| Trust      | `POST /cases`, `POST /cases/:id/appeals`, `POST /exchanges/:id/reviews`                                                                |

### Screens to design

- **Student** — Join or verify, browse, listing details, submit or edit, my listings, requests and counteroffers, appointment picker, check-in pass, exchange timeline, handover record, reviews and reports.
- **Moderator** — Approval queue, comparison of listing revisions, today's desk schedule, check-in scanner and manual fallback, inspection outcome, closure checklist and case inbox.
- **College administrator** — Membership and staff management, desk hours and capacity, policy controls, appeal queue, audit history and aggregate usage.
- **Shared UX** — Mobile-first forms, keyboard access, plain-language status, visible next action and deadline, loading and empty states, expired-session recovery and clear reasons for rejected actions. Never rely on color alone.

## 7. Migration and delivery plan

### Preserve existing work

Start by determining whether any real students or data depend on the MongoDB version. If no data needs preserving, use a fresh PostgreSQL pilot with synthetic seed data after agreement. Otherwise, back up and rehearse migration in an isolated environment.

- Keep a mapping from original ObjectIds to new IDs. Resolve account conflicts and missing references explicitly.
- Treat old accounts as unverified until membership is established. Never infer campus affiliation from ordinary email.
- Preserve legacy prices and status history. Flag zero-price listings for confirmation. Existing claimed records have no verified appointment or payment. Never invent those events.
- Reconcile record counts, amounts, owners, claimants and image references. Test rollback before switching writes. Do not delete the original database or overwrite production data during a rehearsal.

### Build order

| Phase         | Deliverable                                                                                             | Exit condition                                                                              |
| ------------- | ------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| 0 · Validate  | Confirm pilot organizer, supervision policy, scope, stack and migration needs. Inspect current branch.  | Decisions recorded and implementation explicitly requested                                  |
| 1 · Stabilize | Close unsafe authentication paths and restore or replace broken browser journeys. Add regression tests. | Two local test students can sign in, post and discover an item without leaking private data |
| 2 · Govern    | Verified memberships, college isolation, role checks, approval queue and listing detail                 | Only approved listings appear to verified students of the correct college                   |
| 3 · Reserve   | Structured requests, numeric offers, atomic acceptance, expiry and standby                              | Competing accepts produce one reservation. Expiry safely restores availability              |
| 4 · Hand over | Appointment capacity, check-in, inspection, direct settlement acknowledgment, confirmation and record   | A sale and donation both complete. Early closure and duplicated confirmations fail safely   |
| 5 · Pilot     | Cases, appeals, audit history, reminders, accessible UI, staff guide and operational monitoring         | Staff can handle a no-show, disputed handover and reschedule without database edits         |
| 6 · Showcase  | Seeded demo, architecture diagram, API docs, CI, measured load tests and a short walkthrough            | Another developer can run the demo from a clean checkout and reproduce the reported results |

### Minimum acceptance suite

Run concurrency checks against a real disposable database with separate authenticated clients. Keep test credentials and uploads isolated.

- [ ] Register, verify, log in, edit profile, reverify changed email and reject expired verification codes. Direct email-only password changes fail.
- [ ] Reject cross-college access by URL, search and role changes. An unrelated moderator cannot retrieve private case evidence.
- [ ] Reject invalid or oversized uploads. Render listing text safely. An unapproved revision never becomes visible.
- [ ] Reject self-requests, stale counteroffers, edits by another student and approval by the listing owner.
- [ ] Race two valid acceptances for one listing. Exactly one succeeds. Both personal lists reflect the same winner.
- [ ] Race two bookings for the last desk slot. Capacity never goes negative. Retrying a booking does not consume a second place.
- [ ] Expire an unused reservation twice and verify a single release. Ensure a stale worker cannot release a checked-in exchange.
- [ ] Reject reused, expired and wrong-appointment passes. Require both participants and a permitted moderator for closure.
- [ ] Complete one sale and one donation. Block a sale with missing seller acknowledgment. Never ask for payment on a donation.
- [ ] Test declined inspection, no-show, cancellation, disputed payment, appeal and notification retry.
- [ ] Run browser journeys in separate student and moderator sessions, including mobile layout and manual check-in fallback.

## 8. Later releases and portfolio evidence

Choose extensions based on observed use. Keep the pilot small enough for one developer to finish.

1. **Books and bundles.** Semester clearance, course-specific bundles, wanted requests and saved-search alerts.
2. **Exchanges.** Reserve both items in one transaction. Release both on cancellation. Require inspection and receipt from each side.
3. **Lending and rental.** Add date ranges, overlap protection, condition evidence, supervised return and overdue cases. Start with low-value items. Resolve deposit and loss policies before enabling paid rentals.
4. **Multiple colleges.** Introduce per-college policies and optional supervision levels after testing tenant isolation. Keep supervised desk handover as the pilot default.
5. **Intelligent discovery.** Benchmark keyword matching against a small set of student requests. Consider embeddings and pgvector only if they improve relevance. Apply college and availability filters before showing matches.

For the résumé, record actual results. Useful evidence includes successful handovers, median approval time, staff minutes per handover, no-show rate, race-test outcomes and p95 response time under a documented workload. Distinguish synthetic load tests from real campus adoption. Never claim planned features as shipped.

## 9. Instructions for a future coding agent

Before coding, read the latest request, inspect the actual branch and working tree, and compare implementation with this record. Follow the user's current instructions if they differ from this plan. Avoid assuming that every suggested technology or feature is approved.

**First decisions to resolve with Shivang**

1. Who can staff the desk, and must every pilot handover be supervised?
2. Can the college verify students by institutional email, or is an in-person fallback needed?
3. Are sales and donations sufficient for launch? Is price negotiation necessary in the first iteration?
4. Is there existing data to preserve? Should development evolve Express incrementally or begin a TypeScript and PostgreSQL replacement?

**Suggested first implementation brief, once authorized**

> Inspect the repository and report drift from commit 2c608cf. Identify the smallest end-to-end milestone for a verified student to submit a listing, an independent moderator to approve it and another verified student to discover it. Preserve existing work, address critical authentication blockers and add tests for ownership, visibility and college isolation. Keep payment offline and communication structured. Report the changed files, commands run, test results, limitations and next milestone. Do not deploy or push without explicit authorization.

Update this record after each approved milestone with the date, commit, decisions, tests and outstanding risks.
