"use client";

import { useQuery } from "convex/react";
import { useState } from "react";
import { api } from "@/convex/_generated/api";
import { BrowseTools } from "@/components/dashboard/browse-tools";
import { IncomingRequests } from "@/components/dashboard/incoming-requests";
import { MyListings } from "@/components/dashboard/my-listings";
import { MyRequests } from "@/components/dashboard/my-requests";
import { Badge, Tabs } from "@/components/ui";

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
    <div className="mx-auto w-full max-w-[1200px] px-4 py-10 sm:px-6 sm:py-12">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-hairline pb-6">
        <div>
          <p className="text-[10px] uppercase tracking-[0.05em] text-ash">
            Member workspace
          </p>
          <h1 className="mt-2 text-[28px] leading-[1.14] tracking-[-0.02em] font-normal text-ink sm:text-[40px]">
            {me.name.split(" ")[0]}’s loop
          </h1>
        </div>
        <div className="flex items-center gap-2">
          {me.trustedLender ? <Badge tone="blue">Trusted lender</Badge> : null}
          {me.role === "admin" ? <Badge tone="blue">Admin</Badge> : null}
        </div>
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
