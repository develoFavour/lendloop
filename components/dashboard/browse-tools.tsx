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
            className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
              category === value
                ? "border-brand bg-brand text-white"
                : "border-line bg-card text-muted hover:border-brand/40 hover:text-foreground"
            }`}
          >
            {value === "all" ? "All categories" : categoryLabel(value)}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="mt-5">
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
        <ul className="mt-5 grid gap-3 md:grid-cols-2">
          {filtered.map((tool) => (
            <li key={tool._id}>
              <Card className="flex h-full flex-col p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="truncate text-base font-semibold tracking-tight">
                      {tool.name}
                    </h3>
                    <p className="mt-0.5 text-xs text-muted">
                      {categoryLabel(tool.category)} ·{" "}
                      {conditionLabel(tool.condition)}
                    </p>
                  </div>
                  {tool.availableNow ? (
                    <Badge tone="green">Available now</Badge>
                  ) : (
                    <Badge tone="amber">
                      <CalendarClock className="size-3" />
                      {tool.unavailableUntil
                        ? `Until ${formatDate(tool.unavailableUntil)}`
                        : "On loan"}
                    </Badge>
                  )}
                </div>

                <p className="mt-3 line-clamp-2 text-sm text-muted">
                  {tool.description}
                </p>

                <div className="mt-auto flex items-center justify-between gap-3 pt-4">
                  <p className="flex items-center gap-1.5 text-xs text-muted">
                    <Handshake className="size-3.5" />
                    {tool.isMine ? "Your listing" : `From ${tool.ownerName}`}
                    {tool.ownerTrusted && !tool.isMine ? (
                      <Badge tone="green" className="ml-1">
                        Trusted lender
                      </Badge>
                    ) : null}
                  </p>
                  <Button
                    size="sm"
                    disabled={tool.isMine || !tool.availableNow}
                    onClick={() => setSelected(tool)}
                  >
                    Request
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
