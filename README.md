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
at their existing URLs. The landing and About pages remain static. Without a build
Express serves the original HTML pages. Restart Express after the first build.
For development run npm run dev in web/ alongside Express on port 3000.
Vite transpiles TypeScript without a separate type check.

Use Node 24 and local MongoDB. In backend/, run npm ci, copy .env.example
to .env if needed and set JWT_SECRET to a unique random secret of 32 or more
characters. Run npm start and open http://localhost:3000. Run npm test for
integration tests against a temporary database on localhost:27017.

Password recovery is disabled pending verified email delivery. Campus verification,
moderation, deletion and dedicated detail pages are planned. Discovery requires
login and returns up to 24 available listings per page with q and before parameters.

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
* Password Hashing using bcrypt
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
* bcrypt

### Development Tools

* Git
* GitHub
* Postman
* MongoDB
* Visual Studio Code

## Project Structure

```text
PassItOn
│
├── backend
│   ├── controllers
│   ├── middleware
│   ├── models
│   ├── routes
│   ├── database
?   ??? src/server.ts
??? uploads
??? web
│
├── frontend
│   ├── assets
│   ├── css
│   ├── js
│   ├── pages
│   └── index.html
│
└── README.md
```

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
* College email verification
  

## Author

**Shivang Pandey**

GitHub: https://github.com/Shivang0402

## Why PassItOn?

PassItOn is a platform built to create a sustainable campus ecosystem where reusable items continue to benefit students instead of becoming waste. By making second-hand resources easily accessible, the platform reduces costs, promotes responsible consumption, and strengthens collaboration within the college community.
