<h1 align="center">
  <img src="frontend/static/assets/mark.svg" width="44" alt=""> PassItOn
</h1>

<p align="center"><strong>Buy, sell or donate used essentials within your college.</strong><br>
Agree on a price online. Inspect the item and settle in person at a staffed campus desk.</p>

<p align="center">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white">
  <img alt="React" src="https://img.shields.io/badge/React-20232A?logo=react">
  <img alt="Node.js 24+" src="https://img.shields.io/badge/Node.js-24%2B-145C47?logo=nodedotjs&logoColor=white">
  <img alt="Express" src="https://img.shields.io/badge/Express-222222?logo=express">
  <img alt="MongoDB" src="https://img.shields.io/badge/MongoDB-145C47?logo=mongodb&logoColor=white">
</p>

<p align="center">
  <a href="#try-the-demo">Try the demo</a> ·
  <a href="#local-development">Run locally</a> ·
  <a href="backend/docs/GUIDE.md">API walkthrough</a> ·
  <a href="docs/PassItOn%20Design%20System.pdf">Design system</a>
</p>

## Why PassItOn?

A first-year student needs a calculator. A senior has one sitting in a drawer. In a busy group chat, the listing gets buried, several buyers ask for it, and nobody knows who has it reserved.

PassItOn keeps listings within a verified college community. Students can see what's available, agree on a price and inspect the item before paying. Reporting an issue pauses the exchange for staff review.

## How an exchange works

| Step | What happens |
| --- | --- |
| **Join** | Verify your email with a one-time code. [Account activation](backend/src/services/activation.ts) matches your email and enrollment number to the college roster in a MongoDB transaction. |
| **List or discover** | Post photos, condition and a price, or offer the item for free. Staff review listings before they appear in the campus catalogue. |
| **Make an offer** | Buyers and sellers can counter or accept an offer. Donations skip bargaining. Acceptance reserves the item and puts other requests on standby. |
| **Book a desk** | The seller proposes pickup times and the buyer picks one. If nobody books within 24 hours, the reservation expires and standby requests reopen. |
| **Complete the handover** | Staff check in both participants, record the inspection and confirm the transfer. For sales, payment happens offline. Either party can report an issue for staff review. |

## Try the demo

[Run the app locally](#local-development), then open [Demo accounts](http://localhost:3000/#demo). The server creates a sample campus on startup. No signup or email credentials are needed. Use sample data only.

- **Student Maya and Student Arjun** — In separate browser profiles, have Maya make an offer on Arjun's *Scientific calculator*. Switch to Arjun to counter or accept.
- **Moderator** — Review a pending listing or inspect the frozen *Calculator with case* exchange to see how a missing accessory can hold up a handover.
- **Admin** — Explore desk scheduling and campus management. Demo roles and student records are read-only.

## Under the hood

Express serves the React build and JSON API on one origin. Both use TypeScript.

- **Competing offers** — One [atomic MongoDB update](backend/src/controllers/requestController.ts) checks availability, listing revision and offer version before reserving an item. Stale offers return `409 Conflict`.
- **Reservation expiry** — [Reservation deadlines](backend/src/services/reservations.ts) survive restarts. The server checks for unscheduled reservations at startup and every minute.
- **Desk verification** — [Single-use passes](backend/src/controllers/handoverController.ts) expire and are stored as SHA-256 digests. Check-in clears the pass and records the staff action.

## Local development

Use **Node.js 24+**, npm and a **MongoDB replica set**. The bundled local setup requires `mongod` on your PATH or the `MONGOD` environment variable pointing to the executable.

```sh
git clone https://github.com/Shivang0402/PassItOn.git
cd PassItOn
npm ci --prefix backend
npm ci --prefix frontend
cd backend
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Copy `backend/.env.example` to `backend/.env` if needed. Paste the generated value into `JWT_SECRET` in `backend/.env`. For a fresh local database, set `MONGO_URI` as shown below. If you already have a replica set, use its URI and skip the initialization command.

```dotenv
MONGO_URI=mongodb://127.0.0.1:27018/passiton?replicaSet=passitonLocal
```

```sh
# From backend/, only for a fresh local replica
node scripts/local-replica.mjs --init
cd ..
npm run build
npm start
```

Open [PassItOn](http://localhost:3000) or the [searchable API reference](http://localhost:3000/docs).

<details>
<summary><strong>Real campus setup, email and photo storage</strong></summary>

- **Onboarding** — Follow the [roster guide](backend/docs/ROSTER.md) to create a college, provision the first administrator and import student records. See [roles and permissions](backend/docs/RBAC.md).
- **Email** — Set `BREVO_API_KEY` and a verified sender in `OTP_FROM` for passwordless sign-in. See [notification delivery](backend/docs/NOTIFICATIONS.md).
- **Photos** — Multer accepts up to six JPEG, PNG or GIF files, 5 MB each. Set all three Cloudinary credentials from [the template](backend/.env.example) in `backend/.env` for authenticated storage, or persist `uploads/` locally.
- **Deployment** — Use HTTPS, `NODE_ENV=production` and a single origin for the UI and API. Configure trusted proxies for IP rate limits. Keep real student data out of shared demo accounts.

</details>

<details>
<summary><strong>Development, tests and API tools</strong></summary>

Run from the repository root.

| Command | Purpose |
| --- | --- |
| `npm run dev` and `npm run dev:frontend` | Start Express and Vite in separate terminals. |
| `npm --prefix backend run setup:types` then `npm run typecheck` | Install compiler tools and check both TypeScript projects. |
| `npm test` | Build React and run integration tests with an isolated local MongoDB replica and mocked email. |
| `npm run format:check` | Check formatting with Prettier. |
| `npm --prefix backend/docs install` | Enable [Swagger UI](http://localhost:3000/docs?swagger=1). |

Import the [OpenAPI specification](backend/docs/openapi.json) into Postman. API writes require `X-PassItOn: 1`. Interactive requests can modify data and send email, so use a development database.

[Requests and offers](backend/docs/REQUESTS.md) · [Scheduling and issues](backend/docs/SCHEDULING.md) · [Integration tests](backend/test)

</details>

---

Built by [Shivang Pandey](https://github.com/Shivang0402)
