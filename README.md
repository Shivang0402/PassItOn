# PassItOn

> **A full-stack campus marketplace that enables students to buy, sell and donate pre-owned items securely within their college community.**

PassItOn is designed to promote affordability, sustainability, and community engagement by giving reusable items a second life instead of letting them go to waste.

See the [project plan](docs/PassItOn.md) and [design system](docs/PassItOn%20Design%20System.pdf) for product background.

## API documentation

Start Express and open the [searchable API reference](http://localhost:3000/docs). It works offline without a React build. Import the [OpenAPI 3.0.3 specification](backend/docs/openapi.json) into Postman or download it from [the running server](http://localhost:3000/openapi.json). If importing the file, set the base URL to http://localhost:3000/api.

For interactive requests, run `npm --prefix backend/docs install` once from the repository root and open [Swagger UI](http://localhost:3000/docs?swagger=1). This optional installation serves assets locally. Use a development database and test accounts. Requests can change real data and trigger Brevo emails.

Start with the [API walkthrough](backend/docs/GUIDE.md). For details see [roles and verification](backend/docs/RBAC.md), [requests and offers](backend/docs/REQUESTS.md), [appointments and issues](backend/docs/SCHEDULING.md) and [notifications](backend/docs/NOTIFICATIONS.md).

## Local development

Use Node 24 or newer and a [MongoDB replica set](backend/docs/ROSTER.md). Run these commands from the repository root.

```sh
npm ci --prefix backend
npm ci --prefix frontend
npm run build
```

If you don't have a `backend/.env` file, copy `backend/.env.example` to `backend/.env`. Set `JWT_SECRET` to a unique random secret of at least 32 characters. Run `npm start` and open [PassItOn](http://localhost:3000).

| Root command           | Purpose                                                           |
| ---------------------- | ----------------------------------------------------------------- |
| `npm run dev`          | Restart Express on backend changes                                |
| `npm run dev:frontend` | Run Vite in a second terminal for React development               |
| `npm run build`        | Build the React pages served by Express                           |
| `npm run typecheck`    | Check both projects after [TypeScript setup](#backend-typescript) |
| `npm test`             | Build the frontend and test against an isolated MongoDB replica   |
| `npm run format`       | Apply Prettier 3.7.4 across the repository                        |
| `npm run format:check` | Check formatting without changing files                           |

The landing page lives in [frontend/static](frontend/static). Start with [App.tsx](frontend/src/App.tsx) for React routes and [app.ts](backend/src/app.ts) for Express routes. See the [project structure](#project-structure) for the full directory guide.

### Passwordless sign-in and campus setup

In backend/.env set BREVO_API_KEY to your Brevo API key (not an SMTP key) and OTP_FROM to the email address of a verified Brevo sender. OTP_FROM_NAME defaults to PassItOn. Restart Express after changing these settings.
Use HTTPS and NODE_ENV=production in deployment. Keep the API and UI on the same origin.
The API requires X-PassItOn: 1 for writes. Do not enable permissive cross-origin access.
Tests intercept email delivery and do not need provider credentials.

From backend/ add the actual campus names before opening registration. Include the city
in the name when needed to disambiguate campuses. For example:

```sh
node src/campus.ts add "Example College, Delhi" "Example Institute, Mumbai"
```

Login and registration both start with email. Codes expire after five minutes or five attempts.
Resends require a minute. Each clock hour allows 10 requests per email and 60 per client IP.
Behind a reverse proxy, configure Express for your specific trusted proxy before relying on per-IP limits.
Email verification grants 15 minutes to finish onboarding or a seven-day session for enrolled users.
New students enter only their enrollment number. The backend matches the verified email and enrollment against one active college record. OTP verification allows 120 attempts per IP per hour. Enrollment allows 8 attempts per email and 100 per IP per hour.

Before rollout, follow the [roster setup and migration guide](backend/docs/ROSTER.md) for administrator provisioning, CSV imports, expiry policy, support email, migration and rollback.

### Listing photos

Multer accepts up to six JPEG, PNG or GIF files of 5 MB each. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET together in backend/.env for authenticated Cloudinary storage. With all three blank, new files go to uploads/. Keep this folder when switching to Cloudinary so older local photos remain available. The API checks college and listing access for both storage methods.

### Backend TypeScript

Node 24 runs backend/src/server.ts directly. Use npm run dev in backend/
for watch mode. Node strips types at runtime. For a separate strict check,
run npm run setup:types after npm ci, then npm run typecheck. The setup
command requires npm registry access and installs compiler tools locally
without changing the runtime lockfile.

## Implemented backend workflows

- Email sign-in, college enrollment, verification and role-based access.
- Listing moderation, image uploads, campus search and revision checks.
- Requests, counteroffers, reservations, expiry and standby.
- Desk scheduling, check-in, inspection, offline settlement acknowledgment and private handover records.
- Issue reporting, exchange freezes, staff decisions and event-driven email.

The React interface includes discovery, listing management, requests, supervised exchanges and a role-restricted staff workspace. The public landing page uses illustrative product images. Direct claiming is retired.

## Project structure

Express handles models and controllers. React renders the views in the browser.
The two projects communicate through the existing JSON API.

| Directory               | Responsibility                                                                           |
| ----------------------- | ---------------------------------------------------------------------------------------- |
| backend/docs            | API reference, OpenAPI schema and workflow guides                                        |
| backend/scripts         | Local replica setup and demo seeding                                                     |
| backend/src/models      | Mongoose schemas for users, colleges, items, verification codes and rate limits          |
| backend/src/controllers | Authentication, profiles, enrollment, catalog queries, listing changes and page delivery |
| backend/src/routes      | HTTP methods and URLs mapped to middleware and controllers                               |
| backend/src/middleware  | Authentication, upload processing and campus access checks for images                    |
| backend/src/services    | Listing validation, campus membership, notifications, storage, reservations and sessions |
| backend/src/config      | Database, secrets and filesystem paths                                                   |
| backend/src/types       | Typed HTTP handlers                                                                      |
| backend/test            | Integration suites and a shared MongoDB and email fixture                                |
| frontend/src/views      | Account, About and feature folders for auth, marketplace, exchanges and staff            |
| frontend/src/layouts    | Public and signed-in navigation                                                          |
| frontend/src/components | Shared presentation and image fallbacks                                                  |
| frontend/src/hooks      | Search, cursor pagination, polling and mutation state                                    |
| frontend/src/services   | HTTP client and logout                                                                   |
| frontend/src/types      | Profile and listing types and CSS declarations                                           |
| frontend/src/styles     | Page-specific styles                                                                     |
| frontend/static         | Landing page, shared CSS and bundled images                                              |
| uploads                 | Local user uploads, excluded from Git                                                    |

After installing both packages and the backend compiler tools, run the following from the repository root.

- `npm run typecheck` checks both TypeScript projects.
- `npm test` builds React and runs the integration tests against local MongoDB.
- `npm run dev` starts Express. Run `npm run dev:frontend` in another terminal for Vite live updates.
- `npm run build` refreshes the assets served by `npm start`.

## Request flow

For example, the dashboard view uses the marketplace hook to request GET /api/items/catalog.
The item router runs authentication middleware and calls catalog in catalogController.ts.
The controller queries the Item model for approved, available listings at the current user's college.
The dashboard renders the JSON response. App.tsx selects views using the existing page URLs.

## API tests

The documentation test compares the mounted API routes to the OpenAPI operations and checks references, write headers and access declarations. Run `node --test test/docs.test.js` from backend/ without a database. Run the full suite from the root before releasing changes.

## Objectives

- Build a trusted marketplace exclusively for college students.
- Encourage sustainable reuse of educational resources.
- Reduce unnecessary expenditure on academic essentials.
- Minimize waste by extending the lifecycle of reusable products.
- Provide a secure, scalable, and user-friendly platform.

## Future Enhancements

- Real-time chat between buyers and sellers
- Product categories and advanced filters
- Wishlist functionality
- Real-time notifications
- ERP enrollment verification

## Author

**Shivang Pandey**

GitHub: https://github.com/Shivang0402

## Why PassItOn?

PassItOn is a platform built to create a sustainable campus ecosystem where reusable items continue to benefit students instead of becoming waste. By making second-hand resources easily accessible, the platform reduces costs, promotes responsible consumption, and strengthens collaboration within the college community.
