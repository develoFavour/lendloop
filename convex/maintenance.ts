import { internalMutation } from "./_generated/server";

/** Housekeeping: drop replay-protection keys once they can't be reused. */
export const purgeExpiredReplays = internalMutation({
  args: {},
  handler: async (ctx) => {
    const now = Date.now();
    const expired = await ctx.db
      .query("httpReplays")
      .withIndex("by_expiresAt", (q) => q.lt("expiresAt", now))
      .take(500);
    for (const row of expired) await ctx.db.delete(row._id);
    return expired.length;
  },
});
