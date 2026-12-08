# n8n automation

Three exported workflows live in [`workflows/`](./workflows):

| File | Trigger | What it does |
| --- | --- | --- |
| `01-request-notification.json` | Webhook `POST /webhook/lendloop/request` (called by Convex) | Verifies the HMAC signature, e-mails the recipient, responds `200` |
| `02-overdue-reminders.json` | Daily schedule (09:00) | Fetches overdue loans from Convex over signed HTTP, e-mails each borrower, writes the reminder back to Convex |
| `03-error-handler.json` | Error Trigger | Reports a failed execution to Convex and e-mails the admin |

## Local (Docker)

From the repository root:

```bash
docker compose up -d
```

- n8n: <http://localhost:5678> (create the owner account on first visit)
- Mailpit inbox: <http://localhost:8025>
- SMTP for development: host `mailpit`, port `1025`, no auth, no TLS

Environment variables come from `.env` (see `.env.example`). They are read in
workflows with `$env.*`.

## Brevo e-mail (HTTP API)

The workflows call Brevo's transactional API directly
(`POST https://api.brevo.com/v3/smtp/email`) with an `api-key` header read from
`$env.BREVO_API_KEY` — no n8n credential needed, and no SMTP ports to unblock.

1. Brevo → **Senders & IP** → verify `LENDLOOP_FROM_EMAIL`.
2. Brevo → **SMTP & API → API keys** → create a key.
3. Put it in `.env` (local) / the Railway service variables (production):
   `BREVO_API_KEY=...`, then restart n8n.

Without a key the Brevo node returns `401` and the workflow fails into the error
handler (which is the intended visibility). Mailpit in `docker-compose.yml` is
only there for SMTP experiments; the shipped workflows don't use it.

## Import

1. n8n → **Workflows → Import from file**, pick the three JSON files.
2. Open the two e-mail workflows and, in **Workflow settings → Error workflow**,
   select `LendLoop · Error handler`.
3. Make sure `BREVO_API_KEY`, `LENDLOOP_*` and `N8N_*` env vars are set.
4. Activate `01` and `02` (webhook and schedule).

The Webhook node uses **Raw body** so the HMAC is verified over the exact bytes
Convex signed. If you rebuild that node, keep that option enabled.

## Signing scheme

The Code nodes use Node's `crypto` module and read `LENDLOOP_*` from the
environment, so the n8n host needs:

```
NODE_FUNCTION_ALLOW_BUILTIN=crypto
N8N_BLOCK_ENV_ACCESS_IN_NODE=false
```

Both are already set in `docker-compose.yml`; set the same on Railway. Never set
these to expose unrelated modules or secrets you don't need in workflows.

Both directions use the same canonical string:

```
X-LendLoop-Signature: t=<unix seconds>,v1=<hex hmac-sha256(secret, `${t}.${rawBody}`)>
```

- Receivers verify against the **raw** body (before `JSON.parse`), reject
  timestamps outside ±5 minutes, and persist the signature to prevent replays
  (Convex keeps accepted signatures in `httpReplays`).
- Two independent secrets are used: `LENDLOOP_OUTBOUND_SECRET` (Convex → n8n)
  and `LENDLOOP_INBOUND_SECRET` (n8n → Convex).
- For `GET` requests the body is empty: sign `"<t>."`.

## Reliability

- Convex writes notifications to an outbox table in the same transaction as the
  state change, then a scheduled action delivers them with exponential backoff
  (30s → 2m → 10m, 4 attempts). A down n8n never blocks a user mutation.
- n8n e-mail nodes retry 3 times; failures route to the error workflow.
- Reminder write-backs are deduplicated by `reminderKey`
  (`reminder:<requestId>:<yyyy-mm-dd>`), so retries never double-count.

## Deploying to Railway

1. New project → deploy Docker image `docker.n8n.io/n8nio/n8n` (or this repo's
   `n8n/Dockerfile`).
2. Add a **Postgres** service and set `DB_TYPE=postgresdb`,
   `DB_POSTGRESDB_HOST=${{Postgres.PGHOST}}`, … (or use the SQLite volume).
3. Mount a volume at `/home/node/.n8n` so the encryption key and credentials
   survive redeploys.
4. Set the variables from `.env.example` (`N8N_ENCRYPTION_KEY`,
   `LENDLOOP_*`, `N8N_WEBHOOK_URL`, `N8N_HOST`, `N8N_PROTOCOL=https`,
   `GENERIC_TIMEZONE`).
5. Generate a public domain; `N8N_WEBHOOK_URL` must be
   `https://<domain>/` so the Convex `N8N_WEBHOOK_URL` matches.

