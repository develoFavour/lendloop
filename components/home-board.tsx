"use client";

import { SignInButton } from "@clerk/nextjs";
import { useConvexAuth, useQuery } from "convex/react";
import {
  ArrowRight,
  CalendarCheck,
  Handshake,
  Hammer,
  Package,
  Sprout,
  Tent,
  Utensils,
  Wrench,
  Zap,
} from "lucide-react";
import Link from "next/link";
import { api } from "@/convex/_generated/api";
import { Badge, Button, Card, LoadingBlock } from "@/components/ui";
import { categoryLabel } from "@/lib/utils";

const CATEGORY_ICONS: Record<string, typeof Wrench> = {
  "power-tools": Zap,
  "hand-tools": Hammer,
  garden: Sprout,
  kitchen: Utensils,
  camping: Tent,
  other: Package,
};

function CategoryIcon({ category }: { category: string }) {
  const Icon = CATEGORY_ICONS[category] ?? Wrench;
  return <Icon className="size-5" aria-hidden="true" />;
}

export function HomeBoard() {
  const tools = useQuery(api.tools.listPublic);
  const { isAuthenticated } = useConvexAuth();

  return (
    <div>
      {/* Hero */}
      <section className="mx-auto grid w-full max-w-6xl gap-10 px-4 pb-16 pt-14 sm:px-6 sm:pt-20 lg:grid-cols-[1.15fr_0.85fr] lg:items-center">
        <div>
          <Badge tone="green" className="mb-5">
            <Handshake className="size-3.5" aria-hidden="true" />
            Neighborhood tool sharing
          </Badge>
          <h1 className="max-w-xl text-4xl font-semibold leading-[1.05] tracking-tight sm:text-6xl">
            Borrow what you need.
            <span className="text-brand"> Lend what you don’t.</span>
          </h1>
          <p className="mt-5 max-w-lg text-base leading-relaxed text-muted sm:text-lg">
            LendLoop is a neighborhood board for lending tools. List what’s
            gathering dust in your shed, request what you need for the
            weekend, and let automated reminders handle the back-and-forth.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            {isAuthenticated ? (
              <Link
                href="/dashboard"
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-brand px-4 text-sm font-medium text-white shadow-sm transition-colors hover:bg-brand-strong"
              >
                Open your dashboard
                <ArrowRight className="size-4" />
              </Link>
            ) : (
              <SignInButton mode="redirect">
                <Button size="md">Sign in to lend or borrow</Button>
              </SignInButton>
            )}
            <Link
              href="#shelf"
              className="rounded-lg px-3 py-2 text-sm font-medium text-muted transition-colors hover:text-foreground"
            >
              Browse the shelf
            </Link>
          </div>
        </div>

        <Card className="p-6">
          <p className="text-sm font-semibold uppercase tracking-wider text-muted">
            How it works
          </p>
          <ol className="mt-4 space-y-4">
            {[
              {
                icon: Package,
                title: "List a tool",
                body: "Name, category, condition, a short note. Takes a minute.",
              },
              {
                icon: CalendarCheck,
                title: "Request a window",
                body: "Pick your dates. Overlapping loans are blocked automatically.",
              },
              {
                icon: Handshake,
                title: "Lend, borrow, return",
                body: "Approve or decline, then close the loop when it comes back.",
              },
            ].map((step) => (
              <li key={step.title} className="flex gap-3">
                <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand-strong">
                  <step.icon className="size-4" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm font-medium">{step.title}</p>
                  <p className="text-sm text-muted">{step.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </Card>
      </section>

      {/* Public shelf */}
      <section id="shelf" className="border-t border-line/70 bg-white/40">
        <div className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight">
                On the shelf
              </h2>
              <p className="mt-1 text-sm text-muted">
                Available tools, shared by neighbors. Sign in to see the full
                board and request one.
              </p>
            </div>
            {tools && tools.length > 0 ? (
              <Badge tone="neutral">
                {tools.length} {tools.length === 1 ? "tool" : "tools"}
              </Badge>
            ) : null}
          </div>

          {tools === undefined ? (
            <LoadingBlock label="Loading the shelf…" />
          ) : tools.length === 0 ? (
            <Card className="mt-6 px-6 py-12 text-center">
              <p className="text-sm font-medium">The shelf is empty right now.</p>
              <p className="mt-1 text-sm text-muted">
                Sign in and be the first to list a tool.
              </p>
            </Card>
          ) : (
            <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {tools.map((tool, index) => (
                <li key={`${tool.name}-${index}`}>
                  <Card className="flex items-center gap-3 p-4 transition-shadow hover:shadow-md">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-stone-100 text-stone-600">
                      <CategoryIcon category={tool.category} />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{tool.name}</p>
                      <p className="text-xs text-muted">
                        {categoryLabel(tool.category)}
                      </p>
                    </div>
                  </Card>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6">
        <div className="flex flex-col items-start justify-between gap-5 rounded-2xl bg-brand px-6 py-8 text-white sm:flex-row sm:items-center sm:px-10">
          <div>
            <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">
              Your shed is someone’s missing piece.
            </h2>
            <p className="mt-1 text-sm text-white/80">
              Join LendLoop and start lending in your neighborhood.
            </p>
          </div>
          {isAuthenticated ? (
            <Link
              href="/dashboard"
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-white px-4 text-sm font-medium text-brand-strong transition-colors hover:bg-brand-soft"
            >
              Open dashboard <ArrowRight className="size-4" />
            </Link>
          ) : (
            <SignInButton mode="redirect">
              <button
                type="button"
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-white px-4 text-sm font-medium text-brand-strong transition-colors hover:bg-brand-soft"
              >
                Sign in to start <ArrowRight className="size-4" />
              </button>
            </SignInButton>
          )}
        </div>
      </section>
    </div>
  );
}
