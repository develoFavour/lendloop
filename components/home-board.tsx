"use client";

import { SignInButton, useAuth } from "@clerk/nextjs";
import { useQuery } from "convex/react";
import {
  ArrowRight,
  ArrowUpRight,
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
import { Button, Card, LoadingBlock } from "@/components/ui";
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
  return <Icon className="size-4 text-ink" aria-hidden="true" />;
}

export function HomeBoard() {
  const tools = useQuery(api.tools.listPublic);
  const { isSignedIn } = useAuth();

  return (
    <div>
      {/* Hero */}
      <section className="mx-auto w-full max-w-[1200px] px-4 pb-16 pt-16 sm:px-6 sm:pb-24 sm:pt-24">
        <div className="grid gap-12 lg:grid-cols-[1.2fr_0.8fr] lg:items-start">
          <div>
            <p className="text-[10px] uppercase tracking-[0.05em] text-ash">
              Neighborhood tool-sharing board
            </p>
            <h1 className="mt-4 max-w-2xl text-[44px] leading-[1.0] tracking-[-0.03em] font-normal text-ink sm:text-[64px]">
              Borrow what you need. Lend what you don’t.
            </h1>
            <p className="mt-6 max-w-xl text-[18px] leading-[1.45] font-normal text-ash sm:text-[20px]">
              LendLoop is a neighborhood ledger for sharing tools. List what is
              sitting in your shed, request dates with automatic conflict
              checks, and let scheduled n8n reminders handle returns.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              {isSignedIn ? (
                <Link
                  href="/dashboard"
                  className="inline-flex h-11 items-center gap-2 rounded-[6px] bg-highlighter px-5 text-[14px] text-ink transition-colors duration-300 ease-out hover:bg-[#d7e51a]"
                >
                  <span>Open your dashboard</span>
                  <ArrowRight className="size-4" />
                </Link>
              ) : (
                <SignInButton mode="redirect">
                  <Button size="md">Sign in to lend or borrow</Button>
                </SignInButton>
              )}
              <Link
                href="#shelf"
                className="inline-flex h-11 items-center rounded-[6px] border border-ink bg-transparent px-4 text-[14px] text-ink transition-colors duration-300 ease-out hover:bg-paper"
              >
                Browse the shelf
              </Link>
            </div>
          </div>

          {/* Editorial product frame */}
          <Card id="how-it-works" className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-hairline px-5 py-3">
              <div className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-[6px] bg-smoke" />
                <span className="size-2.5 rounded-[6px] bg-smoke" />
                <span className="size-2.5 rounded-[6px] bg-smoke" />
              </div>
              <span className="text-[10px] uppercase tracking-[0.05em] text-ash">
                Loan lifecycle
              </span>
            </div>

            <div className="divide-y divide-hairline">
              {[
                {
                  step: "01",
                  title: "List a tool",
                  body: "Name, category, condition, and a short note. Public visitors see only the name and category.",
                  tag: "Private owner",
                },
                {
                  step: "02",
                  title: "Request a window",
                  body: "Pick your dates. Overlapping approved loans are rejected server-side in Convex.",
                  tag: "Conflict-free",
                },
                {
                  step: "03",
                  title: "Approve, remind, return",
                  body: "Signed n8n webhooks notify neighbors on every status change and sweep overdue loans daily.",
                  tag: "Automated",
                },
              ].map((row) => (
                <div key={row.step} className="flex items-start gap-4 p-5">
                  <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-[6px] bg-bone text-[11px] text-ink">
                    {row.step}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[16px] font-normal text-ink">
                        {row.title}
                      </p>
                      <span className="rounded-[6px] border border-hairline bg-bone px-2 py-0.5 text-[10px] uppercase tracking-[0.04em] text-ash">
                        {row.tag}
                      </span>
                    </div>
                    <p className="mt-1 text-[14px] leading-[1.45] text-ash">
                      {row.body}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </section>

      {/* Live counter strip */}
      <section className="border-y border-hairline bg-obsidian text-paper">
        <div className="mx-auto grid w-full max-w-[1200px] grid-cols-2 divide-y divide-white/10 px-4 sm:grid-cols-4 sm:divide-x sm:divide-y-0 sm:px-6">
          {[
            {
              label: "Available on shelf",
              value:
                tools === undefined
                  ? "—"
                  : `${tools.length} ${tools.length === 1 ? "tool" : "tools"}`,
              highlight: true,
            },
            {
              label: "Public exposure",
              value: "Name & category only",
            },
            {
              label: "Webhook security",
              value: "HMAC-SHA256 + replay guard",
            },
            {
              label: "Overdue sweep",
              value: "Daily n8n schedule",
            },
          ].map((item) => (
            <div key={item.label} className="px-4 py-5 first:pl-0 sm:px-6">
              <p className="text-[10px] uppercase tracking-[0.05em] text-ash">
                {item.label}
              </p>
              <p className="mt-1.5 flex items-center gap-2 text-[14px] text-paper">
                {item.highlight ? (
                  <span className="inline-block size-2 rounded-[2px] bg-highlighter" />
                ) : null}
                <span>{item.value}</span>
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Public shelf */}
      <section id="shelf" className="mx-auto w-full max-w-[1200px] px-4 py-16 sm:px-6 sm:py-24">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-hairline pb-6">
          <div>
            <p className="text-[10px] uppercase tracking-[0.05em] text-ash">
              Read-only public index
            </p>
            <h2 className="mt-2 text-[28px] leading-[1.14] tracking-[-0.02em] font-normal text-ink sm:text-[40px]">
              On the shelf
            </h2>
            <p className="mt-2 max-w-xl text-[16px] text-ash">
              Available tools shared by neighbors. Owner details and descriptions
              stay hidden until you sign in.
            </p>
          </div>
          {tools && tools.length > 0 ? (
            <span className="rounded-[6px] bg-highlighter px-2.5 py-1 text-[11px] uppercase tracking-[0.04em] text-ink">
              {tools.length} {tools.length === 1 ? "tool" : "tools"} live
            </span>
          ) : null}
        </div>

        {tools === undefined ? (
          <LoadingBlock label="Loading the shelf…" />
        ) : tools.length === 0 ? (
          <Card className="mt-8 p-8">
            <p className="text-[16px] text-ink">The shelf is empty right now.</p>
            <p className="mt-1 text-[14px] text-ash">
              Sign in and be the first neighbor to list a tool.
            </p>
          </Card>
        ) : (
          <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {tools.map((tool, index) => (
              <li key={`${tool.name}-${index}`}>
                <Card className="flex items-center gap-3.5 p-5 transition-colors duration-300 ease-out hover:border-ink/40">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-[12px] bg-bone">
                    <CategoryIcon category={tool.category} />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-[16px] font-normal text-ink">
                      {tool.name}
                    </p>
                    <p className="mt-0.5 text-[11px] uppercase tracking-[0.04em] text-ash">
                      {categoryLabel(tool.category)}
                    </p>
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Bottom inverted CTA */}
      <section className="mx-auto w-full max-w-[1200px] px-4 pb-20 sm:px-6">
        <div className="flex flex-col items-start justify-between gap-6 rounded-[16px] bg-obsidian p-8 text-paper sm:flex-row sm:items-center sm:p-12">
          <div>
            <p className="text-[10px] uppercase tracking-[0.05em] text-ash">
              Get started
            </p>
            <h2 className="mt-2 text-[24px] leading-[1.17] tracking-[-0.02em] font-normal text-paper sm:text-[28px]">
              Your shed is someone’s missing piece.
            </h2>
            <p className="mt-2 text-[16px] text-ash">
              Sign in with Clerk to list tools, request dates, and track loans.
            </p>
          </div>
          {isSignedIn ? (
            <Link
              href="/dashboard"
              className="inline-flex h-11 shrink-0 items-center gap-2 rounded-[6px] bg-highlighter px-5 text-[14px] text-ink transition-colors duration-300 ease-out hover:bg-[#d7e51a]"
            >
              <span>Open dashboard</span>
              <ArrowUpRight className="size-4" />
            </Link>
          ) : (
            <SignInButton mode="redirect">
              <Button size="md" className="shrink-0">
                Sign in to lend or borrow
                <ArrowUpRight className="size-4" />
              </Button>
            </SignInButton>
          )}
        </div>
      </section>
    </div>
  );
}
