# Deployment

Three services, three hosts:

| Service | Host | Role |
| --- | --- | --- |
| Next.js app | Vercel | UI, Clerk session |
| Convex | Convex Cloud | Data, auth, HTTP actions, outbox |
| n8n | Railway | E-mail + scheduled reminders |

```mermaid
flowchart LR
  U[Browser] --> V[Vercel · Next.js]
  V --> C[Convex Cloud]
  C -->|signed POST| N[Railway · n8n]
  N -->|Brevo SMTP| E[E-mail]
  N -->|signed GET/POST| C
```

## 1. Convex environment

Set these in **Convex → Settings → Environment Variables** (production deployment):

| Variable | Value |
| --- | --- |
| `CLERK_JWT_ISSUER_DOMAIN` | Clerk JWT template `convex` → Issuer URL |
| `ADMIN_EMAILS` | Comma-separated admin e-mails |
| `N8N_WEBHOOK_URL` | `https://<railway-domain>/webhook/lendloop/request` |
| `LENDLOOP_OUTBOUND_SECRET` | 32+ random bytes (Convex signs, n8n verifies) |
| `LENDLOOP_INBOUND_SECRET` | 32+ random bytes (n8n signs, Convex verifies) |

`CLERK_JWT_ISSUER_DOMAIN` is required for any authenticated call. Without it,
`ctx.auth.getUserIdentity()` is `null`.

## 2. Vercel (Next.js)

1. **vercel.com/new** → import the GitHub repository.
2. Framework preset: **Next.js**.
3. Build command:
   ```
   npx convex deploy --cmd "npm run build"
   ```
   This deploys Convex functions with the production deploy key, then builds
   Next.js. (Or remove it and deploy Convex separately with `npx convex deploy`.)
4. Environment variables (Production + Preview):

   | Variable | Where it comes from |
   | --- | --- |
   | `NEXT_PUBLIC_CONVEX_URL` | Convex deployment URL (`*.convex.cloud`) |
   | `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Clerk dashboard |
   | `CLERK_SECRET_KEY` | Clerk dashboard |
   | `CONVEX_DEPLOY_KEY` | Convex → Settings → Deploy keys → Production |

   `CONVEX_DEPLOY_KEY` is a build secret: mark it **Sensitive**, and never
   expose it with `NEXT_PUBLIC_`.

5. Deploy and copy the production URL.

## 3. Railway (n8n)

1. New project → **Deploy from GitHub repo** → same repository.
2. Service settings → **Build → Dockerfile path**: `n8n/Dockerfile`.
3. Add **Postgres** (`+ New → Database → PostgreSQL`).
4. Add a **volume** mounted at `/home/node/.n8n` (keeps credentials and the
   encryption key across deploys).
5. Variables:

   ```
   DB_TYPE=postgresdb
   DB_POSTGRESDB_HOST=${{Postgres.PGHOST}}
   DB_POSTGRESDB_PORT=${{Postgres.PGPORT}}
   DB_POSTGRESDB_DATABASE=${{Postgres.PGDATABASE}}
   DB_POSTGRESDB_USER=${{Postgres.PGUSER}}
   DB_POSTGRESDB_PASSWORD=${{Postgres.PGPASSWORD}}

   N8N_HOST=${{RAILWAY_PUBLIC_DOMAIN}}
   N8N_PROTOCOL=https
   N8N_PORT=5678
   N8N_WEBHOOK_URL=https://${{RAILWAY_PUBLIC_DOMAIN}}/
   GENERIC_TIMEZONE=Africa/Lagos
   N8N_ENCRYPTION_KEY=<32+ random bytes, keep forever>

   # Code nodes read env + use crypto:
   N8N_BLOCK_ENV_ACCESS_IN_NODE=false
   NODE_FUNCTION_ALLOW_BUILTIN=crypto

   LENDLOOP_CONVEX_URL=https://<deployment>.convex.site
   LENDLOOP_INBOUND_SECRET=<same as Convex>
   LENDLOOP_OUTBOUND_SECRET=<same as Convex>
   LENDLOOP_FROM_EMAIL=opiafavour10@gmail.com
   LENDLOOP_APP_URL=https://<vercel-url>
   ADMIN_EMAIL=opiafavour10@gmail.com
   ```

6. Settings → Networking → **Generate domain**. Copy it into
   `N8N_WEBHOOK_URL` on Convex.
7. Open the n8n editor, create the SMTP credential (Brevo), import the three
   workflows, attach the credential, set the **Error workflow** on workflows 1
   and 2, then activate 1 and 2.

## 4. Brevo

1. Create an account at brevo.com.
2. **Senders & IP → Senders** → verify `opiafavour10@gmail.com`.
3. **SMTP & API → SMTP** → copy the SMTP login and key.
4. n8n SMTP credential: host `smtp-relay.brevo.com`, port `587`, TLS on, the
   login/key above.

Free tier: 300 e-mails/day.

## 5. Smoke test

- [ ] Public board loads without signing in; only name + category shown.
- [ ] Sign up with an admin e-mail → Admin link appears.
- [ ] List a tool → appears in Browse and on the public board.
- [ ] Second account requests it → lender receives an e-mail (n8n).
- [ ] Approve → borrower receives an e-mail.
- [ ] Set a loan's end date in the past → run `LendLoop · Overdue reminders` →
      reminder e-mail + activity line in the app.
- [ ] Break the n8n secret → the error workflow records a failure in Admin →
      Automation.
