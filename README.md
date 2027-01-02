<h1 align="center">PassItOn</h1>

<p align="center">
  <strong>What you no longer need might be exactly what someone else needs.</strong>
</p>

<p align="center">
  A campus-exclusive marketplace for buying, selling and donating
  pre-owned items through verified student memberships and
  supervised handovers.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white" />
  <img src="https://img.shields.io/badge/React-20232A?style=flat-square&logo=react&logoColor=61DAFB" />
  <img src="https://img.shields.io/badge/Node.js-339933?style=flat-square&logo=nodedotjs&logoColor=white" />
  <img src="https://img.shields.io/badge/Express.js-000000?style=flat-square&logo=express&logoColor=white" />
  <img src="https://img.shields.io/badge/MongoDB-47A248?style=flat-square&logo=mongodb&logoColor=white" />
  <img src="https://img.shields.io/badge/Cloudinary-3448C5?style=flat-square&logo=cloudinary&logoColor=white" />
  <img src="https://img.shields.io/badge/Swagger-85EA2D?style=flat-square&logo=swagger&logoColor=black" />
</p>

<p align="center">
  <a href="#about">About</a> •
  <a href="#features">Features</a> •
  <a href="#how-it-works">How It Works</a> •
  <a href="#tech-stack">Tech Stack</a> •
  <a href="#getting-started">Getting Started</a> •
</p>

---

## About

Every academic year, students purchase textbooks, scientific
calculators, lab equipment and other academic essentials that
often become unnecessary after a semester or two.

Meanwhile, incoming students purchase the same items at full
price, unaware that someone within their own campus already
has one available.

Existing alternatives such as messaging groups and public
marketplaces introduce their own problems, including
unverified identities, scattered listings, conflicting purchase
requests and unreliable transactions.

**PassItOn** brings these exchanges into a verified college
community where students can discover affordable resources,
negotiate prices, donate unused belongings and complete
transactions through supervised campus handovers.

The objective is to make academic resources more accessible,
reduce unnecessary expenditure and encourage reuse within
college communities.

---

## Features

### Student Verification

- Passwordless authentication using email OTPs.
- Enrollment number verification against institutional records.
- College-specific access to listings and transactions.
- Role-based authorization for students, moderators and administrators.

### Marketplace

- Create, edit and manage product listings.
- List items for sale or donate them for free.
- Upload multiple product images.
- Search and discover available items within the campus.
- Listing moderation before publication.

### Negotiation & Reservations

- Send purchase requests and negotiate prices through counteroffers.
- Accept, decline or withdraw requests.
- Time-bound reservations with automatic expiry.
- Standby requests for previously reserved items.
- Protection against conflicting offers and duplicate reservations.

### Supervised Handovers

- Schedule appointments at designated campus exchange desks.
- Generate time-limited, single-use verification passes.
- Verify participant attendance and inspect items.
- Record payment acknowledgement and item possession.
- Complete transactions without advance online payments.

### Administration & Moderation

- Import and manage student records through CSV files.
- Review and approve marketplace listings.
- Manage exchange desks, appointment slots and capacity.
- Investigate reported issues and freeze disputed exchanges.
- Maintain transaction records and review histories.

### Notifications

- In-app notifications for marketplace activity.
- Email notifications through Brevo.
- Updates for offers, reservations and handover activity.

---

## How It Works

```mermaid
flowchart TD
    A[Student Registration] --> B[Email OTP Verification]
    B --> C[College Record Verification]
    C --> D[Campus Marketplace]

    D --> E[Create Listing]
    E --> F[Moderator Approval]
    F --> G[Published Listing]

    G --> H[Purchase or Donation Request]
    H --> I[Negotiation and Acceptance]
    I --> J[Item Reservation]

    J --> K[Schedule Appointment]
    K --> L[Supervised Handover]

    L --> M{Inspection Successful?}

    M -->|Yes| N[Offline Payment if Applicable]
    N --> O[Ownership Transfer]
    O --> P[Transaction Completed]

    M -->|Issue Reported| Q[Staff Review]
```

### Why supervised handovers?

PassItOn allows students to negotiate and reserve items digitally
while completing the actual exchange in person.

Buyers can inspect an item before paying, sellers can confirm
payment before transferring possession, and staff can intervene
when an issue arises.

The platform records the exchange without processing or holding
student payments.

---

## Technical Highlights

### Concurrent Request Handling

Multiple students may request the same item simultaneously.

PassItOn uses **optimistic concurrency control**, listing revisions,
offer version checks and atomic MongoDB updates to ensure that
competing requests cannot independently reserve the same item.

Outdated requests return an HTTP `409 Conflict` response.

### Reservation Management

Accepted offers reserve an item for a limited period.

Students have 24 hours to schedule a handover. Unscheduled
reservations expire automatically, restoring listing availability
and reopening eligible standby requests.

Reservation deadlines are persisted in MongoDB and checked
on server startup and every minute.

### Identity & Access Management

Student registration combines email verification with
institutional enrollment records.

MongoDB transactions maintain consistency during account
activation, while college-scoped authorization restricts
access to listings, student records and transactions.

### Handover Verification

Each participant receives a time-limited verification pass.

Passes are stored as SHA-256 digests and invalidated after
successful check-in. The system records inspection, payment
acknowledgement and possession confirmation throughout
the exchange.

---

## Tech Stack

| Layer | Technologies |
|---|---|
| Language | TypeScript, JavaScript |
| Frontend | React, Vite, CSS |
| Backend | Node.js, Express.js |
| Database | MongoDB, Mongoose |
| Authentication | JWT, Email OTP, HTTP-only Cookies |
| Authorization | Role-Based Access Control |
| Image Management | Multer, Cloudinary |
| Email Service | Brevo |
| API Documentation | OpenAPI 3.0, Swagger UI |
| Testing | Node.js Test Runner |
| Code Formatting | Prettier |

---

## Architecture

```mermaid
flowchart TD
    A[React Client] --> B[Express REST API]

    B --> C[Authentication and Authorization]
    C --> D[Controllers]
    D --> E[Business Logic and Services]

    E --> F[(MongoDB)]
    E --> G[Cloudinary]
    E --> H[Brevo]

    I[Reservation Expiry Service] --> F
```

The application follows a layered architecture separating
HTTP routing, authentication, business logic and database
operations.

Express serves the compiled React application and exposes
the REST API through the same origin.

---

## Getting Started

### Prerequisites

- Node.js 24 or above
- npm
- MongoDB replica set
- Git

### 1. Clone the Repository

```bash
git clone https://github.com/Shivang0402/PassItOn.git

cd PassItOn
```

### 2. Install Dependencies

```bash
npm ci --prefix backend

npm ci --prefix frontend
```

### 3. Configure Environment Variables

Create a `.env` file inside the `backend` directory using
[.env.example](backend/.env.example).

```env
PORT=3000

MONGO_URI=mongodb://127.0.0.1:27018/passiton?replicaSet=passitonLocal

JWT_SECRET=your_random_secret_of_at_least_32_characters

BREVO_API_KEY=
OTP_FROM=
OTP_FROM_NAME=PassItOn

PUBLIC_SITE_URL=http://localhost:3000

GRADUATION_GRACE_YEARS=0
ROSTER_SUPPORT_EMAIL=

CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
```

Generate a unique JWT secret using:

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

- Brevo credentials are required for real OTP delivery.
- Cloudinary credentials enable authenticated cloud image storage.
- Images are stored locally when Cloudinary is not configured.

### 4. Configure MongoDB

PassItOn requires a transaction-capable MongoDB replica set.

For a fresh local installation with `mongod` available:

```bash
cd backend

node scripts/local-replica.mjs --init

cd ..
```

Alternatively, configure an existing MongoDB replica set
using the appropriate connection URI.

Refer to the [Database and Roster Setup Guide](backend/docs/ROSTER.md)
for detailed instructions.

### 5. Build and Run

```bash
npm run build

npm start
```

Open **http://localhost:3000** in your browser.

---

## Demo Accounts

PassItOn includes a sample campus with preconfigured accounts,
listings and exchange scenarios.

| Account | Role | Functionality |
|---|---|---|
| Maya | Student | Browse listings, make offers and manage items |
| Arjun | Student | Respond to requests and negotiate offers |
| Riya | Moderator | Review listings and supervise exchanges |
| Kabir | Administrator | Explore campus and desk management |

Select a demo account from the landing page to explore
the application without registration.

Use separate browser profiles to simulate interactions
between different users.

> Demo accounts are shared. Use sample data only.

---

## Available Scripts

Run these commands from the repository root.

| Command | Description |
|---|---|
| `npm start` | Start the application |
| `npm run dev` | Start the backend in watch mode |
| `npm run dev:frontend` | Start the Vite development server |
| `npm run build` | Build the React frontend |
| `npm run typecheck` | Check both TypeScript projects |
| `npm test` | Build the frontend and run integration tests |
| `npm run format` | Format the codebase |
| `npm run format:check` | Check code formatting |

Before running TypeScript checks, install the backend compiler tools.

```bash
npm --prefix backend run setup:types
```

---


## Author

**Shivang Pandey**

[![GitHub](https://img.shields.io/badge/GitHub-Shivang0402-181717?style=for-the-badge&logo=github)](https://github.com/Shivang0402)
[![LinkedIn](https://img.shields.io/badge/LinkedIn-Shivang%20Pandey-0A66C2?style=for-the-badge&logo=linkedin)](https://www.linkedin.com/in/shivang-pandey-53300b3b2/)

---

<p align="center">
  <strong>Buy less. Reuse more. Pass it on.</strong>
</p>
