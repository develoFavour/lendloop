import { mutation, query } from "./_generated/server";
import { getCurrentUser } from "./authz";

function adminEmails(): string[] {
  return (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
}

/**
 * Idempotent upsert of the signed-in Clerk user into our own users table.
 * Called once on app load while signed in. Roles are assigned here from
 * the server-side ADMIN_EMAILS allowlist -- never from client input.
 */
export const ensure = mutation({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return null;

    const email = identity.email ?? "";
    const name = identity.name ?? identity.nickname ?? "Neighbor";
    const shouldBeAdmin = email
      ? adminEmails().includes(email.toLowerCase())
      : false;

    const existing = await ctx.db
      .query("users")
      .withIndex("by_clerkId", (q) => q.eq("clerkId", identity.subject))
      .unique();

    if (existing) {
      const patch: { email?: string; name?: string; role?: "user" | "admin" } =
        {};
      if (email && existing.email !== email) patch.email = email;
      if (name && existing.name !== name) patch.name = name;
      if (shouldBeAdmin && existing.role !== "admin") patch.role = "admin";
      if (Object.keys(patch).length > 0) await ctx.db.patch(existing._id, patch);
      return existing._id;
    }

    return await ctx.db.insert("users", {
      clerkId: identity.subject,
      email,
      name,
      role: shouldBeAdmin ? "admin" : "user",
      trustedLender: false,
      createdAt: Date.now(),
    });
  },
});

/** The current user as the UI needs it (no clerkId, no internals). */
export const me = query({
  args: {},
  handler: async (ctx) => {
    const user = await getCurrentUser(ctx);
    if (!user) return null;
    return {
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      trustedLender: user.trustedLender,
    };
  },
});
