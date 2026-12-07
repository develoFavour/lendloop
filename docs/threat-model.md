# Threat model

Scope: the LendLoop app, its Convex backend and the n8n automation bridge.

| # | Threat | Impact | Control |
| --- | --- | --- | --- |
| 1 | Forged webhook call to n8n (fake "approved" e-mail) | Phishing / spam | HMAC-SHA256 over `${t}.${rawBody}` with `LENDLOOP_OUTBOUND_SECRET`; timestamp window ±5 min |
| 2 | Forged call to Convex HTTP endpoints (fake reminder write-back) | Data tampering, notification spam | Separate `LENDLOOP_INBOUND_SECRET`; verified on raw body before parsing |
| 3 | Replay of a captured signed request | Duplicate writes / reminders | Timestamp window + one-time signature rows in `httpReplays` (serializable mutation); daily purge |
| 4 | Secret leakage through workflow JSON or repo | Full bridge compromise | Secrets only via `$env` / n8n credentials; `.env*` gitignored; exported JSON contains no values |
| 5 | IDOR: acting on someone else's listing/request | Unauthorized changes | Ownership checks in every mutation (`requireOwner`, lender/borrower checks); ids alone grant nothing |
| 6 | Privilege escalation via client input | Admin actions by a user | Role comes from the `users` row, set only from the server-side `ADMIN_EMAILS` allowlist; no role arguments anywhere |
| 7 | UI-only authorization bypass (calling functions directly) | Same as above | All rules enforced in Convex functions; the UI is cosmetic |
| 8 | PII scraping of the public board | Privacy harm | `listPublic` projects literally `{ name, category }`; no owner, id, description or loan data |
| 9 | Over-borrowing / double booking | User conflict | Overlap check at request and again at approval, inside serializable mutations |
| 10 | Duplicate reminder records from retries | Inflated counts, duplicate e-mails | Deterministic `reminderKey` + idempotent write-back; outbox dedupe |
| 11 | Silent automation failure | Missed notifications | Node retries, error workflow, `automationFailures` table surfaced in admin UI, outbox backoff |
| 12 | Malicious reminder payload (huge strings / bad ids) | DoS, injection | Length caps, Convex argument validators reject malformed ids, JSON parse guarded |
| 13 | XSS via tool names/descriptions | Session theft | React escaping; no `dangerouslySetInnerHTML`; CSP header |
| 14 | Clickjacking | UI redress | `X-Frame-Options: DENY`, `frame-ancestors 'none'` |
| 15 | MIME sniffing | Content-type attacks | `X-Content-Type-Options: nosniff` |
| 16 | Supply-chain risk | Code execution | Lockfile committed, `npm audit` in CI, minimal dependencies |
| 17 | n8n editor exposed publicly | Workflow/secrets access | In production, restrict the editor (auth + IP allowlist) and expose only `/webhook/*`; document in production note |
| 18 | Abuse / spam of requests | Resource exhaustion | Not solved in the take-home: rate limiting is listed as a production follow-up |
| 19 | Data retention / deletion | Privacy compliance | Follow-up: account deletion and notification retention policy are documented in the production note |

## Data minimization

- Public board: tool name + category only.
- Authenticated browse: first name of owner, availability window; no e-mail.
- n8n payload: request id, tool name, dates, status, recipient e-mail/name,
  idempotency key. No descriptions, addresses or free text.
- Overdue endpoint: only borrowers with loans, minimal fields, max 100 rows.
- Logs: no secrets or tokens; Convex errors are structured `{code, message}`.

## Assumptions

- Clerk is trusted for authentication; Convex verifies its JWTs.
- Convex and n8n hosts are trusted infrastructure; secrets rotate per
  environment.
- HTTPS terminates at Vercel / Railway / Convex.
