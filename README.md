# Coupon Pipeline

A small service that turns Typeform submissions into unique referral codes and emails them to the user automatically.

---

## What this project does

When someone fills out a referral form, this service:

1. Receives the submission from Typeform.
2. Generates a unique referral code.
3. Saves the user and their code in a database.
4. Emails the code to the user.

The user never has to contact the server, log in, or wait on a page. Typeform handles the form and its validation; this service handles everything after the submission.

## Why it is useful

- **No manual work.** Codes are generated and sent without anyone copying data around.
- **Real time.** The user gets their code right after submitting the form.
- **Safe to retry.** Duplicate submissions are detected with an idempotency key, so a retry does not create a second record or a second code.
- **Reliable.** Emails are processed in a background queue with automatic retries instead of blocking the request.

---

## How it works

```mermaid
flowchart LR
  TF[Typeform form] -->|POST /api/referral/webhook| API[Express API]
  API -->|add create-referral-code job| Q[(Redis queue)]
  Q --> W1[Worker: create-referral-code]
  W1 -->|save user + code| DB[(MongoDB)]
  W1 -->|add send-referral-code job| Q
  Q --> W2[Worker: send-referral-code]
  W2 -->|send email| R[Resend]
  W2 -->|mark as emailed| DB
```

In plain terms:

1. Typeform calls our **webhook** with the form data.
2. The API adds a job to a **queue** (BullMQ on Redis) and returns `200` immediately, so Typeform does not wait.
3. A **worker** picks up the job, generates a code, saves the user, and queues a second job.
4. The second job sends the code by email through **Resend**.

A "webhook" is just an HTTP endpoint that another system calls for you. A "worker" is a separate process that does the slow work outside the request.

---

## Tech stack

| Layer | Technology |
| --- | --- |
| Language | TypeScript (ESM) |
| Runtime | Node.js 20+ |
| API | Express 5 |
| Database | MongoDB via Mongoose |
| Queue | BullMQ with Redis |
| Email | Resend |
| Package manager | pnpm |

---

## Project structure

```
src/
  index.ts              API entry point (starts HTTP server)
  config/
    env.ts              Loads environment variables first
    db.config.ts        Connects to MongoDB
  routes/
    index.routes.ts     Combines route modules
    webhook.routes.ts   POST /referral/webhook
  controller/           Reserved for request handlers
  middleware/
    webhook.middleware.ts  Validates referral payloads
  services/
    referral.service.ts Creates codes and handles duplicates
    mail.service.ts     Sends the referral email
  lib/
    redis.ts            Redis connection
    queue.ts            BullMQ email queue
    mailer.ts           Resend client wrapper
    shutdown.ts         Graceful shutdown on SIGTERM/SIGINT
  workers/
    email.worker.ts     Processes queued jobs
  models/
    users.models.ts     User schema
    code.models.ts      Discount code schema (reserved)
  utils/
    code.ts             Referral code generator
    html.ts             Escapes user input for email HTML
  __tests__/            Unit tests
```

The API and the worker are **two separate processes**. You can scale, restart, or deploy them independently.

---

## Prerequisites

- Node.js 20 or newer
- pnpm (`corepack enable` is the easiest way)
- A Redis instance (local or hosted)
- A MongoDB database (for example, MongoDB Atlas)
- A Resend API key

---

## Environment variables

Create a `.env` file in the project root. Never commit it.

| Variable | Required | Description | Example |
| --- | --- | --- | --- |
| `PORT` | Yes (local) | Port the API listens on. Render sets this automatically. | `4000` |
| `DATABASE_URL` | Yes | MongoDB connection string. | `mongodb+srv://user:pass@cluster.mongodb.net/coupon-pipeline` |
| `REDIS_URL` | Yes | Redis URL used by BullMQ. | `redis://127.0.0.1:6379` |
| `RESEND_API_KEY` | Yes | API key for sending email. | `re_xxxxxxxx` |
| `RESEND_TIMEOUT_MS` | No | Timeout for the Resend request in milliseconds. Defaults to `10000`. | `10000` |
| `LOG_LEVEL` | No | pino log level (`debug`, `info`, `warn`, `error`). Defaults to `info` in production. | `info` |
| `SENTRY_DSN` | No | Sentry DSN. Sentry is disabled when unset. | `https://key@o0.ingest.sentry.io/0` |
| `SENTRY_ENVIRONMENT` | No | Environment label shown in Sentry. Defaults to `NODE_ENV`. | `production` |

Example `.env` (use your own values):

```dotenv
PORT=4000
DATABASE_URL=mongodb+srv://user:password@cluster.mongodb.net/coupon-pipeline
REDIS_URL=redis://127.0.0.1:6379
RESEND_API_KEY=re_xxxxxxxx
LOG_LEVEL=debug
# SENTRY_DSN=...
```

On Render, set these in the service's **Environment** tab instead of using a file.

### Observability

Logs are structured JSON via pino (`pino-pretty` locally) and go to stdout, where Render captures them. Errors and failed jobs are also sent to Sentry when `SENTRY_DSN` is set.

To enable Sentry (free Developer plan):

1. Create a Node/Express project in Sentry and copy its DSN.
2. Set `SENTRY_DSN` (and `SENTRY_ENVIRONMENT=production`) on Render.
3. In Sentry → **Alerts**, add an email rule for new issues (and optionally an error-rate rule).

`GET /health` is a liveness check (process up). `GET /ready` returns `503` when MongoDB or Redis is unavailable.

---

## Run locally

1. **Install dependencies**

   ```bash
   pnpm install
   ```

2. **Start Redis**

   ```bash
   # macOS / Linux with Redis installed
   redis-server

   # or as a background service (Ubuntu)
   sudo systemctl start redis-server

   # check it is up
   redis-cli ping   # should print PONG
   ```

3. **Create `.env`** with the variables listed above.

4. **Start the API**

   ```bash
   pnpm dev
   ```

   You should see:

   ```
   MongoDB connected successfully
   Redis connected
   Server is running on 4000
   ```

5. **Start the worker** in a second terminal:

   ```bash
   node --env-file=.env --import tsx src/workers/email.worker.ts
   ```

   `--env-file` loads `.env` before the worker's modules run, so `REDIS_URL` and `RESEND_API_KEY` are available.

> The worker is designed to run as its own process. See [Known limitations](#known-limitations--roadmap) for what the worker entrypoint still needs.

---

## API reference

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/` | Simple sanity check. |
| `GET` | `/health` | Health check for monitoring and Render. |
| `POST` | `/api/referral/webhook` | Receives a referral submission. |

### `POST /api/referral/webhook`

Request body (Typeform `form_response` webhook):

```json
{
  "event_id": "01MBAW9R8W20ZX6PBYRFXXPD60",
  "event_type": "form_response",
  "form_response": {
    "form_id": "jDCr2PZy",
    "token": "cvrg1x6iouktcvrgoxr8u6djjtghwt56",
    "answers": [
      {
        "type": "text",
        "text": "Ada",
        "field": { "id": "o9LeY0pVugl4", "type": "short_text", "ref": "first_name" }
      },
      {
        "type": "email",
        "email": "ada@example.com",
        "field": { "id": "qmTjbVcQr3gr", "type": "email", "ref": "email_address" }
      }
    ]
  }
}
```

The webhook maps `form_response.token` → `idempotencyKey`, the `first_name` answer → `firstname`, and the `email_address` answer → `email`. Other Typeform fields (`definition`, `ending`, timestamps, etc.) are ignored.

Minimal request for local testing:

```bash
curl -X POST http://localhost:4000/api/referral/webhook \
  -H "Content-Type: application/json" \
  -d '{"form_response":{"token":"test-token-1","answers":[{"text":"Ada","field":{"ref":"first_name"}},{"email":"ada@example.com","field":{"ref":"email_address"}}]}}'
```

Response (`200`):

```json
{ "message": "Webhook received successfully" }
```

> The `200` only confirms receipt. The code generation and email happen asynchronously in the worker, so check the worker logs to confirm processing.

The webhook validates `form_response.token` and requires both a firstname and a valid email answer. If anything is missing or invalid, it returns `400` with a short message.

---

## How codes and duplicates are handled

- **Code format:** a random 6-character alphanumeric code, generated with Node's cryptographically secure `crypto.getRandomValues`.
- **One code per email:** `email` is unique in the database.
- **Idempotency:** `idempotent_key` is unique. If the same submission arrives twice (for example, because Typeform retried), the second job is treated as a duplicate and does not create a new user.
- **One email per user:** `referral_email_sent` is flipped to `true` after the email is sent, so a retried job does not send a second email.

**Idempotency key:** the webhook uses Typeform's `form_response.token`, which stays the same across Typeform retries of the same submission.

---

## Data model

`users` collection (active):

| Field | Type | Notes |
| --- | --- | --- |
| `firstname` | String | Required |
| `email` | String | Required, unique |
| `referral_code` | String | Unique |
| `idempotent_key` | String | Required, unique |
| `referral_email_sent` | Boolean | Defaults to `false` |
| `count` | Number | Reserved |
| `createdAt`, `updatedAt` | Date | Added automatically |

`discount_code` (in `code.models.ts`) is reserved for future discount-code support and is not used yet.

---

## Scripts

| Command | What it does |
| --- | --- |
| `pnpm dev` | Runs the API with hot reload. |
| `pnpm build` | Compiles TypeScript into `dist/`. |
| `pnpm start` | Runs the compiled API (`node dist/index.js`). |
| `pnpm test` | Runs the unit tests with Jest. |

---

## Deployment on Render

The API and the worker run as two separate Render services, both connected to a hosted Redis instance and MongoDB Atlas.

### 1. Redis

Create a **Render Key Value** instance (or another managed Redis). Copy its internal `REDIS_URL` (use `rediss://...` if TLS is enabled).

### 2. Web service (API)

- **Build command:** `pnpm install --frozen-lockfile && pnpm build`
- **Start command:** `pnpm start`
- **Health check path:** `/health`
- **Environment:** `DATABASE_URL`, `REDIS_URL`, `RESEND_API_KEY` (`PORT` is set by Render)

### 3. Background worker

Create a **Background Worker** service from the same repository:

- **Build command:** `pnpm install --frozen-lockfile && pnpm build`
- **Start command:** `node dist/workers/email.worker.js`
- **Environment:** `DATABASE_URL`, `REDIS_URL`, `RESEND_API_KEY`
- No port is needed for a background worker.

### Notes

- Allow Render's outbound IPs in MongoDB Atlas (or `0.0.0.0/0` for testing).
- The API and worker must use the **same** `REDIS_URL`, or the worker will not see the jobs.
- The worker needs a MongoDB connection to process jobs. Check the roadmap before deploying it on its own.

---

## Testing

Run the unit tests:

```bash
pnpm test
```

Manual end-to-end check (with the API and worker both running):

1. `curl http://localhost:4000/health` → should return `{"status":"ok", ...}`.
2. Send a webhook request with the `curl` example above.
3. Check the API logs for `create-referral-code enqueued`.
4. Check the worker logs for `createReferralCode job processed`, `sendReferralCode job processed`, and `Email sent` (use `LOG_LEVEL=debug` to see the per-job logs).
5. Check MongoDB for the saved user, and check the inbox for the email.

---

## Known limitations / roadmap

- **Typeform signature verification is pending.** The webhook validates the payload shape but does not yet verify `Typeform-Signature`, so anyone with the URL could send a request. Add signature verification before exposing it publicly.
- **Worker must run as a separate process.** The worker entrypoint does not yet load environment variables or connect to MongoDB on its own; only `src/index.ts` connects to the database. A dedicated worker entrypoint (env + `connectDB()` before processing) is required before the Render Background Worker can process jobs reliably.
- **`controller/` is still scaffolding.** Request handling lives in the route. The `middleware/` folder holds payload validation; Typeform signature verification is still on the roadmap.
- **`discount_code` model is unused.** It is reserved for future discount-code features.

---

## License

ISC
