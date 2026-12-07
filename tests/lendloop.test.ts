import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import { api, internal } from "../convex/_generated/api";
import schema from "../convex/schema";

const modules = import.meta.glob("../convex/**/*.ts");

const DAY = 24 * 60 * 60 * 1000;

async function setup() {
  const t = convexTest(schema, modules);
  const alice = t.withIdentity({
    subject: "user_alice",
    email: "alice@example.com",
    name: "Alice Anderson",
  });
  const bob = t.withIdentity({
    subject: "user_bob",
    email: "bob@example.com",
    name: "Bob Brown",
  });
  const carol = t.withIdentity({
    subject: "user_carol",
    email: "carol@example.com",
    name: "Carol Clark",
  });
  await alice.mutation(api.users.ensure, {});
  await bob.mutation(api.users.ensure, {});
  await carol.mutation(api.users.ensure, {});
  return { t, alice, bob, carol };
}

function listing(name = "Cordless Drill") {
  return {
    name,
    category: "power-tools",
    condition: "good",
    description: "18V drill with two batteries.",
  };
}

describe("public board", () => {
  it("never exposes owner details or internal ids", async () => {
    const { t, alice } = await setup();
    await alice.mutation(api.tools.create, listing());

    const publicTools = await t.query(api.tools.listPublic, {});
    expect(publicTools).toHaveLength(1);
    expect(Object.keys(publicTools[0]).sort()).toEqual(["category", "name"]);
  });

  it("rejects unauthenticated mutations", async () => {
    const { t } = await setup();
    await expect(
      t.mutation(api.tools.create, listing()),
    ).rejects.toMatchObject({ data: { code: "UNAUTHENTICATED" } });
  });
});

describe("borrow request rules", () => {
  it("blocks overlapping approved loans", async () => {
    const { alice, bob, carol } = await setup();
    const toolId = await alice.mutation(api.tools.create, listing());
    const start = Date.now() + DAY;
    const end = start + 2 * DAY;

    const requestId = await bob.mutation(api.requests.create, {
      toolId,
      startDate: start,
      endDate: end,
    });
    await alice.mutation(api.requests.decide, {
      requestId,
      decision: "approved",
    });

    await expect(
      carol.mutation(api.requests.create, {
        toolId,
        startDate: start + DAY,
        endDate: end + DAY,
      }),
    ).rejects.toMatchObject({ data: { code: "CONFLICT" } });
  });

  it("only the lender (or admin) can answer a request", async () => {
    const { alice, bob, carol } = await setup();
    const toolId = await alice.mutation(api.tools.create, listing());
    const requestId = await bob.mutation(api.requests.create, {
      toolId,
      startDate: Date.now() + DAY,
      endDate: Date.now() + 3 * DAY,
    });

    await expect(
      carol.mutation(api.requests.decide, {
        requestId,
        decision: "approved",
      }),
    ).rejects.toMatchObject({ data: { code: "FORBIDDEN" } });

    // The borrower can't approve their own request either.
    await expect(
      bob.mutation(api.requests.decide, {
        requestId,
        decision: "approved",
      }),
    ).rejects.toMatchObject({ data: { code: "FORBIDDEN" } });

    await alice.mutation(api.requests.decide, {
      requestId,
      decision: "approved",
    });
  });
});

describe("listing ownership and admin powers", () => {
  it("lets only the owner edit, but admins remove and get audited", async () => {
    const { t, alice, bob } = await setup();
    const toolId = await alice.mutation(api.tools.create, listing());

    await expect(
      bob.mutation(api.tools.update, { toolId, ...listing("Hijacked") }),
    ).rejects.toMatchObject({ data: { code: "FORBIDDEN" } });

    const adminId = await t.run(async (ctx) =>
      ctx.db.insert("users", {
        clerkId: "user_admin",
        email: "admin@example.com",
        name: "Admin Person",
        role: "admin",
        trustedLender: false,
        createdAt: Date.now(),
      }),
    );
    expect(adminId).toBeTruthy();
    const admin = t.withIdentity({
      subject: "user_admin",
      email: "admin@example.com",
      name: "Admin Person",
    });

    // Admins moderate, they do not edit other people's content.
    await expect(
      admin.mutation(api.tools.update, { toolId, ...listing("Admin edit") }),
    ).rejects.toMatchObject({ data: { code: "FORBIDDEN" } });

    await admin.mutation(api.tools.remove, { toolId });
    const audit = await t.run(async (ctx) =>
      ctx.db.query("auditEvents").collect(),
    );
    expect(audit).toHaveLength(1);
    expect(audit[0].action).toBe("listing.removed_by_admin");
  });

  it("keeps admin queries admin-only", async () => {
    const { bob } = await setup();
    await expect(
      bob.query(api.admin.overview, {}),
    ).rejects.toMatchObject({ data: { code: "FORBIDDEN" } });
  });
});

describe("automation write-back", () => {
  it("is idempotent per reminder key", async () => {
    const { t, alice, bob } = await setup();
    const toolId = await alice.mutation(api.tools.create, listing());
    const requestId = await bob.mutation(api.requests.create, {
      toolId,
      startDate: Date.now() + DAY,
      endDate: Date.now() + 3 * DAY,
    });
    await alice.mutation(api.requests.decide, {
      requestId,
      decision: "approved",
    });

    const args = {
      reminders: [{ requestId, reminderKey: "reminder:test:2026-01-01" }],
    };
    const first = await t.mutation(
      internal.requests.recordReminderResults,
      args,
    );
    expect(first).toEqual({ accepted: 1, duplicates: 0 });

    const second = await t.mutation(
      internal.requests.recordReminderResults,
      args,
    );
    expect(second).toEqual({ accepted: 0, duplicates: 1 });

    const reminders = await t.run(async (ctx) =>
      ctx.db
        .query("notifications")
        .filter((q) => q.eq(q.field("type"), "overdue_reminder"))
        .collect(),
    );
    expect(reminders).toHaveLength(1);

    const request = await t.run(async (ctx) => ctx.db.get(requestId));
    expect(request?.reminderCount).toBe(1);
  });

  it("lists overdue approved loans with a stable reminder key", async () => {
    const { t, alice, bob } = await setup();
    const toolId = await alice.mutation(api.tools.create, listing());
    const requestId = await bob.mutation(api.requests.create, {
      toolId,
      startDate: Date.now() + DAY,
      endDate: Date.now() + 3 * DAY,
    });
    await alice.mutation(api.requests.decide, {
      requestId,
      decision: "approved",
    });
    // Force the loan into the past to exercise the overdue sweep.
    await t.run(async (ctx) => {
      await ctx.db.patch(requestId, {
        startDate: Date.now() - 5 * DAY,
        endDate: Date.now() - 2 * DAY,
      });
    });

    const overdue = await t.query(internal.requests.listOverdue, {});
    expect(overdue.items).toHaveLength(1);
    expect(overdue.items[0].requestId).toBe(requestId);
    expect(overdue.items[0].reminderKey).toMatch(
      /^reminder:[^:]+:\d{4}-\d{2}-\d{2}$/,
    );
  });
});
