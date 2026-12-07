"use client";

import { useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { daysAgo } from "@/lib/utils";

type ActivityItem = FunctionReturnType<typeof api.requests.activity>[number];

function describe(item: ActivityItem): string {
  const when = item.sentAt ? daysAgo(item.sentAt) : item.status;
  switch (item.type) {
    case "overdue_reminder":
      return `Overdue reminder sent ${when}`;
    case "request_created":
      return `Lender notified ${when}`;
    case "request_approved":
      return `Approval email ${when}`;
    case "request_declined":
      return `Decline email ${when}`;
    case "request_returned":
      return `Return confirmation ${when}`;
    case "request_cancelled":
      return `Cancellation notice ${when}`;
    default:
      return `${item.type} · ${when}`;
  }
}

/** Recent n8n activity for one loan (bonus requirement). */
export function LoanActivity({ requestId }: { requestId: Id<"borrowRequests"> }) {
  const activity = useQuery(api.requests.activity, { requestId });
  if (!activity || activity.length === 0) return null;

  return (
    <div className="mt-3 border-t border-line/70 pt-3">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
        Automation
      </p>
      <ul className="mt-1 space-y-0.5">
        {activity.slice(0, 3).map((item) => (
          <li key={item._id} className="text-xs text-muted">
            {describe(item)}
          </li>
        ))}
      </ul>
    </div>
  );
}
