import { ConvexError } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import type { MutationCtx, QueryCtx } from "./_generated/server";

type AuthCtx = QueryCtx | MutationCtx;

export type ErrorCode =
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "INVALID_ARGUMENT"
  | "CONFLICT";

/** Throw a structured error the client can map to a friendly message. */
export function fail(code: ErrorCode, message: string): never {
  throw new ConvexError({ code, message });
}

export async function getCurrentUser(
  ctx: AuthCtx,
): Promise<Doc<"users"> | null> {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) return null;
  return await ctx.db
    .query("users")
    .withIndex("by_clerkId", (q) => q.eq("clerkId", identity.subject))
    .unique();
}

export async function requireUser(ctx: AuthCtx): Promise<Doc<"users">> {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) fail("UNAUTHENTICATED", "Sign in to continue.");
  const user = await getCurrentUser(ctx);
  if (!user) {
    fail("UNAUTHENTICATED", "Your account isn't ready yet. Refresh and try again.");
  }
  return user;
}

export async function requireAdmin(ctx: AuthCtx): Promise<Doc<"users">> {
  const user = await requireUser(ctx);
  if (user.role !== "admin") fail("FORBIDDEN", "Admin access required.");
  return user;
}

/** Admins may act on anything; users only on resources they own. */
export function requireOwner(
  user: Doc<"users">,
  ownerId: Id<"users">,
  verb = "modify",
): void {
  if (user.role === "admin") return;
  if (user._id !== ownerId) {
    fail("FORBIDDEN", `You can only ${verb} your own resources.`);
  }
}
