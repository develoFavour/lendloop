"use client";

import { useQuery } from "convex/react";
import { useState } from "react";
import { api } from "@/convex/_generated/api";
import { BrowseTools } from "@/components/dashboard/browse-tools";
import { IncomingRequests } from "@/components/dashboard/incoming-requests";
import { MyListings } from "@/components/dashboard/my-listings";
import { MyRequests } from "@/components/dashboard/my-requests";
import { Tabs } from "@/components/ui";

type Tab = "browse" | "listings" | "requests" | "incoming";

export function Dashboard({
  me,
}: {
  me: { _id: unknown; name: string; role: "user" | "admin"; trustedLender: boolean };
}) {
  const [tab, setTab] = useState<Tab>("browse");

  const browse = useQuery(api.tools.listForDashboard);
  const listings = useQuery(api.tools.listMine);
  const mine = useQuery(api.requests.listMine);
  const incoming = useQuery(api.requests.listIncoming);

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-muted">Welcome back</p>
          <h1 className="text-2xl font-semibold tracking-tight">
            {me.name.split(" ")[0]}’s loop
          </h1>
        </div>
        {me.role === "admin" ? (
          <span className="rounded-full bg-brand-soft px-3 py-1 text-xs font-medium text-brand-strong">
            Admin
          </span>
        ) : null}
      </div>

      <div className="mt-6">
        <Tabs<Tab>
          value={tab}
          onChange={setTab}
          items={[
            { value: "browse", label: "Browse" },
            {
              value: "listings",
              label: "My listings",
              count: listings?.filter((tool) => tool.status === "active").length,
            },
            {
              value: "requests",
              label: "My requests",
              count: mine?.filter((request) => request.status === "pending")
                .length,
            },
            {
              value: "incoming",
              label: "Incoming",
              count: incoming?.filter((request) => request.status === "pending")
                .length,
            },
          ]}
        />
      </div>

      <div className="mt-6">
        {tab === "browse" ? <BrowseTools tools={browse} /> : null}
        {tab === "listings" ? <MyListings tools={listings} /> : null}
        {tab === "requests" ? <MyRequests requests={mine} /> : null}
        {tab === "incoming" ? <IncomingRequests requests={incoming} /> : null}
      </div>
    </div>
  );
}
