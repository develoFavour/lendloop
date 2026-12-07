"use client";

import { useConvexAuth, useMutation, useQuery } from "convex/react";
import { useEffect } from "react";
import { api } from "@/convex/_generated/api";

/**
 * Shared auth gate data: guarantees the Clerk user has a Convex row
 * before views query it. `ensure` is idempotent and retried until it
 * lands (e.g. right after the JWT becomes available).
 */
export function useEnsuredUser() {
  const { isAuthenticated, isLoading } = useConvexAuth();
  const ensureUser = useMutation(api.users.ensure);
  const me = useQuery(api.users.me, isAuthenticated ? {} : "skip");

  useEffect(() => {
    if (!isAuthenticated || me) return;
    const timer = setTimeout(() => {
      void ensureUser({}).catch(() => {
        // Retried by this effect while `me` is still empty.
      });
    }, 400);
    return () => clearTimeout(timer);
  }, [isAuthenticated, me, ensureUser]);

  return { isAuthenticated, isLoading, me };
}
