# PassItOn

> **A full-stack campus marketplace that enables students to buy, sell, donate, and exchange pre-owned items securely within their college community.**

PassItOn is designed to promote affordability, sustainability, and community engagement by giving reusable items a second life instead of letting them go to waste.

## Overview

Every academic year, students purchase books, electronics, stationery, lab equipment, and other academic essentials. Once a semester ends or they graduate, many of these items are no longer needed and are often discarded or sold through general online marketplaces that lack trust, verification, and a campus-focused audience.

At the same time, incoming students spend a significant amount of money purchasing brand-new items that are only required for a limited period.

**PassItOn** solves this problem by providing a dedicated marketplace exclusively for college students. It enables users to list, discover, buy, sell, exchange, or donate reusable items within their campus community, reducing waste while making education more affordable.

## Problem Statement

Students frequently face several challenges while buying or disposing of used items:

* No dedicated marketplace designed specifically for college communities.
* Difficulty finding trustworthy buyers and sellers.
* Valuable items are discarded after graduation or semester completion.
* Existing marketplaces lack campus verification and local accessibility.
* Students incur unnecessary expenses purchasing new items that are already available within their college.

## Solution

PassItOn provides a secure and centralized platform where students can:

* Buy and sell pre-owned items.
* Donate or exchange reusable products.
* Browse listings posted by fellow students.
* Manage their own marketplace activity.
* Interact through a verified and authenticated platform.

By encouraging the reuse of products, PassItOn helps students save money while promoting environmental sustainability.

## Local development

Build the React 19 frontend first. Run npm ci and npm run build in web/.
Express serves the built login, registration, dashboard, profile and listing pages
at their existing URLs. The landing page is static. About uses the shared React navigation. The React build is required for account and marketplace pages.
For development run npm run dev in web/ alongside Express on port 3000.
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

Campus membership is self-declared. Enrollment numbers are private and scoped by campus.
Duplicate claims flag unverified profiles for review without blocking access.
An administrator can run `node src/campus.ts review` in a private terminal to see pending claims.
After checking independent evidence, run `node src/campus.ts resolve USER_ID verified`
or `node src/campus.ts resolve USER_ID rejected` for each affected account.
This changes student verification status only. It does not ban an account or change its campus.
ERP integration is outside this release.

### Backend TypeScript

Node 24 runs backend/src/server.ts directly. Use npm run dev in backend/
for watch mode. Node strips types at runtime. For a separate strict check,
run npm run setup:types after npm ci, then npm run typecheck. The setup
command requires npm registry access and installs compiler tools locally
without changing the runtime lockfile.

## Implemented features

### Student Features

* User Registration & Login
* Secure JWT Authentication
* User Profile Management
* Create & Edit Listings
* Upload Product Images
* Browse Available Items
* Claim Available Items
* Track Personal Listings
* View Claimed Products

### Planned admin Features

* Secure Admin Login
* Admin Dashboard
* Manage Users
* Manage Item Listings
* Remove Inappropriate Listings
* Monitor Marketplace Activity
* Manage Platform Content

### Security

* JWT Authentication
* Email codes protected by HMAC
* Protected Routes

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
| web/src/views | React pages for sign-in, dashboard, account and About |
| backend/src/routes | HTTP methods and URLs mapped to middleware and controllers |
| backend/src/middleware | Authentication, upload processing and campus access checks for images |
| backend/src/services | Brevo email delivery and session cookies |
| backend/src/config | Database, secrets and filesystem paths |
| backend/src/types | Typed HTTP handlers and request validation helpers |
| backend/test | Integration suites and a shared MongoDB and email fixture |
| web/src/components | Enrollment fields, listing forms and personal listing lists |
| web/src/hooks | Search, pagination and reservation state |
| web/src/services | HTTP client and logout |
| web/src/types | Profile and listing types and CSS declarations |
| web/src/styles | Page-specific styles |
| web/static | Landing page, shared CSS and bundled images |
| uploads | Local user uploads, excluded from Git |

After installing both packages and the backend compiler tools, run the following from the repository root.

- `npm run typecheck` checks both TypeScript projects.
- `npm test` builds React and runs the integration tests against local MongoDB.
- `npm run dev` starts Express. Run `npm run dev:web` in another terminal for Vite live updates.
- `npm run build` refreshes the assets served by `npm start`.

## Request flow

For example, the dashboard view uses the marketplace hook to request GET /api/items.
The item router runs authentication middleware and calls getAllItems in catalogController.ts.
The controller queries the Item model for available listings at the current user's college.
The dashboard renders the JSON response. App.tsx selects views using the existing page URLs.

## API Modules

### Authentication

* Register User
* Login User
* Update Profile

### Marketplace

* Create Listing
* Update Listing
* Browse Listings
* Claim Item
* View My Listings
* View Claimed Items

### Planned admin

* Manage Users
* Manage Listings
* Moderate Platform Content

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
* Email notifications
* Real-time notifications
* ERP enrollment verification
  

## Author

**Shivang Pandey**

GitHub: https://github.com/Shivang0402

## Why PassItOn?

PassItOn is a platform built to create a sustainable campus ecosystem where reusable items continue to benefit students instead of becoming waste. By making second-hand resources easily accessible, the platform reduces costs, promotes responsible consumption, and strengthens collaboration within the college community.
