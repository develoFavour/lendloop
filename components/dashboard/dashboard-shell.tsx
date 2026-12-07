"use client";

import { SignInButton } from "@clerk/nextjs";
import { LogIn } from "lucide-react";
import { Dashboard } from "@/components/dashboard/dashboard";
import { Button, Card, LoadingBlock } from "@/components/ui";
import { useEnsuredUser } from "@/components/use-ensured-user";

/**
 * Auth gate for the dashboard. Ensures the Clerk user exists in Convex
 * (idempotent) before rendering views that query it.
 */
export function DashboardShell() {
  const { isAuthenticated, isLoading, me } = useEnsuredUser();

  if (isLoading) return <LoadingBlock label="Checking your session…" />;

  if (!isAuthenticated) {
    return (
      <div className="mx-auto flex w-full max-w-md flex-col items-center px-4 py-24 text-center">
        <Card className="w-full p-8">
          <h1 className="text-xl font-semibold tracking-tight">
            Sign in to lend or borrow
          </h1>
          <p className="mt-2 text-sm text-muted">
            The dashboard is where your listings, requests and incoming loans
            live.
          </p>
          <div className="mt-6">
            <SignInButton mode="redirect">
              <Button>
                <LogIn className="size-4" /> Sign in
              </Button>
            </SignInButton>
          </div>
        </Card>
      </div>
    );
  }

  if (!me) return <LoadingBlock label="Setting up your account…" />;

  return <Dashboard me={me} />;
}
