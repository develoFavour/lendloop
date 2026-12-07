import { internalMutation } from "./_generated/server";

/**
 * Local demo data. Run with:
 *   npx convex run seed:seedDemo
 * Internal mutation: never callable from the browser.
 */
export const seedDemo = internalMutation({
  args: {},
  handler: async (ctx) => {
    const already = await ctx.db
      .query("users")
      .withIndex("by_clerkId", (q) => q.eq("clerkId", "seed_alex"))
      .unique();
    if (already) return "Already seeded.";

    const now = Date.now();
    const day = 24 * 60 * 60 * 1000;

    const alex = await ctx.db.insert("users", {
      clerkId: "seed_alex",
      email: "alex@example.com",
      name: "Alex Morgan",
      role: "user",
      trustedLender: true,
      createdAt: now,
    });
    const sam = await ctx.db.insert("users", {
      clerkId: "seed_sam",
      email: "sam@example.com",
      name: "Sam Rivera",
      role: "user",
      trustedLender: false,
      createdAt: now,
    });
    const admin = await ctx.db.insert("users", {
      clerkId: "seed_admin",
      email: "admin@example.com",
      name: "Admin Demo",
      role: "admin",
      trustedLender: false,
      createdAt: now,
    });

    const drill = await ctx.db.insert("tools", {
      ownerId: alex,
      name: "Cordless Drill",
      category: "power-tools",
      condition: "good",
      description: "18V drill with two batteries and a bit set.",
      status: "active",
      createdAt: now,
      updatedAt: now,
    });
    await ctx.db.insert("tools", {
      ownerId: alex,
      name: "Pruning Shears",
      category: "garden",
      condition: "fair",
      description: "Sharp bypass shears, great for hedges.",
      status: "active",
      createdAt: now,
      updatedAt: now,
    });
    const mixer = await ctx.db.insert("tools", {
      ownerId: sam,
      name: "Stand Mixer",
      category: "kitchen",
      condition: "new",
      description: "5qt mixer with whisk, paddle and dough hook.",
      status: "active",
      createdAt: now,
      updatedAt: now,
    });
    await ctx.db.insert("tools", {
      ownerId: sam,
      name: "Camping Stove",
      category: "camping",
      condition: "good",
      description: "Two-burner propane stove.",
      status: "active",
      createdAt: now,
      updatedAt: now,
    });
    await ctx.db.insert("tools", {
      ownerId: admin,
      name: "Socket Wrench Set",
      category: "hand-tools",
      condition: "good",
      description: "Metric and imperial sockets, 1/2in drive.",
      status: "active",
      createdAt: now,
      updatedAt: now,
    });

    await ctx.db.insert("borrowRequests", {
      toolId: drill,
      lenderId: alex,
      borrowerId: sam,
      startDate: now + day,
      endDate: now + 4 * day,
      status: "pending",
      reminderCount: 0,
      createdAt: now,
    });
    await ctx.db.insert("borrowRequests", {
      toolId: mixer,
      lenderId: sam,
      borrowerId: alex,
      startDate: now - 2 * day,
      endDate: now + 2 * day,
      status: "approved",
      decidedAt: now - 2 * day,
      reminderCount: 0,
      createdAt: now - 3 * day,
    });

    return "Seeded demo users, tools and requests.";
  },
});

