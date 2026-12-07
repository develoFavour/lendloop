import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

/** Shared vocabularies. Keep in sync with the UI pickers. */
export const TOOL_CATEGORIES = [
  "power-tools",
  "hand-tools",
  "garden",
  "kitchen",
  "camping",
  "other",
] as const;

export const TOOL_CONDITIONS = ["new", "good", "fair", "well-loved"] as const;

export const REQUEST_STATUSES = [
  "pending",
  "approved",
  "declined",
  "returned",
  "cancelled",
] as const;

export const NOTIFICATION_TYPES = [
  "request_created",
  "request_approved",
  "request_declined",
  "request_returned",
  "request_cancelled",
  "overdue_reminder",
] as const;

const toolCategory = v.union(
  ...TOOL_CATEGORIES.map((category) => v.literal(category)),
);
const toolCondition = v.union(
  ...TOOL_CONDITIONS.map((condition) => v.literal(condition)),
);
const requestStatus = v.union(
  ...REQUEST_STATUSES.map((status) => v.literal(status)),
);
const notificationType = v.union(
  ...NOTIFICATION_TYPES.map((type) => v.literal(type)),
);

export default defineSchema({
  users: defineTable({
    clerkId: v.string(),
    email: v.string(),
    name: v.string(),
    role: v.union(v.literal("user"), v.literal("admin")),
    trustedLender: v.boolean(),
    createdAt: v.number(),
  })
    .index("by_clerkId", ["clerkId"])
    .index("by_email", ["email"]),

  tools: defineTable({
    ownerId: v.id("users"),
    name: v.string(),
    category: toolCategory,
    condition: toolCondition,
    description: v.string(),
    status: v.union(v.literal("active"), v.literal("removed")),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_owner", ["ownerId"])
    .index("by_status", ["status"]),

  borrowRequests: defineTable({
    toolId: v.id("tools"),
    lenderId: v.id("users"),
    borrowerId: v.id("users"),
    startDate: v.number(),
    endDate: v.number(),
    status: requestStatus,
    decidedAt: v.optional(v.number()),
    returnedAt: v.optional(v.number()),
    lastReminderAt: v.optional(v.number()),
    reminderCount: v.number(),
    createdAt: v.number(),
  })
    .index("by_tool", ["toolId"])
    .index("by_borrower", ["borrowerId"])
    .index("by_lender", ["lenderId"])
    .index("by_status_endDate", ["status", "endDate"]),

  /**
   * Outbox for automation e-mails. Rows are written inside the same
   * transaction as the state change, then delivered/retried by an action.
   */
  notifications: defineTable({
    requestId: v.id("borrowRequests"),
    recipientId: v.id("users"),
    type: notificationType,
    idempotencyKey: v.string(),
    status: v.union(
      v.literal("pending"),
      v.literal("sent"),
      v.literal("failed"),
    ),
    attempts: v.number(),
    lastError: v.optional(v.string()),
    sentAt: v.optional(v.number()),
    providerRef: v.optional(v.string()),
    createdAt: v.number(),
  })
    .index("by_request", ["requestId"])
    .index("by_idempotencyKey", ["idempotencyKey"])
    .index("by_status", ["status"]),

  automationFailures: defineTable({
    source: v.string(),
    message: v.string(),
    requestId: v.optional(v.id("borrowRequests")),
    executionId: v.optional(v.string()),
    resolved: v.boolean(),
    createdAt: v.number(),
  }).index("by_createdAt", ["createdAt"]),

  auditEvents: defineTable({
    actorId: v.id("users"),
    action: v.string(),
    targetType: v.string(),
    targetId: v.string(),
    detail: v.optional(v.string()),
    createdAt: v.number(),
  }).index("by_createdAt", ["createdAt"]),

  /**
   * Replay protection for signed HTTP calls: one row per accepted
   * signature, purged by a daily cron.
   */
  httpReplays: defineTable({
    key: v.string(),
    expiresAt: v.number(),
  })
    .index("by_key", ["key"])
    .index("by_expiresAt", ["expiresAt"]),
});
