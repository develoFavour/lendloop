"use client";

import type { FunctionReturnType } from "convex/server";
import { CalendarClock, Handshake } from "lucide-react";
import { useMemo, useState } from "react";
import { api } from "@/convex/_generated/api";
import { RequestDialog } from "@/components/dashboard/request-dialog";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  LoadingBlock,
} from "@/components/ui";
import { categoryLabel, conditionLabel, formatDate } from "@/lib/utils";

export type BrowseTool =
  FunctionReturnType<typeof api.tools.listForDashboard>[number];

export function BrowseTools({ tools }: { tools?: BrowseTool[] }) {
  const [category, setCategory] = useState("all");
  const [selected, setSelected] = useState<BrowseTool | null>(null);

  const categories = useMemo(() => {
    const present = new Set<string>();
    for (const tool of tools ?? []) present.add(tool.category);
    return ["all", ...Array.from(present).sort()];
  }, [tools]);

  const filtered = useMemo(
    () =>
      (tools ?? []).filter(
        (tool) => category === "all" || tool.category === category,
      ),
    [tools, category],
  );

  if (tools === undefined) return <LoadingBlock label="Loading tools…" />;

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {categories.map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => setCategory(value)}
            aria-pressed={category === value}
            className={`rounded-[6px] border px-3 py-1.5 text-[12px] font-normal transition-colors duration-300 ease-out ${
              category === value
                ? "border-ink bg-obsidian text-paper"
                : "border-hairline bg-paper text-ash hover:border-ink/40 hover:text-ink"
            }`}
          >
            {value === "all" ? "All categories" : categoryLabel(value)}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            title="Nothing here yet"
            body={
              tools.length === 0
                ? "No tools have been listed yet. Add one from My listings."
                : "No tools in this category. Try another filter."
            }
          />
        </div>
      ) : (
        <ul className="mt-6 grid gap-4 md:grid-cols-2">
          {filtered.map((tool) => (
            <li key={tool._id}>
              <Card className="flex h-full flex-col p-5 transition-colors duration-300 ease-out hover:border-ink/40">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="truncate text-[18px] leading-[1.3] font-normal tracking-[-0.01em] text-ink">
                      {tool.name}
                    </h3>
                    <p className="mt-1 text-[11px] uppercase tracking-[0.04em] text-ash">
                      {categoryLabel(tool.category)} ·{" "}
                      {conditionLabel(tool.condition)}
                    </p>
                  </div>
                  {tool.availableNow ? (
                    <Badge tone="green">Available</Badge>
                  ) : (
                    <Badge tone="amber">
                      <CalendarClock className="size-3" />
                      {tool.unavailableUntil
                        ? `Until ${formatDate(tool.unavailableUntil)}`
                        : "On loan"}
                    </Badge>
                  )}
                </div>

                <p className="mt-3 line-clamp-2 text-[14px] leading-[1.5] text-ash">
                  {tool.description}
                </p>

                <div className="mt-auto flex items-center justify-between gap-3 border-t border-hairline pt-4">
                  <div className="flex flex-wrap items-center gap-2 text-[13px] text-ash">
                    <span className="inline-flex items-center gap-1.5">
                      <Handshake className="size-3.5" />
                      {tool.isMine ? "Your listing" : `From ${tool.ownerName}`}
                    </span>
                    {tool.ownerTrusted && !tool.isMine ? (
                      <Badge tone="blue">Trusted lender</Badge>
                    ) : null}
                  </div>
                  <Button
                    size="sm"
                    variant={tool.requestedByMe ? "secondary" : "primary"}
                    disabled={
                      tool.isMine || !tool.availableNow || tool.requestedByMe
                    }
                    onClick={() => setSelected(tool)}
                  >
                    {tool.requestedByMe ? "Requested" : "Request"}
                  </Button>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}

      {selected ? (
        <RequestDialog tool={selected} onClose={() => setSelected(null)} />
      ) : null}
    </div>
  );
}
