# PassItOn | AI agent handoff

Reviewed at commit `2c608cf` on 26 December 2026. Paths are relative to the Git root, the inner PassItOn folder containing README.md, backend/ and frontend/.

## Product and scope

PassItOn is Shivang Pandey's campus marketplace for reusing books, stationery, lab equipment, electronics and hostel essentials. A student finishing a semester can pass an item to someone who needs it, reducing both costs and waste. The intended audience is a single college community. The code currently accepts ordinary email accounts and has no campus membership or verification model.

The implemented backend supports listing, reservation and handoff tracking. One account can act as both owner and claimant. An owner posts a title, description, price and optional photo. Another user claims the item. The **owner** then marks it received. Payment, pickup arrangements and barter negotiations remain outside the application. A zero price can represent a giveaway when submitted as form text, but there are no dedicated sale, donation or exchange modes.

**Current state** — Partial MVP. The API and page layouts exist. Missing browser code blocks the main journeys in this checkout. Treat README.md as product intent wherever it differs from the implementation.

## Module status

| Area | Present in this checkout | Gaps |
| --- | --- | --- |
| Public site | Landing and About pages, navigation, CSS and assets | pages/text.html is a separate static sample with placeholder links |
| Authentication | Registration, duplicate email check, bcrypt password hashing, login, seven-day bearer JWTs and middleware | Browser auth file is empty. Password reset lacks proof of account ownership |
| Account | Read and update name and email, account page with profile, new item, owned and claimed sections | Client handlers missing. No authenticated change-password route |
| Listings | Create, edit as owner, upload one optional image, list own items | Missing form and card scripts. No delete or individual item GET route |
| Discovery | Public API returns all statuses newest first. Dashboard and client search logic exist | Search is disconnected. It requests the full collection on each input, then filters available items by title, description or owner name |
| Claims | Reject self-claims and unavailable items, record claimant, query claims, owner confirms receipt | No cancellation, reopening or atomic claim operation. Browser flow incomplete |
| Administration | README describes admin login, moderation, user and listing management | No roles, admin middleware, routes or dashboard found |

README roadmap includes college email verification, categories, advanced filters, wishlists, chat and email or real-time notifications. These are future features.

## Architecture and source map

- Frontend uses static HTML, CSS and vanilla browser JavaScript. Start with frontend/index.html, frontend/pages/, frontend/css/ and frontend/js/. There is no frontend build step.
- Backend uses Node.js, CommonJS, Express 5 and Mongoose 9. backend/src/server.js loads dotenv and connects to MongoDB before listening. backend/src/app.js serves frontend/, exposes /uploads, enables CORS and JSON parsing, and mounts the two API routers.
- Follow backend/routes/ to backend/middleware/auth.js and backend/controllers/ for authorization and business rules. backend/database/db.js handles MongoDB. Multer in routes/item.routes.js stores images in **uploads/ at the Git root**. A bundled image is used when no file is supplied.
- backend/models/User.js stores name, unique normalized email, password hash and timestamps. backend/models/Item.js stores title, description, nonnegative price, imageUrl, owner and claimedBy user references, copied names, status and timestamps. Names copied from JWTs can become stale after profile changes.

## API contract

Protected calls require `Authorization: Bearer <token>`. Registration and login return a user and token. Use multipart form data with field `image` for uploads.

| Method and path | Access and behavior |
| --- | --- |
| POST /api/auth/register | Public. Send name, email, password |
| POST /api/auth/login | Public. Send email, password |
| POST /api/auth/forgot-password | Public. Currently changes password directly with email and newPassword. Disable or redesign before deployment |
| GET, PUT /api/auth/me | Authenticated. Read profile or update name and email |
| GET /api/items | Public. Includes claimed and received records and identifying fields |
| GET /api/items/mine | Authenticated. Items owned by caller |
| GET /api/items/claimed | Authenticated. Items claimed by caller, including received items |
| POST /api/items | Authenticated. Create an available item |
| PUT /api/items/:id | Owner only. Edit fields or set status to received on a claimed item |
| PUT /api/items/:id/claim | Authenticated non-owner. Claim an available item |

The only implemented progression is **available → claimed → received**. Claiming reads and saves separately, so concurrent requests can conflict.

## First tasks for the next agent

1. Recover the browser integration. Commit `740b9bc` removed api.js, ui.js, cards.js, account.js and list-item.js from frontend/js/ and emptied auth.js. Inspect `git diff b30c7de HEAD -- frontend/js` before selectively recovering files. Preserve newer work. The earlier version is a reference, not a verified working release.
2. Align page initialization. app.js evaluates missing identifiers such as initLoginPage before safeCall can guard them. It calls initDashboardPage while search.js exports initSearchPage. Check script order and page-specific startup, including account, my-listings and list-item pages.
3. Before deployment, require verified password recovery, remove the fallback signing secret, and address the tracked backend/.env despite its ignore rule. Keep values private and rotate any exposed credentials. Review public listing data, upload validation and file size limits.
4. Make claiming conditional on availability in one database update. Add tests with two students covering registration, login, profile edits, upload, discovery, ownership restrictions, claiming, receipt and both personal lists. Add a concurrent claim test with two claimants.
5. Clarify whether campus verification, listing deletion, item details or admin moderation come next. Keep new transaction types separate from reservation status.

## Running and verification

From the Git root, enter backend/, run `npm ci`, configure MONGO_URI, JWT_SECRET and PORT locally, then run `npm run dev` or `npm start`. Defaults are local MongoDB database passiton and HTTP port 3000. Open http://localhost:3000/ once MongoDB connects. The root package only declares nodemon.

All 13 current application JavaScript files passed `node --check`, including the empty auth.js. Backend dependencies were absent during review. The test script is a placeholder and no automated suite was found. Database, API and browser journeys were not run. Status above reflects source and Git history inspection.
