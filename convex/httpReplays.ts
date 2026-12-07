import { v } from "convex/values";
import { internalMutation } from "./_generated/server";

/**
 * Atomically accept a signed request once. Mutations in Convex are
 * serializable, so two concurrent replays of the same signature cannot
 * both see "not present".
 */
export const consume = internalMutation({
  args: { key: v.string(), expiresAt: v.number() },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("httpReplays")
      .withIndex("by_key", (q) => q.eq("key", args.key))
      .first();
    if (existing) return false;
    await ctx.db.insert("httpReplays", {
      key: args.key,
      expiresAt: args.expiresAt,
    });
    return true;
  },
});
