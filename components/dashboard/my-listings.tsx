"use client";

import { useMutation } from "convex/react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { api } from "@/convex/_generated/api";
import type { Doc } from "@/convex/_generated/dataModel";
import { ListingDialog } from "@/components/dashboard/listing-dialog";
import { useToast } from "@/components/toast";
import {
  Badge,
  Button,
  Card,
  Dialog,
  EmptyState,
  LoadingBlock,
  Spinner,
} from "@/components/ui";
import {
  categoryLabel,
  conditionLabel,
  errorMessage,
  formatDate,
} from "@/lib/utils";

type DialogState =
  | { mode: "create" }
  | { mode: "edit"; tool: Doc<"tools"> }
  | null;

export function MyListings({ tools }: { tools?: Doc<"tools">[] }) {
  const removeTool = useMutation(api.tools.remove);
  const toast = useToast();
  const [dialog, setDialog] = useState<DialogState>(null);
  const [deleteTarget, setDeleteTarget] = useState<Doc<"tools"> | null>(null);
  const [deleting, setDeleting] = useState(false);

  if (tools === undefined) return <LoadingBlock label="Loading your listings…" />;

  async function onDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await removeTool({ toolId: deleteTarget._id });
      toast.push(`Removed “${deleteTarget.name}”.`);
      setDeleteTarget(null);
    } catch (cause) {
      toast.push(errorMessage(cause), "error");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <p className="text-[13px] text-ash">
          {tools.filter((tool) => tool.status === "active").length} active ·{" "}
          {tools.length} total
        </p>
        <Button size="sm" onClick={() => setDialog({ mode: "create" })}>
          <Plus className="size-4" /> List a tool
        </Button>
      </div>

      {tools.length === 0 ? (
        <div className="mt-5">
          <EmptyState
            title="No listings yet"
            body="Share something from your shed. You can edit or remove it any time."
            action={
              <Button size="sm" onClick={() => setDialog({ mode: "create" })}>
                <Plus className="size-4" /> List your first tool
              </Button>
            }
          />
        </div>
      ) : (
        <ul className="mt-5 grid gap-4 md:grid-cols-2">
          {tools.map((tool) => (
            <li key={tool._id}>
              <Card className="flex h-full flex-col p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="truncate text-[18px] leading-[1.3] font-normal tracking-[-0.01em] text-ink">
                      {tool.name}
                    </h3>
                    <p className="mt-1 text-[11px] uppercase tracking-[0.04em] text-ash">
                      {categoryLabel(tool.category)} ·{" "}
                      {conditionLabel(tool.condition)} · {formatDate(tool.createdAt)}
                    </p>
                  </div>
                  {tool.status === "removed" ? (
                    <Badge tone="red">Removed</Badge>
                  ) : (
                    <Badge tone="green">Active</Badge>
                  )}
                </div>
                <p className="mt-3 line-clamp-2 text-[14px] leading-[1.5] text-ash">
                  {tool.description}
                </p>
                <div className="mt-auto flex justify-end gap-2 border-t border-hairline pt-4">
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={tool.status === "removed"}
                    onClick={() => setDialog({ mode: "edit", tool })}
                  >
                    <Pencil className="size-3.5" /> Edit
                  </Button>
                  <Button
                    size="sm"
                    variant="danger"
                    disabled={tool.status === "removed"}
                    onClick={() => setDeleteTarget(tool)}
                  >
                    <Trash2 className="size-3.5" /> Remove
                  </Button>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}

      {dialog ? (
        <ListingDialog
          tool={dialog.mode === "edit" ? dialog.tool : undefined}
          onClose={() => setDialog(null)}
        />
      ) : null}

      <Dialog
        open={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        title="Remove this listing?"
        description={
          deleteTarget
            ? `“${deleteTarget.name}” will disappear from the board. Existing loans are not affected.`
            : undefined
        }
      >
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setDeleteTarget(null)}>
            Keep it
          </Button>
          <Button variant="danger" onClick={onDelete} disabled={deleting}>
            {deleting ? <Spinner /> : <Trash2 className="size-4" />}
            Remove listing
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
