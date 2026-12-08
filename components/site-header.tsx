"use client";

import { UserButton, useAuth } from "@clerk/nextjs";
import { useConvexAuth, useQuery } from "convex/react";
import { ArrowUpRight, LayoutDashboard, ShieldCheck, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { api } from "@/convex/_generated/api";

export function SiteHeader() {
  const { isSignedIn } = useAuth();
  const { isAuthenticated } = useConvexAuth();
  const me = useQuery(api.users.me, isAuthenticated ? {} : "skip");
  const [showAnnouncement, setShowAnnouncement] = useState(true);

  return (
    <header className="sticky top-0 z-40 bg-paper/95 backdrop-blur-[12px] shadow-[inset_0_0_2px_0_rgba(255,255,255,0.6)]">
      {showAnnouncement ? (
        <div className="border-b border-hairline bg-paper">
          <div className="mx-auto flex h-10 w-full max-w-[1200px] items-center justify-between px-4 sm:px-6">
            <span className="w-6" aria-hidden="true" />
            <p className="truncate text-[13px] text-ink">
              Neighborhood tool sharing with automated n8n reminders.{" "}
              <Link
                href="/#shelf"
                className="underline decoration-ink/40 underline-offset-4 transition-colors duration-300 ease-out hover:decoration-ink"
              >
                Browse the shelf
              </Link>
            </p>
            <button
              type="button"
              onClick={() => setShowAnnouncement(false)}
              aria-label="Dismiss announcement"
              className="flex size-6 items-center justify-center rounded-[6px] text-ash transition-colors duration-300 ease-out hover:bg-bone hover:text-ink"
            >
              <X className="size-3.5" />
            </button>
          </div>
        </div>
      ) : null}

      <div className="border-b border-hairline">
        <div className="mx-auto flex h-[62px] w-full max-w-[1200px] items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-8">
            <Link href="/" className="flex items-center gap-2.5 text-ink">
              <span className="flex size-7 items-center justify-center rounded-[6px] bg-obsidian text-[13px] tracking-tight text-paper">
                L
              </span>
              <span className="text-[18px] tracking-[-0.02em] text-ink">
                LendLoop
              </span>
            </Link>

            <nav className="hidden items-center gap-1 md:flex">
              <Link
                href="/#shelf"
                className="rounded-[6px] px-3 py-1.5 text-[14px] text-ink transition-colors duration-300 ease-out hover:bg-bone"
              >
                Available tools
              </Link>
              <Link
                href="/#how-it-works"
                className="rounded-[6px] px-3 py-1.5 text-[14px] text-ink transition-colors duration-300 ease-out hover:bg-bone"
              >
                How it works
              </Link>
            </nav>
          </div>

          <nav className="flex items-center gap-2">
            {isSignedIn ? (
              <>
                <Link
                  href="/dashboard"
                  className="inline-flex h-9 items-center gap-1.5 rounded-[6px] px-3 text-[14px] text-ink transition-colors duration-300 ease-out hover:bg-bone"
                >
                  <LayoutDashboard className="size-4 text-ash" />
                  <span>Dashboard</span>
                </Link>
                {me?.role === "admin" ? (
                  <Link
                    href="/admin"
                    className="inline-flex h-9 items-center gap-1.5 rounded-[6px] px-3 text-[14px] text-ink transition-colors duration-300 ease-out hover:bg-bone"
                  >
                    <ShieldCheck className="size-4 text-ash" />
                    <span>Admin</span>
                  </Link>
                ) : null}
                <div className="ml-1 flex items-center">
                  <UserButton />
                </div>
              </>
            ) : (
              <>
                <Link
                  href="/sign-in"
                  className="inline-flex h-9 items-center rounded-[6px] px-3 text-[14px] text-ink transition-colors duration-300 ease-out hover:bg-bone"
                >
                  Sign in
                </Link>
                <Link
                  href="/sign-up"
                  className="inline-flex h-9 items-center gap-1.5 rounded-[6px] bg-highlighter px-4 text-[14px] text-ink transition-colors duration-300 ease-out hover:bg-[#d7e51a]"
                >
                  <span>Join LendLoop</span>
                  <ArrowUpRight className="size-3.5" />
                </Link>
              </>
            )}
          </nav>
        </div>
      </div>
    </header>
  );
}
