# Architecture

## System context

```mermaid
flowchart LR
  U[Neighbor] -->|HTTPS| N[Next.js 16 · Vercel]
  N -->|session JWT| C[Clerk]
  N <-->|WebSocket / queries| V[Convex]
  V -->|outbox: signed POST| W[n8n · Railway]
  W -->|Brevo API| B[Brevo]
  W -->|signed GET / write-back| V
  N -.->|auth headers| V
```

- **Next.js** renders the UI and hosts the Clerk session. It holds no business
  state; every read/write goes through Convex hooks.
- **Convex** is the source of truth: schema, authorization, mutations,
  queries, HTTP endpoints and the delivery outbox.
- **n8n** owns e-mail sending and the daily reminder sweep. It is the only
  component that talks to Brevo.

## Layers

| Layer | Files | Responsibility |
| --- | --- | --- |
| Data | `convex/schema.ts` | Tables, indexes and vocabularies |
| Authorization | `convex/authz.ts` | `requireUser`, `requireAdmin`, `requireOwner`, structured errors |
| Domain | `convex/tools.ts`, `convex/requests.ts` | Listing CRUD, request state machine, overlap rules |
| Admin | `convex/admin.ts` | Admin-only reads, Trusted Lender, audit log |
| Integration | `convex/automation.ts`, `convex/http.ts`, `convex/lib/hmac.ts` | Outbox delivery, signed endpoints, HMAC |
| UI | `app/`, `components/` | Public board, dashboard, admin panel |

Authorization lives in the domain layer, not the UI. The UI merely hides what
the backend would reject anyway.

## Request lifecycle

```mermaid
sequenceDiagram
  participant Bob
  participant Convex
  participant Outbox
  participant n8n
  participant Brevo
  participant Alice

  Bob->>Convex: requests.create(toolId, dates)
  Convex->>Convex: validate window + overlap + ownership
  Convex->>Outbox: insert notification (same transaction)
  Convex-->>Bob: requestId
  Outbox->>n8n: POST signed {type, tool, dates, recipient}
  n8n->>n8n: verify HMAC + timestamp
  n8n->>Brevo: send e-mail
  Brevo-->>Alice: "New request for your tool"
  n8n-->>Outbox: 200 OK
  Alice->>Convex: requests.decide(approved)
  Convex->>Outbox: notification for Bob
```

State machine:

```
pending ──approve──► approved ──return──► returned
   │                    │
   ├──decline──► declined
   └──cancel───► cancelled
```

Only `pending` can be answered; only `approved` can be returned. Overlap is
re-checked at approval time, not just at request time.

## Overdue reminder sweep

```mermaid
sequenceDiagram
  participant Cron as n8n schedule (09:00)
  participant n8n
  participant Convex
  participant Brevo

  Cron->>n8n: daily trigger
  n8n->>n8n: sign GET (t + ".")
  n8n->>Convex: GET /automation/overdue (signed)
  Convex->>Convex: verify HMAC, timestamp, replay key
  Convex-->>n8n: { items: [overdue loans, minimal fields] }
  loop each overdue loan
    n8n->>Brevo: reminder e-mail
  end
  n8n->>n8n: sign POST body
  n8n->>Convex: POST /automation/reminders (signed, reminderKey[])
  Convex->>Convex: dedupe by reminderKey, update loan
  Convex-->>n8n: { accepted, duplicates }
```

Overdue is *derived* (`status = approved && endDate < now`), never stored, so a
missed cron can't corrupt loan state. The cron only notifies.

## Notification outbox

`notifications` rows are inserted in the same transaction as the business
change (`requests.ts::enqueueNotification`). A scheduled action
(`automation.ts::deliverNotification`) posts to n8n. On failure
`markNotificationFailed` schedules backoff retries (30s, 2m, 10m; 4 attempts),
then marks the row `failed`. The UI activity feed reads the same rows, which is
why "Reminder sent 2 days ago" needs no extra table.

Idempotency keys:

| Event | Key |
| --- | --- |
| Request created | `request:<id>:created:lender` |
| Approved / declined | `request:<id>:<decision>:borrower` |
| Cancelled | `request:<id>:cancelled:lender` |
| Returned | `request:<id>:returned:borrower` |
| Overdue reminder | `reminder:<id>:<yyyy-mm-dd>` |

## Trust boundaries

1. **Browser → Next.js**: Clerk session cookie; never trusted for roles.
2. **Browser → Convex**: Clerk JWT (`aud: convex`), verified by Convex from
   `CLERK_JWT_ISSUER_DOMAIN`. Client arguments are validated server-side.
3. **Convex → n8n**: HMAC with `LENDLOOP_OUTBOUND_SECRET`.
4. **n8n → Convex**: HMAC with `LENDLOOP_INBOUND_SECRET`, timestamp window,
   replay table.

Separate secrets per direction mean a leak on one side doesn't open the other.
