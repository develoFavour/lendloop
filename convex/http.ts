import { httpRouter } from "convex/server";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import type { ActionCtx } from "./_generated/server";
import { httpAction } from "./_generated/server";
import { verifySignature } from "./lib/hmac";

const http = httpRouter();

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json" },
  });
}

/**
 * Verify the HMAC header against the raw body, enforce a 5 minute clock
 * window, and burn the signature so it can't be replayed.
 */
async function authenticate(
  ctx: ActionCtx,
  request: Request,
  rawBody: string,
): Promise<Response | null> {
  const secret = process.env.LENDLOOP_INBOUND_SECRET;
  if (!secret) {
    return json({ error: "Inbound automation secret is not configured." }, 503);
  }
  const result = await verifySignature(
    secret,
    request.headers.get("x-lendloop-signature"),
    rawBody,
  );
  if (!result.ok) return json({ error: result.error }, 401);

  const path = new URL(request.url).pathname;
  const accepted = await ctx.runMutation(internal.httpReplays.consume, {
    key: `${path}:${result.timestamp}:${result.signature}`,
    expiresAt: result.timestamp * 1000 + 10 * 60_000,
  });
  if (!accepted) return json({ error: "Replayed request." }, 409);
  return null;
}

/* ------------------------------------------------------------------ */
/* Routes                                                              */
/* ------------------------------------------------------------------ */

http.route({
  path: "/automation/health",
  method: "GET",
  handler: httpAction(async () => json({ ok: true })),
});

/**
 * Called daily by n8n: returns overdue loans with just the fields the
 * reminder e-mail needs.
 */
http.route({
  path: "/automation/overdue",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const rawBody = await request.text();
    const denied = await authenticate(ctx, request, rawBody);
    if (denied) return denied;
    const result = await ctx.runQuery(internal.requests.listOverdue, {});
    return json(result);
  }),
});

/**
 * Write-back after reminders are sent. Idempotent per reminderKey.
 */
http.route({
  path: "/automation/reminders",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const rawBody = await request.text();
    const denied = await authenticate(ctx, request, rawBody);
    if (denied) return denied;

    let parsed: unknown;
    try {
      parsed = JSON.parse(rawBody);
    } catch {
      return json({ error: "Invalid JSON." }, 400);
    }
    const list = (parsed as { reminders?: unknown })?.reminders;
    if (!Array.isArray(list)) {
      return json({ error: "Expected a reminders array." }, 400);
    }

    const reminders: {
      requestId: Id<"borrowRequests">;
      reminderKey: string;
      providerRef?: string;
    }[] = [];
    for (const item of list) {
      if (!item || typeof item !== "object") continue;
      const row = item as Record<string, unknown>;
      if (typeof row.requestId !== "string") continue;
      if (typeof row.reminderKey !== "string") continue;
      if (row.reminderKey.length > 200) continue;
      reminders.push({
        requestId: row.requestId as Id<"borrowRequests">,
        reminderKey: row.reminderKey,
        providerRef:
          typeof row.providerRef === "string"
            ? row.providerRef.slice(0, 200)
            : undefined,
      });
    }

    if (reminders.length === 0) return json({ accepted: 0, duplicates: 0 });

    try {
      const result = await ctx.runMutation(
        internal.requests.recordReminderResults,
        { reminders },
      );
      return json(result);
    } catch (cause) {
      return json(
        { error: cause instanceof Error ? cause.message : "Invalid payload." },
        400,
      );
    }
  }),
});

/**
 * Error sink for n8n's error workflow so failures are visible in the app.
 */
http.route({
  path: "/automation/failures",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const rawBody = await request.text();
    const denied = await authenticate(ctx, request, rawBody);
    if (denied) return denied;

    let parsed: unknown;
    try {
      parsed = JSON.parse(rawBody);
    } catch {
      return json({ error: "Invalid JSON." }, 400);
    }
    const row = (parsed ?? {}) as Record<string, unknown>;
    const source =
      typeof row.source === "string" ? row.source.slice(0, 120) : "n8n";
    const message =
      typeof row.message === "string" ? row.message.slice(0, 1000) : "Unknown failure";

    const id = await ctx.runMutation(
      internal.requests.recordAutomationFailure,
      {
        source,
        message,
        requestId:
          typeof row.requestId === "string"
            ? (row.requestId as Id<"borrowRequests">)
            : undefined,
        executionId:
          typeof row.executionId === "string"
            ? row.executionId.slice(0, 120)
            : undefined,
      },
    );
    return json({ recorded: id });
  }),
});

export default http;
