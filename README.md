# LendLoop

> Borrow what you need. Lend what you don’t.

LendLoop is a neighborhood tool-lending board: neighbors list tools, request them for a date range, and get automated e-mail notifications and overdue reminders handled by n8n.

**Stack:** Next.js 16 (App Router) · TypeScript · Tailwind CSS 4 · Clerk · Convex · n8n · Brevo SMTP

**Live app:** https://lendloop-ashen.vercel.app · **Automation:** n8n (self-hosted via Docker)

---

## Features

**Public board (no account)**
- LendLoop branding, tagline and a read-only list of available tools.
- Only the tool **name and category** are exposed — no owners, ids or descriptions.
- “Sign in to lend or borrow” wired to Clerk.

**Signed-in experience**
- List a tool (name, category, condition, description), edit and remove your own.
- Browse all tools with availability status, filterable by category.
- Request a tool for a date range; overlapping approved loans are rejected server-side.
- “My listings”, “My requests” and “Incoming requests” views.
- Approve / decline requests for your tools, and mark a loan as returned.

**Roles**
- `admin`: remove any listing (audited), see all loans, mark a lender as *Trusted Lender*.
- `user`: create/edit/delete only their own listings, act only on requests involving their own tools or borrowing.
- Roles are enforced in Convex functions, not the UI. `admin` comes from a server-side `ADMIN_EMAILS` allowlist.

**Automation**
- Request notifications: Convex → signed n8n webhook → e-mail.
- Daily overdue reminders: n8n schedule → signed Convex endpoint → e-mail → idempotent write-back.
- Error workflow reports failures back to Convex (visible in the admin panel) and e-mails the admin.
- Recent automation activity is shown on each loan (“Reminder sent 2 days ago”).

---

## Architecture

```mermaid
flowchart LR
  U[Neighbor] -->|HTTPS| N[Next.js 16 · Vercel]
  N -->|session| C[Clerk]
  N <-->|queries & mutations| V[Convex]
  V -->|outbox · signed POST| W[n8n · Railway]
  W -->|SMTP| B[Brevo]
  W -->|signed GET / write-back| V
```

- **Next.js** is UI-only. It holds the Clerk session and renders Convex data.
- **Convex** is the source of truth: schema, authorization, domain rules, HTTP actions and the notification outbox.
- **n8n** sends e-mail and runs the daily reminder sweep. It never stores business state.

Deeper dives: [architecture](./docs/architecture.md) · [threat model](./docs/threat-model.md) · [n8n setup](./n8n/README.md)

### Data model

| Table | Purpose | Key indexes |
| --- | --- | --- |
| `users` | Clerk id, e-mail, name, role, trusted lender | `by_clerkId`, `by_email` |
| `tools` | Listing + owner + status (`active`/`removed`) | `by_owner`, `by_status` |
| `borrowRequests` | Date range, parties, status, reminder bookkeeping | `by_tool`, `by_borrower`, `by_lender`, `by_status_endDate` |
| `notifications` | Outbox + activity feed + reminder dedupe keys | `by_request`, `by_idempotencyKey`, `by_status` |
| `automationFailures` | Errors reported by n8n | `by_createdAt` |
| `auditEvents` | Admin actions, append-only | `by_createdAt` |
| `httpReplays` | Accepted webhook signatures (replay protection) | `by_key`, `by_expiresAt` |

### Roles & rules

| Action | Owner | Other user | Admin |
| --- | --- | --- | --- |
| Create listing | ✅ | ✅ | ✅ |
| Edit listing | ✅ | ❌ | ❌ (moderation is removal only) |
| Remove listing | ✅ | ❌ | ✅ (audited) |
| Request a tool | — | ✅ | ✅ |
| Approve / decline | ✅ lender | ❌ | ✅ |
| Mark returned | ✅ lender/borrower | ❌ | ✅ |
| Trusted Lender toggle | ❌ | ❌ | ✅ |
| View all loans | ❌ | ❌ | ✅ |

---

## Security decisions

- **Two independent HMAC secrets**, one per direction. A leak on the n8n side can’t forge Convex responses.
- **Verify the raw body**, then parse it. Re-serializing JSON before verifying is the classic signature bug.
- **Timestamp window (±5 min) + replay table.** Accepted signatures are burned atomically (Convex mutations are serializable), so a captured request can’t be reused.
- **No client-supplied identity or roles.** Functions read `ctx.auth.getUserIdentity()`; user ids and roles never come from arguments.
- **Every mutation checks ownership**, not just authentication.
- **Public projection is a literal `{ name, category }`**, so “no owner details” can’t regress accidentally.
- **Machine writes are internal functions** (`internalMutation` / `internalQuery`), unreachable from the browser.
- **Structured errors** (`ConvexError { code, message }`) without leaking internals.
- **CSP, HSTS, frame denial, nosniff, restrictive referrer/permissions policies** in `next.config.ts`.
- **Secrets only in environment variables / n8n credentials**; `.env*` is gitignored and exported workflow JSON contains no values.
- **Data minimization in notifications**: no descriptions, addresses or free text ever leave the app.

---

## Local setup

**Prerequisites:** Node 20+, npm, Docker (for n8n + Mailpit), a Clerk account, a Convex account.

```bash
git clone <repo>
cd lendloop
npm install
cp .env.example .env.local   # fill in Clerk + Convex values
```

1. **Clerk** → create an app → copy the publishable and secret keys → **JWT Templates → New → Convex**, keep the name `convex`, copy its **Issuer** URL.
2. **Convex** → `npx convex dev` (logs you in, creates the dev deployment, writes `CONVEX_DEPLOYMENT` and `NEXT_PUBLIC_CONVEX_URL`, generates `convex/_generated`).
3. In the **Convex dashboard → Settings → Environment Variables**, add `CLERK_JWT_ISSUER_DOMAIN=<Clerk issuer>`, `ADMIN_EMAILS=<your e-mail>`, and the automation secrets (see below).
4. `npm run dev` → <http://localhost:3000>. Sign up, and because your e-mail is in `ADMIN_EMAILS`, you become admin on first load.
5. Optional demo data: `npm run seed`.

### n8n locally

```bash
docker compose up -d      # n8n :5678, Mailpit UI :8025
```

Then follow [`n8n/README.md`](./n8n/README.md): import the three workflows, create the SMTP credential (Mailpit locally, Brevo in production), attach it, set the error workflow, activate.

### Environment variables

| Variable | Where | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_CONVEX_URL` | Vercel + local | Convex deployment URL |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Vercel + local | Clerk frontend |
| `CLERK_SECRET_KEY` | Vercel + local | Clerk backend |
| `CONVEX_DEPLOY_KEY` | Vercel + local (CLI) | Deploy Convex functions from CI |
| `CLERK_JWT_ISSUER_DOMAIN` | Convex | Verify Clerk JWTs |
| `ADMIN_EMAILS` | Convex | Admin allowlist |
| `N8N_WEBHOOK_URL` | Convex | Outbound notification webhook |
| `LENDLOOP_OUTBOUND_SECRET` | Convex + n8n | Sign Convex → n8n |
| `LENDLOOP_INBOUND_SECRET` | Convex + n8n | Sign n8n → Convex |
| `LENDLOOP_CONVEX_URL` | n8n | `.convex.site` HTTP actions URL |
| `LENDLOOP_FROM_EMAIL` | n8n | Sender address |
| `LENDLOOP_APP_URL` | n8n | Link in e-mails |
| `ADMIN_EMAIL` | n8n | Error alerts |
| `N8N_ENCRYPTION_KEY` | n8n | Persist credential encryption |

Generate secrets with `openssl rand -hex 32` (or any 32+ random bytes).

---

## Testing

```bash
npm run typecheck   # tsc --noEmit
npm run lint        # eslint
npm test            # vitest (edge-runtime)
```

The suite covers the security-critical behaviour: public data projection,
unauthenticated rejection, overlapping-loan conflicts, lender-only approvals,
owner-only edits, admin moderation + audit trail, admin-only queries, and
idempotent reminder write-back. HMAC tests include a known SHA-256 vector,
tampering, stale timestamps and malformed headers.

---

## Deployment

1. **Convex** → `npx convex deploy` with a production deploy key (or let Vercel run it). Set the production env vars first, and add the Clerk issuer domain to the production deployment.
2. **Vercel** → connect the GitHub repo, add the env vars above. Build command:
   ```bash
   npx convex deploy --cmd "npm run build"
   ```
3. **n8n on Railway** → Docker image `docker.n8n.io/n8nio/n8n`, volume at `/home/node/.n8n`, Postgres, env vars, public domain. Update `N8N_WEBHOOK_URL` in Convex to `https://<n8n-domain>/webhook/lendloop/request`.
4. **Brevo** → verify the sender, create an SMTP key, attach as the n8n SMTP credential.
5. In Convex, set `LENDLOOP_CONVEX_URL` on n8n to the **`.convex.site`** host (HTTP actions), not `.convex.cloud`.

---

## What I’d change to run this in production

- **Rate limiting** on the HTTP automation endpoints and on borrow requests, plus abuse throttling per user.
- **Clerk production instance** with a custom domain, and a Clerk webhook for user lifecycle (instead of on-demand upsert).
- **Rotate automation secrets** per environment and restrict the n8n editor behind auth/IP allowlist; only `/webhook/*` should be public.
- **Observability**: Sentry for the app and Convex error hooks, Datadog/log drains for n8n executions, alerts on `automationFailures` and failed outbox rows.
- **E-mail delivery guarantees**: provider idempotency keys (or an n8n-side dedupe store) to close the at-least-once gap between “SMTP accepted” and “write-back acknowledged”.
- **Retention & deletion**: account deletion, notification/audit retention windows, backups with tested restores.
- **Scale**: pagination and search indexes for the board, Convex file storage for tool photos, per-tool calendar view.
- **Testing**: Playwright end-to-end tests and n8n workflow tests against a mocked SMTP.
- **Accessibility audit** and localization.

---

## Repo layout

```
app/                    public board, sign-in/up, dashboard, admin
components/             UI primitives, dashboard and admin views
convex/                 schema, authz, tools, requests, admin,
                        automation, http actions, HMAC, seed
convex/_generated/      Convex generated types (committed)
n8n/workflows/          exported workflow JSON (no secrets)
docker-compose.yml      n8n + Postgres + Mailpit for local automation
tests/                  vitest + convex-test suites
docs/                   architecture and threat model
proxy.ts                Clerk route protection (Next 16 proxy)
```

## AI assistance

LLM assistance was used while developing this project; the take-home explicitly allows it. Architecture, security decisions and review were done by the author.

## License

MIT
