import { v } from "convex/values";
import { internal } from "./_generated/api";
import { internalAction } from "./_generated/server";
import { hmacSha256Hex } from "./lib/hmac";

/**
 * Delivers one outbox notification to the n8n request-notification
 * webhook. Retries are scheduled by markNotificationFailed (backoff:
 * 30s, 2m, 10m) so a slow or down n8n never blocks a user's mutation.
 */
export const deliverNotification = internalAction({
  args: { notificationId: v.id("notifications") },
  handler: async (ctx, args) => {
    const context = await ctx.runQuery(
      internal.requests.getNotificationContext,
      args,
    );
    if (!context) return;
    if (context.notification.status === "sent") return;

    if (!context.recipient.email) {
      await ctx.runMutation(internal.requests.markNotificationFailed, {
        notificationId: args.notificationId,
        error: "Recipient has no email address.",
      });
      return;
    }

    const url = process.env.N8N_WEBHOOK_URL;
    const secret = process.env.LENDLOOP_OUTBOUND_SECRET;
    if (!url || !secret) {
      await ctx.runMutation(internal.requests.markNotificationFailed, {
        notificationId: args.notificationId,
        error: "N8N_WEBHOOK_URL or LENDLOOP_OUTBOUND_SECRET is not configured.",
      });
      return;
    }

    // Data minimization: only what the notification e-mail needs.
    const payload = {
      type: context.notification.type,
      requestId: context.request._id,
      toolName: context.toolName,
      startDate: context.request.startDate,
      endDate: context.request.endDate,
      status: context.request.status,
      recipient: {
        email: context.recipient.email,
        name: context.recipient.name,
      },
      idempotencyKey: context.notification.idempotencyKey,
    };
    const body = JSON.stringify(payload);
    const timestamp = Math.floor(Date.now() / 1000);
    const signature = await hmacSha256Hex(secret, `${timestamp}.${body}`);

    let error: string | null = null;
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-lendloop-signature": `t=${timestamp},v1=${signature}`,
        },
        body,
      });
      if (!response.ok) error = `n8n responded with ${response.status}.`;
    } catch (cause) {
      error =
        cause instanceof Error ? cause.message : "Network error calling n8n.";
    }

    if (error) {
      await ctx.runMutation(internal.requests.markNotificationFailed, {
        notificationId: args.notificationId,
        error,
      });
    } else {
      await ctx.runMutation(internal.requests.markNotificationSent, {
        notificationId: args.notificationId,
      });
    }
  },
});
