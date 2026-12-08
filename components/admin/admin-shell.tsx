"use client";

import { SignInButton } from "@clerk/nextjs";
import { ShieldAlert } from "lucide-react";
import { AdminPanel } from "@/components/admin/admin-panel";
import { Button, Card, LoadingBlock } from "@/components/ui";
import { useEnsuredUser } from "@/components/use-ensured-user";

export function AdminShell() {
  const { isAuthenticated, isLoading, me } = useEnsuredUser();

  if (isLoading) return <LoadingBlock label="Checking your session…" />;

  if (!isAuthenticated) {
    return (
      <div className="mx-auto w-full max-w-md px-4 py-24">
        <Card className="p-8">
          <p className="text-[10px] uppercase tracking-[0.05em] text-ash">
            Restricted
          </p>
          <h1 className="mt-2 text-[24px] leading-[1.17] tracking-[-0.01em] font-normal text-ink">
            Admins only
          </h1>
          <p className="mt-2 text-[14px] text-ash">
            Sign in with an admin account to manage LendLoop.
          </p>
          <div className="mt-6">
            <SignInButton mode="redirect">
              <Button>Sign in</Button>
            </SignInButton>
          </div>
        </Card>
      </div>
    );
  }

  if (!me) return <LoadingBlock label="Setting up your account…" />;

  if (me.role !== "admin") {
    return (
      <div className="mx-auto w-full max-w-md px-4 py-24">
        <Card className="p-8">
          <ShieldAlert className="size-6 text-danger" />
          <h1 className="mt-3 text-[24px] leading-[1.17] tracking-[-0.01em] font-normal text-ink">
            Admins only
          </h1>
          <p className="mt-2 text-[14px] text-ash">
            Your account doesn’t have admin access. Ask an admin to grant it.
          </p>
        </Card>
      </div>
    );
  }

  return <AdminPanel />;
}
