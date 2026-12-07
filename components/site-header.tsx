"use client";

import { UserButton, useAuth } from "@clerk/nextjs";
import { useConvexAuth, useQuery } from "convex/react";
import { LayoutDashboard, ShieldCheck, Wrench } from "lucide-react";
import Link from "next/link";
import { api } from "@/convex/_generated/api";

export function SiteHeader() {
  const { isSignedIn } = useAuth();
  const { isAuthenticated } = useConvexAuth();
  const me = useQuery(api.users.me, isAuthenticated ? {} : "skip");

  return (
    <header className="sticky top-0 z-40 border-b border-line/80 bg-background/85 backdrop-blur">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2">
          <span className="flex size-8 items-center justify-center rounded-lg bg-brand text-white">
            <Wrench className="size-4" />
          </span>
          <span className="text-lg font-semibold tracking-tight">LendLoop</span>
        </Link>

        <nav className="flex items-center gap-1 sm:gap-2">
          {isSignedIn ? (
            <>
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm text-muted transition-colors hover:bg-stone-100 hover:text-foreground sm:px-3"
              >
                <LayoutDashboard className="size-4" />
                <span className="hidden sm:inline">Dashboard</span>
              </Link>
              {me?.role === "admin" ? (
                <Link
                  href="/admin"
                  className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm text-muted transition-colors hover:bg-stone-100 hover:text-foreground sm:px-3"
                >
                  <ShieldCheck className="size-4" />
                  <span className="hidden sm:inline">Admin</span>
                </Link>
              ) : null}
              <div className="ml-1">
                <UserButton />
              </div>
            </>
          ) : (
            <>
              <Link
                href="/sign-in"
                className="rounded-lg px-3 py-1.5 text-sm font-medium text-muted transition-colors hover:bg-stone-100 hover:text-foreground"
              >
                Sign in
              </Link>
              <Link
                href="/sign-up"
                className="rounded-lg bg-brand px-3 py-1.5 text-sm font-medium text-white shadow-sm transition-colors hover:bg-brand-strong"
              >
                Join
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
