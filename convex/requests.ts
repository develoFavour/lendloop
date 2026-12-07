import { v } from "convex/values";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import {
  internalMutation,
  internalQuery,
  mutation,
  query,
} from "./_generated/server";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { fail, requireUser } from "./authz";
import {
  DAY_MS,
  MAX_DELIVERY_ATTEMPTS,
  MAX_LOAN_DAYS,
  RETRY_DELAYS_MS,
} from "./lib/constants";
import { NOTIFICATION_TYPES } from "./schema";

type NotificationType = (typeof NOTIFICATION_TYPES)[number];
type ReadCtx = QueryCtx | MutationCtx;

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

function validateWindow(startDate: number, endDate: number): void {
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  if (!Number.isFinite(startDate) || !Number.isFinite(endDate)) {
    fail("INVALID_ARGUMENT", "Please choose valid dates.");
  }
  if (startDate < today.getTime()) {
    fail("INVALID_ARGUMENT", "The start date can't be in the past.");
  }
  if (endDate < startDate) {
    fail("INVALID_ARGUMENT", "The end date must be after the start date.");
  }
  if (endDate - startDate > MAX_LOAN_DAYS * DAY_MS) {
    fail("INVALID_ARGUMENT", `Loans can be at most ${MAX_LOAN_DAYS} days.`);
  }
}

async function assertNoOverlap(
  ctx: ReadCtx,
  toolId: Id<"tools">,
  startDate: number,
  endDate: number,
  ignoreRequestId?: Id<"borrowRequests">,
): Promise<void> {
  const loans = await ctx.db
    .query("borrowRequests")
    .withIndex("by_tool", (q) => q.eq("toolId", toolId))
    .collect();
  const conflict = loans.find(
    (loan) =>
      loan._id !== ignoreRequestId &&
      loan.status === "approved" &&
      loan.startDate <= endDate &&
      loan.endDate >= startDate,
  );
  if (conflict) {
    fail(
      "CONFLICT",
      "Those dates overlap an approved loan. Pick another window.",
    );
  }
}

/**
 * Write a notification to the outbox in the same transaction as the state
 * change, then hand delivery to a scheduled action. Deduplicated by key.
 */
async function enqueueNotification(
  ctx: MutationCtx,
  args: {
    requestId: Id<"borrowRequests">;
    recipientId: Id<"users">;
    type: NotificationType;
    idempotencyKey: string;
  },
): Promise<Id<"notifications">> {
  const existing = await ctx.db
    .query("notifications")
    .withIndex("by_idempotencyKey", (q) =>
      q.eq("idempotencyKey", args.idempotencyKey),
    )
    .unique();
  if (existing) return existing._id;

  const notificationId = await ctx.db.insert("notifications", {
    requestId: args.requestId,
    recipientId: args.recipientId,
    type: args.type,
    idempotencyKey: args.idempotencyKey,
    status: "pending",
    attempts: 0,
    createdAt: Date.now(),
  });
  await ctx.scheduler.runAfter(0, internal.automation.deliverNotification, {
    notificationId,
  });
  return notificationId;
}

/* ------------------------------------------------------------------ */
/* Borrowing                                                            */
/* ------------------------------------------------------------------ */

export const create = mutation({
  args: {
    toolId: v.id("tools"),
    startDate: v.number(),
    endDate: v.number(),
  },
  handler: async (ctx, args) => {
    const me = await requireUser(ctx);
    validateWindow(args.startDate, args.endDate);

    const tool = await ctx.db.get(args.toolId);
    if (!tool || tool.status !== "active") {
      fail("NOT_FOUND", "This listing is no longer available.");
    }
    if (tool.ownerId === me._id) {
      fail("INVALID_ARGUMENT", "You can't borrow your own tool.");
    }
    await assertNoOverlap(ctx, tool._id, args.startDate, args.endDate);

    const duplicate = await ctx.db
      .query("borrowRequests")
      .withIndex("by_tool", (q) => q.eq("toolId", tool._id))
      .collect();
    const pendingDuplicate = duplicate.find(
      (loan) =>
        loan.borrowerId === me._id &&
        loan.status === "pending" &&
        loan.startDate <= args.endDate &&
        loan.endDate >= args.startDate,
    );
    if (pendingDuplicate) {
      fail("CONFLICT", "You already have a pending request for those dates.");
    }

    const requestId = await ctx.db.insert("borrowRequests", {
      toolId: tool._id,
      lenderId: tool.ownerId,
      borrowerId: me._id,
      startDate: args.startDate,
      endDate: args.endDate,
      status: "pending",
      reminderCount: 0,
      createdAt: Date.now(),
    });

    await enqueueNotification(ctx, {
      requestId,
      recipientId: tool.ownerId,
      type: "request_created",
      idempotencyKey: `request:${requestId}:created:lender`,
    });

    return requestId;
  },
});

export const decide = mutation({
  args: {
    requestId: v.id("borrowRequests"),
    decision: v.union(v.literal("approved"), v.literal("declined")),
  },
  handler: async (ctx, args) => {
    const me = await requireUser(ctx);
    const request = await ctx.db.get(args.requestId);
    if (!request) fail("NOT_FOUND", "Request not found.");
    if (request.lenderId !== me._id && me.role !== "admin") {
      fail("FORBIDDEN", "Only the lender can answer this request.");
    }
    if (request.status !== "pending") {
      fail("CONFLICT", "This request has already been answered.");
    }
    if (args.decision === "approved") {
      await assertNoOverlap(
        ctx,
        request.toolId,
        request.startDate,
        request.endDate,
        request._id,
      );
    }
    await ctx.db.patch(request._id, {
      status: args.decision,
      decidedAt: Date.now(),
    });
    await enqueueNotification(ctx, {
      requestId: request._id,
      recipientId: request.borrowerId,
      type:
        args.decision === "approved"
          ? "request_approved"
          : "request_declined",
      idempotencyKey: `request:${request._id}:${args.decision}:borrower`,
    });
  },
});

export const cancel = mutation({
  args: { requestId: v.id("borrowRequests") },
  handler: async (ctx, args) => {
    const me = await requireUser(ctx);
    const request = await ctx.db.get(args.requestId);
    if (!request) fail("NOT_FOUND", "Request not found.");
    if (request.borrowerId !== me._id && me.role !== "admin") {
      fail("FORBIDDEN", "Only the borrower can cancel this request.");
    }
    if (request.status !== "pending") {
      fail("CONFLICT", "Only pending requests can be cancelled.");
    }
    await ctx.db.patch(request._id, { status: "cancelled", decidedAt: Date.now() });
    await enqueueNotification(ctx, {
      requestId: request._id,
      recipientId: request.lenderId,
      type: "request_cancelled",
      idempotencyKey: `request:${request._id}:cancelled:lender`,
    });
  },
});

export const markReturned = mutation({
  args: { requestId: v.id("borrowRequests") },
  handler: async (ctx, args) => {
    const me = await requireUser(ctx);
    const request = await ctx.db.get(args.requestId);
    if (!request) fail("NOT_FOUND", "Request not found.");
    const isParticipant =
      request.lenderId === me._id || request.borrowerId === me._id;
    if (!isParticipant && me.role !== "admin") {
      fail("FORBIDDEN", "Only the lender or borrower can close this loan.");
    }
    if (request.status !== "approved") {
      fail("CONFLICT", "Only an approved loan can be marked returned.");
    }
    await ctx.db.patch(request._id, {
      status: "returned",
      returnedAt: Date.now(),
    });
    await enqueueNotification(ctx, {
      requestId: request._id,
      recipientId: request.borrowerId,
      type: "request_returned",
      idempotencyKey: `request:${request._id}:returned:borrower`,
    });
  },
});

/* ------------------------------------------------------------------ */
/* Views                                                                */
/* ------------------------------------------------------------------ */

export const listMine = query({
  args: {},
  handler: async (ctx) => {
    const me = await requireUser(ctx);
    const requests = await ctx.db
      .query("borrowRequests")
      .withIndex("by_borrower", (q) => q.eq("borrowerId", me._id))
      .collect();
    const rows = await Promise.all(
      requests.map(async (request) => {
        const tool = await ctx.db.get(request.toolId);
        const lender = await ctx.db.get(request.lenderId);
        return {
          _id: request._id,
          toolName: tool?.name ?? "Removed listing",
          toolStatus: tool?.status ?? "removed",
          lenderName: lender?.name ?? "Unknown",
          startDate: request.startDate,
          endDate: request.endDate,
          status: request.status,
          createdAt: request.createdAt,
          lastReminderAt: request.lastReminderAt,
        };
      }),
    );
    return rows.sort((a, b) => b.createdAt - a.createdAt);
  },
});

export const listIncoming = query({
  args: {},
  handler: async (ctx) => {
    const me = await requireUser(ctx);
    const requests = await ctx.db
      .query("borrowRequests")
      .withIndex("by_lender", (q) => q.eq("lenderId", me._id))
      .collect();
    const rows = await Promise.all(
      requests.map(async (request) => {
        const tool = await ctx.db.get(request.toolId);
        const borrower = await ctx.db.get(request.borrowerId);
        return {
          _id: request._id,
          toolName: tool?.name ?? "Removed listing",
          borrowerName: borrower?.name ?? "Unknown",
          borrowerTrusted: borrower?.trustedLender ?? false,
          startDate: request.startDate,
          endDate: request.endDate,
          status: request.status,
          createdAt: request.createdAt,
        };
      }),
    );
    return rows.sort((a, b) => b.createdAt - a.createdAt);
  },
});

/** Automation activity for one loan, shown in the UI (bonus feature). */
export const activity = query({
  args: { requestId: v.id("borrowRequests") },
  handler: async (ctx, args) => {
    const me = await requireUser(ctx);
    const request = await ctx.db.get(args.requestId);
    if (!request) fail("NOT_FOUND", "Request not found.");
    const isParticipant =
      request.lenderId === me._id || request.borrowerId === me._id;
    if (!isParticipant && me.role !== "admin") {
      fail("FORBIDDEN", "You can't view this loan.");
    }
    const notifications = await ctx.db
      .query("notifications")
      .withIndex("by_request", (q) => q.eq("requestId", request._id))
      .take(20);
    return notifications
      .sort((a, b) => b.createdAt - a.createdAt)
      .map((notification) => ({
        _id: notification._id,
        type: notification.type,
        status: notification.status,
        sentAt: notification.sentAt,
        createdAt: notification.createdAt,
      }));
  },
});

/* ------------------------------------------------------------------ */
/* Automation-facing internals                                          */
/* ------------------------------------------------------------------ */

/** Overdue approved loans, minimized for the n8n reminder workflow. */
export const listOverdue = internalQuery({
  args: {},
  handler: async (ctx) => {
    const now = Date.now();
    const rows = await ctx.db
      .query("borrowRequests")
      .withIndex("by_status_endDate", (q) =>
        q.eq("status", "approved").lt("endDate", now),
      )
      .take(100);

    const day = new Date(now).toISOString().slice(0, 10);
    const items = [];
    for (const request of rows) {
      const tool = await ctx.db.get(request.toolId);
      const borrower = await ctx.db.get(request.borrowerId);
      if (!tool || !borrower) continue;
      items.push({
        requestId: request._id,
        toolName: tool.name,
        borrowerName: borrower.name,
        borrowerEmail: borrower.email,
        startDate: request.startDate,
        endDate: request.endDate,
        daysOverdue: Math.max(0, Math.floor((now - request.endDate) / DAY_MS)),
        reminderKey: `reminder:${request._id}:${day}`,
      });
    }
    return { generatedAt: now, items };
  },
});

/**
 * Idempotent write-back from the reminder workflow. The unique reminderKey
 * means retries never double-count or duplicate a reminder record.
 */
export const recordReminderResults = internalMutation({
  args: {
    reminders: v.array(
      v.object({
        requestId: v.id("borrowRequests"),
        reminderKey: v.string(),
        providerRef: v.optional(v.string()),
      }),
    ),
  },
  handler: async (ctx, args) => {
    let accepted = 0;
    let duplicates = 0;
    const now = Date.now();
    for (const reminder of args.reminders) {
      const request = await ctx.db.get(reminder.requestId);
      if (!request) continue;
      const existing = await ctx.db
        .query("notifications")
        .withIndex("by_idempotencyKey", (q) =>
          q.eq("idempotencyKey", reminder.reminderKey),
        )
        .unique();
      if (existing) {
        duplicates += 1;
        continue;
      }
      await ctx.db.insert("notifications", {
        requestId: request._id,
        recipientId: request.borrowerId,
        type: "overdue_reminder",
        idempotencyKey: reminder.reminderKey,
        status: "sent",
        attempts: 1,
        providerRef: reminder.providerRef,
        sentAt: now,
        createdAt: now,
      });
      await ctx.db.patch(request._id, {
        reminderCount: request.reminderCount + 1,
        lastReminderAt: now,
      });
      accepted += 1;
    }
    return { accepted, duplicates };
  },
});

export const recordAutomationFailure = internalMutation({
  args: {
    source: v.string(),
    message: v.string(),
    requestId: v.optional(v.id("borrowRequests")),
    executionId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    return await ctx.db.insert("automationFailures", {
      source: args.source.slice(0, 120),
      message: args.message.slice(0, 1000),
      requestId: args.requestId,
      executionId: args.executionId,
      resolved: false,
      createdAt: Date.now(),
    });
  },
});

/** Everything the delivery action needs, joined server-side. */
export const getNotificationContext = internalQuery({
  args: { notificationId: v.id("notifications") },
  handler: async (ctx, args) => {
    const notification = await ctx.db.get(args.notificationId);
    if (!notification) return null;
    const request = await ctx.db.get(notification.requestId);
    if (!request) return null;
    const tool = await ctx.db.get(request.toolId);
    const recipient = await ctx.db.get(notification.recipientId);
    return {
      notification: {
        _id: notification._id,
        type: notification.type,
        status: notification.status,
        idempotencyKey: notification.idempotencyKey,
      },
      request: {
        _id: request._id,
        status: request.status,
        startDate: request.startDate,
        endDate: request.endDate,
      },
      toolName: tool?.name ?? "a tool",
      recipient: {
        email: recipient?.email ?? "",
        name: recipient?.name ?? "Neighbor",
      },
    };
  },
});

/* ------------------------------------------------------------------ */
/* Outbox delivery retry bookkeeping (called by automation actions)     */
/* ------------------------------------------------------------------ */

export const markNotificationSent = internalMutation({
  args: { notificationId: v.id("notifications") },
  handler: async (ctx, args) => {
    const notification = await ctx.db.get(args.notificationId);
    if (!notification || notification.status === "sent") return;
    await ctx.db.patch(notification._id, {
      status: "sent",
      sentAt: Date.now(),
      attempts: notification.attempts + 1,
    });
  },
});

export const markNotificationFailed = internalMutation({
  args: { notificationId: v.id("notifications"), error: v.string() },
  handler: async (ctx, args) => {
    const notification = await ctx.db.get(args.notificationId);
    if (!notification || notification.status === "sent") return;
    const attempts = notification.attempts + 1;
    const exhausted = attempts >= MAX_DELIVERY_ATTEMPTS;
    await ctx.db.patch(notification._id, {
      attempts,
      lastError: args.error.slice(0, 500),
      status: exhausted ? "failed" : "pending",
    });
    if (!exhausted) {
      const delay = RETRY_DELAYS_MS[attempts - 1] ?? 600_000;
      await ctx.scheduler.runAfter(
        delay,
        internal.automation.deliverNotification,
        { notificationId: notification._id },
      );
    }
  },
});
