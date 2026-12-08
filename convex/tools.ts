import { v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { mutation, query } from "./_generated/server";
import { fail, requireUser } from "./authz";
import { TOOL_CATEGORIES, TOOL_CONDITIONS } from "./schema";

type ToolCategory = (typeof TOOL_CATEGORIES)[number];
type ToolCondition = (typeof TOOL_CONDITIONS)[number];

function parseCategory(value: string): ToolCategory {
  if (!TOOL_CATEGORIES.includes(value as ToolCategory)) {
    fail("INVALID_ARGUMENT", `Unknown category "${value}".`);
  }
  return value as ToolCategory;
}

function parseCondition(value: string): ToolCondition {
  if (!TOOL_CONDITIONS.includes(value as ToolCondition)) {
    fail("INVALID_ARGUMENT", `Unknown condition "${value}".`);
  }
  return value as ToolCondition;
}

function cleanText(value: string, field: string, max: number): string {
  const text = value.trim();
  if (!text) fail("INVALID_ARGUMENT", `${field} is required.`);
  if (text.length > max) {
    fail("INVALID_ARGUMENT", `${field} must be at most ${max} characters.`);
  }
  return text;
}

/**
 * Public board: deliberately a narrow projection. Owner identity, ids of
 * other tools, descriptions and loan history never leave the database here.
 */
export const listPublic = query({
  args: {},
  handler: async (ctx) => {
    const tools = await ctx.db
      .query("tools")
      .withIndex("by_status", (q) => q.eq("status", "active"))
      .collect();
    return tools
      .map((tool) => ({ name: tool.name, category: tool.category }))
      .sort((a, b) =>
        a.category === b.category
          ? a.name.localeCompare(b.name)
          : a.category.localeCompare(b.category),
      );
  },
});

/**
 * Signed-in browse view: includes availability, computed from approved
 * loans. Only a first name is exposed for the owner.
 */
export const listForDashboard = query({
  args: {},
  handler: async (ctx) => {
    const me = await requireUser(ctx);
    const now = Date.now();

    const tools = await ctx.db
      .query("tools")
      .withIndex("by_status", (q) => q.eq("status", "active"))
      .collect();

    const approved = await ctx.db
      .query("borrowRequests")
      .withIndex("by_status_endDate", (q) => q.eq("status", "approved"))
      .collect();

    const myRequests = await ctx.db
      .query("borrowRequests")
      .withIndex("by_borrower", (q) => q.eq("borrowerId", me._id))
      .collect();
    const myPendingToolIds = new Set(
      myRequests
        .filter((request) => request.status === "pending")
        .map((request) => request.toolId),
    );

    const loansByTool = new Map<Id<"tools">, Doc<"borrowRequests">[]>();
    for (const loan of approved) {
      const list = loansByTool.get(loan.toolId) ?? [];
      list.push(loan);
      loansByTool.set(loan.toolId, list);
    }

    const owners = new Map<Id<"users">, Doc<"users">>();
    for (const tool of tools) {
      if (!owners.has(tool.ownerId)) {
        const owner = await ctx.db.get(tool.ownerId);
        if (owner) owners.set(tool.ownerId, owner);
      }
    }

    return tools
      .map((tool) => {
        const loans = loansByTool.get(tool._id) ?? [];
        const outNow = loans.some(
          (loan) => loan.startDate <= now && loan.endDate >= now,
        );
        const overdue = loans.some(
          (loan) => loan.startDate <= now && loan.endDate < now,
        );
        const futureEnds = loans
          .filter((loan) => loan.endDate >= now)
          .map((loan) => loan.endDate);
        const owner = owners.get(tool.ownerId);
        return {
          _id: tool._id,
          name: tool.name,
          category: tool.category,
          condition: tool.condition,
          description: tool.description,
          ownerName: owner ? owner.name.split(" ")[0] : "A neighbor",
          ownerTrusted: owner?.trustedLender ?? false,
          isMine: tool.ownerId === me._id,
          requestedByMe: myPendingToolIds.has(tool._id),
          availableNow: !outNow && !overdue,
          unavailableUntil:
            futureEnds.length > 0 ? Math.max(...futureEnds) : undefined,
        };
      })
      .sort((a, b) => Number(b.availableNow) - Number(a.availableNow));
  },
});

/** The caller's own listings, including removed ones. */
export const listMine = query({
  args: {},
  handler: async (ctx) => {
    const me = await requireUser(ctx);
    const tools = await ctx.db
      .query("tools")
      .withIndex("by_owner", (q) => q.eq("ownerId", me._id))
      .collect();
    return tools.sort((a, b) => b.createdAt - a.createdAt);
  },
});

export const create = mutation({
  args: {
    name: v.string(),
    category: v.string(),
    condition: v.string(),
    description: v.string(),
  },
  handler: async (ctx, args) => {
    const me = await requireUser(ctx);
    const now = Date.now();
    return await ctx.db.insert("tools", {
      ownerId: me._id,
      name: cleanText(args.name, "Name", 80),
      category: parseCategory(args.category),
      condition: parseCondition(args.condition),
      description: cleanText(args.description, "Description", 500),
      status: "active",
      createdAt: now,
      updatedAt: now,
    });
  },
});

export const update = mutation({
  args: {
    toolId: v.id("tools"),
    name: v.string(),
    category: v.string(),
    condition: v.string(),
    description: v.string(),
  },
  handler: async (ctx, args) => {
    const me = await requireUser(ctx);
    const tool = await ctx.db.get(args.toolId);
    if (!tool) fail("NOT_FOUND", "Listing not found.");
    // Only the owner may edit a listing -- admins included.
    if (tool.ownerId !== me._id) {
      fail("FORBIDDEN", "You can only edit your own listings.");
    }
    await ctx.db.patch(tool._id, {
      name: cleanText(args.name, "Name", 80),
      category: parseCategory(args.category),
      condition: parseCondition(args.condition),
      description: cleanText(args.description, "Description", 500),
      updatedAt: Date.now(),
    });
  },
});

/**
 * Delete a listing. Owners remove their own; admins may remove any,
 * which is recorded in the audit log.
 */
export const remove = mutation({
  args: { toolId: v.id("tools") },
  handler: async (ctx, args) => {
    const me = await requireUser(ctx);
    const tool = await ctx.db.get(args.toolId);
    if (!tool) fail("NOT_FOUND", "Listing not found.");
    if (me.role !== "admin" && tool.ownerId !== me._id) {
      fail("FORBIDDEN", "You can only remove your own listings.");
    }
    if (tool.status === "removed") return;
    await ctx.db.patch(tool._id, { status: "removed", updatedAt: Date.now() });
    if (tool.ownerId !== me._id) {
      await ctx.db.insert("auditEvents", {
        actorId: me._id,
        action: "listing.removed_by_admin",
        targetType: "tools",
        targetId: tool._id,
        detail: tool.name,
        createdAt: Date.now(),
      });
    }
  },
});
