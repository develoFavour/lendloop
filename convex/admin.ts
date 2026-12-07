import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { fail, requireAdmin } from "./authz";

/** Admin-only dashboard data. Every function re-checks the role. */
export const overview = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const now = Date.now();

    const requests = await ctx.db
      .query("borrowRequests")
      .order("desc")
      .take(200);
    const loans = await Promise.all(
      requests.map(async (request) => {
        const tool = await ctx.db.get(request.toolId);
        const borrower = await ctx.db.get(request.borrowerId);
        const lender = await ctx.db.get(request.lenderId);
        return {
          _id: request._id,
          toolName: tool?.name ?? "Removed listing",
          borrowerName: borrower?.name ?? "Unknown",
          lenderName: lender?.name ?? "Unknown",
          startDate: request.startDate,
          endDate: request.endDate,
          status: request.status,
          createdAt: request.createdAt,
          isOverdue: request.status === "approved" && request.endDate < now,
        };
      }),
    );

    const tools = await ctx.db.query("tools").collect();
    const users = await ctx.db.query("users").collect();

    return {
      stats: {
        activeListings: tools.filter((tool) => tool.status === "active").length,
        totalUsers: users.length,
        pendingRequests: loans.filter((loan) => loan.status === "pending")
          .length,
        activeLoans: loans.filter((loan) => loan.status === "approved").length,
        overdueLoans: loans.filter((loan) => loan.isOverdue).length,
      },
      loans,
    };
  },
});

export const listUsers = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const users = await ctx.db.query("users").order("desc").take(200);
    return users.map((user) => ({
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      trustedLender: user.trustedLender,
      createdAt: user.createdAt,
    }));
  },
});

/** Every listing, including removed ones, with owner contact info. */
export const listTools = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const tools = await ctx.db.query("tools").order("desc").take(200);
    return await Promise.all(
      tools.map(async (tool) => {
        const owner = await ctx.db.get(tool.ownerId);
        return {
          _id: tool._id,
          name: tool.name,
          category: tool.category,
          condition: tool.condition,
          status: tool.status,
          ownerName: owner?.name ?? "Unknown",
          ownerEmail: owner?.email ?? "",
          createdAt: tool.createdAt,
        };
      }),
    );
  },
});

export const setTrustedLender = mutation({
  args: { userId: v.id("users"), trusted: v.boolean() },
  handler: async (ctx, args) => {
    const admin = await requireAdmin(ctx);
    const user = await ctx.db.get(args.userId);
    if (!user) fail("NOT_FOUND", "User not found.");
    await ctx.db.patch(user._id, { trustedLender: args.trusted });
    await ctx.db.insert("auditEvents", {
      actorId: admin._id,
      action: args.trusted
        ? "user.trusted_lender_granted"
        : "user.trusted_lender_revoked",
      targetType: "users",
      targetId: user._id,
      detail: user.email,
      createdAt: Date.now(),
    });
  },
});

export const listAuditEvents = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const events = await ctx.db
      .query("auditEvents")
      .withIndex("by_createdAt")
      .order("desc")
      .take(100);
    return await Promise.all(
      events.map(async (event) => {
        const actor = await ctx.db.get(event.actorId);
        return {
          _id: event._id,
          action: event.action,
          targetType: event.targetType,
          detail: event.detail,
          actorName: actor?.name ?? "Unknown",
          createdAt: event.createdAt,
        };
      }),
    );
  },
});

export const listAutomationFailures = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    return await ctx.db
      .query("automationFailures")
      .withIndex("by_createdAt")
      .order("desc")
      .take(50);
  },
});

export const resolveAutomationFailure = mutation({
  args: { failureId: v.id("automationFailures") },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const failure = await ctx.db.get(args.failureId);
    if (!failure) fail("NOT_FOUND", "Failure not found.");
    await ctx.db.patch(failure._id, { resolved: true });
  },
});
