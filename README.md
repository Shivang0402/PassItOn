# PassItOn

> **A full-stack campus marketplace that enables students to buy, sell and donate pre-owned items securely within their college community.**

PassItOn is designed to promote affordability, sustainability, and community engagement by giving reusable items a second life instead of letting them go to waste.

## API documentation

Start Express and open the [searchable API reference](http://localhost:3000/docs). It works offline without a React build. Import the [OpenAPI 3.0.3 specification](backend/docs/openapi.json) into Postman or download it from [the running server](http://localhost:3000/openapi.json). If importing the file, set the base URL to http://localhost:3000/api.

For interactive requests, run `npm --prefix backend/docs install` once from the repository root and open [Swagger UI](http://localhost:3000/docs?swagger=1). This optional installation serves assets locally. Use a development database and test accounts. Requests can change real data and trigger Brevo emails.

Start with the [API walkthrough](backend/docs/GUIDE.md). For details see [roles and verification](backend/RBAC.md), [requests and offers](backend/REQUESTS.md), [appointments and issues](backend/SCHEDULING.md) and [email delivery](backend/NOTIFICATIONS.md).

## Local development

Build the React 19 frontend first. Run npm ci and npm run build in frontend/.
Express serves the built login, registration, dashboard, profile and listing pages
at their existing URLs. The landing page is static. About uses the shared React navigation. The React build is required for account and marketplace pages.
For development run npm run dev in frontend/ alongside Express on port 3000.
Vite transpiles TypeScript without a separate type check.

Use Node 24 and local MongoDB. In backend/, run npm ci, copy .env.example
to .env if needed and set JWT_SECRET to a unique random secret of 32 or more
characters. Run npm start and open http://localhost:3000. Run npm test for
integration tests against a temporary database on localhost:27017.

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
Existing password users must control their stored email address. On first enrollment their account ID
is retained, their old password hash is removed and their listings move to their selected campus.
Review legacy email ownership and outstanding reservations before rollout. A previous claimant
who joins another campus will no longer see that reservation. Back up the database first.

College membership requires manual approval. Email verification alone allows profile access and listing history. Follow [the administrator setup guide](backend/RBAC.md) to provision the first admin. Use the staff API for subsequent decisions so the application records the action and sends the notification.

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

## Tech Stack

### Frontend

* React 19, TypeScript and Vite
* HTML and CSS for static pages

### Backend

* Node.js 24 and TypeScript
* Express 5

### Database

* MongoDB
* Mongoose

### Authentication

* JWT
* Brevo email OTP

### Development Tools

* Git
* GitHub
* Postman
* MongoDB
* Visual Studio Code

## MVC project structure

Express handles models and controllers. React renders the views in the browser.
The two projects communicate through the existing JSON API.

| Directory | Responsibility |
| --- | --- |
| backend/src/models | Mongoose schemas for users, colleges, items, verification codes and rate limits |
| backend/src/controllers | Authentication, profiles, enrollment, catalog queries, listing changes and page delivery |
| frontend/src/views | Account, About and feature folders for auth, marketplace, exchanges and staff |
| backend/src/routes | HTTP methods and URLs mapped to middleware and controllers |
| backend/src/middleware | Authentication, upload processing and campus access checks for images |
| backend/src/services | Brevo delivery, notifications, reservation lifecycle and session cookies |
| backend/src/config | Database, secrets and filesystem paths |
| backend/src/types | Typed HTTP handlers |
| backend/test | Integration suites and a shared MongoDB and email fixture |
| frontend/src/components | Shared presentation and image fallbacks |
| frontend/src/hooks | Search, cursor pagination, polling and mutation state |
| frontend/src/services | HTTP client and logout |
| frontend/src/types | Profile and listing types and CSS declarations |
| frontend/src/styles | Page-specific styles |
| frontend/static | Landing page, shared CSS and bundled images |
| uploads | Local user uploads, excluded from Git |

After installing both packages and the backend compiler tools, run the following from the repository root.

- `npm run typecheck` checks both TypeScript projects.
- `npm test` builds React and runs the integration tests against local MongoDB.
- `npm run dev` starts Express. Run `npm run dev:frontend` in another terminal for Vite live updates.
- `npm run build` refreshes the assets served by `npm start`.

## Request flow

For example, the dashboard view uses the marketplace hook to request GET /api/items.
The item router runs authentication middleware and calls getAllItems in catalogController.ts.
The controller queries the Item model for available listings at the current user's college.
The dashboard renders the JSON response. App.tsx selects views using the existing page URLs.

## API tests

The documentation test compares the mounted API routes to the OpenAPI operations and checks references, write headers and access declarations. Run `node --test test/docs.test.js` from backend/ without a database. Run the full suite from the root before releasing changes.

## Objectives

* Build a trusted marketplace exclusively for college students.
* Encourage sustainable reuse of educational resources.
* Reduce unnecessary expenditure on academic essentials.
* Minimize waste by extending the lifecycle of reusable products.
* Provide a secure, scalable, and user-friendly platform.

## Future Enhancements

* Real-time chat between buyers and sellers
* Product categories and advanced filters
* Wishlist functionality
* Real-time notifications
* ERP enrollment verification
  

## Author

**Shivang Pandey**

GitHub: https://github.com/Shivang0402

## Why PassItOn?

PassItOn is a platform built to create a sustainable campus ecosystem where reusable items continue to benefit students instead of becoming waste. By making second-hand resources easily accessible, the platform reduces costs, promotes responsible consumption, and strengthens collaboration within the college community.
