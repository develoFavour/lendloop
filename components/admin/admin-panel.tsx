"use client";

import { useMutation, useQuery } from "convex/react";
import { ShieldCheck, Trash2 } from "lucide-react";
import { useState } from "react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { useToast } from "@/components/toast";
import {
  Badge,
  Button,
  Card,
  Dialog,
  LoadingBlock,
  Spinner,
  Tabs,
  statusTone,
} from "@/components/ui";
import {
  categoryLabel,
  conditionLabel,
  errorMessage,
  formatDateTime,
  formatRange,
  statusLabel,
} from "@/lib/utils";

type AdminTab = "loans" | "listings" | "people" | "automation" | "audit";

function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <Card className="px-4 py-3">
      <p className="text-xs text-muted">{label}</p>
      <p className="mt-1 text-2xl font-semibold tracking-tight">{value}</p>
    </Card>
  );
}

export function AdminPanel() {
  const [tab, setTab] = useState<AdminTab>("loans");
  const overview = useQuery(api.admin.overview);
  const tools = useQuery(api.admin.listTools);
  const users = useQuery(api.admin.listUsers);
  const failures = useQuery(api.admin.listAutomationFailures);
  const audit = useQuery(api.admin.listAuditEvents);

  const removeTool = useMutation(api.tools.remove);
  const setTrusted = useMutation(api.admin.setTrustedLender);
  const resolveFailure = useMutation(api.admin.resolveAutomationFailure);
  const toast = useToast();

  const [busyId, setBusyId] = useState<string | null>(null);
  const [removeTarget, setRemoveTarget] = useState<{
    id: Id<"tools">;
    name: string;
  } | null>(null);

  if (overview === undefined) return <LoadingBlock label="Loading admin data…" />;

  async function onRemove() {
    if (!removeTarget) return;
    setBusyId(removeTarget.id);
    try {
      await removeTool({ toolId: removeTarget.id });
      toast.push(`Removed “${removeTarget.name}”.`);
      setRemoveTarget(null);
    } catch (cause) {
      toast.push(errorMessage(cause), "error");
    } finally {
      setBusyId(null);
    }
  }

  async function onTrusted(userId: Id<"users">, trusted: boolean) {
    setBusyId(userId);
    try {
      await setTrusted({ userId, trusted });
      toast.push(trusted ? "Marked as trusted lender." : "Trust revoked.");
    } catch (cause) {
      toast.push(errorMessage(cause), "error");
    } finally {
      setBusyId(null);
    }
  }

  async function onResolve(failureId: Id<"automationFailures">) {
    setBusyId(failureId);
    try {
      await resolveFailure({ failureId });
      toast.push("Failure marked resolved.");
    } catch (cause) {
      toast.push(errorMessage(cause), "error");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-muted">Operations</p>
          <h1 className="text-2xl font-semibold tracking-tight">Admin</h1>
        </div>
        <Badge tone="green">
          <ShieldCheck className="size-3.5" /> Admin access
        </Badge>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-5">
        <StatCard label="Active listings" value={overview.stats.activeListings} />
        <StatCard label="Members" value={overview.stats.totalUsers} />
        <StatCard label="Pending" value={overview.stats.pendingRequests} />
        <StatCard label="Active loans" value={overview.stats.activeLoans} />
        <StatCard label="Overdue" value={overview.stats.overdueLoans} />
      </div>

      <div className="mt-6">
        <Tabs<AdminTab>
          value={tab}
          onChange={setTab}
          items={[
            { value: "loans", label: "Loans" },
            { value: "listings", label: "Listings" },
            { value: "people", label: "People" },
            {
              value: "automation",
              label: "Automation",
              count: failures?.filter((failure) => !failure.resolved).length,
            },
            { value: "audit", label: "Audit log" },
          ]}
        />
      </div>

      <div className="mt-5">
        {tab === "loans" ? (
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-sm">
                <thead className="bg-stone-50 text-left text-xs uppercase tracking-wider text-muted">
                  <tr>
                    <th className="px-4 py-3 font-medium">Tool</th>
                    <th className="px-4 py-3 font-medium">Borrower</th>
                    <th className="px-4 py-3 font-medium">Lender</th>
                    <th className="px-4 py-3 font-medium">Dates</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/70">
                  {overview.loans.map((loan) => (
                    <tr key={loan._id}>
                      <td className="px-4 py-3 font-medium">{loan.toolName}</td>
                      <td className="px-4 py-3 text-muted">{loan.borrowerName}</td>
                      <td className="px-4 py-3 text-muted">{loan.lenderName}</td>
                      <td className="px-4 py-3 text-muted">
                        {formatRange(loan.startDate, loan.endDate)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-1">
                          <Badge tone={statusTone(loan.status)}>
                            {statusLabel(loan.status)}
                          </Badge>
                          {loan.isOverdue ? (
                            <Badge tone="red">Overdue</Badge>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {overview.loans.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-muted">
                        No loans yet.
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </Card>
        ) : null}

        {tab === "listings" ? (
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-sm">
                <thead className="bg-stone-50 text-left text-xs uppercase tracking-wider text-muted">
                  <tr>
                    <th className="px-4 py-3 font-medium">Tool</th>
                    <th className="px-4 py-3 font-medium">Owner</th>
                    <th className="px-4 py-3 font-medium">Category</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-4 py-3 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/70">
                  {(tools ?? []).map((tool) => (
                    <tr key={tool._id}>
                      <td className="px-4 py-3">
                        <p className="font-medium">{tool.name}</p>
                        <p className="text-xs text-muted">
                          {conditionLabel(tool.condition)}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-muted">
                        <p>{tool.ownerName}</p>
                        <p className="text-xs">{tool.ownerEmail}</p>
                      </td>
                      <td className="px-4 py-3 text-muted">
                        {categoryLabel(tool.category)}
                      </td>
                      <td className="px-4 py-3">
                        {tool.status === "active" ? (
                          <Badge tone="green">Active</Badge>
                        ) : (
                          <Badge tone="red">Removed</Badge>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {tool.status === "active" ? (
                          <Button
                            size="sm"
                            variant="danger"
                            disabled={busyId === tool._id}
                            onClick={() =>
                              setRemoveTarget({ id: tool._id, name: tool.name })
                            }
                          >
                            <Trash2 className="size-3.5" /> Remove
                          </Button>
                        ) : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        ) : null}

        {tab === "people" ? (
          <ul className="grid gap-3 md:grid-cols-2">
            {(users ?? []).map((user) => (
              <li key={user._id}>
                <Card className="flex flex-wrap items-center justify-between gap-3 p-4">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{user.name}</p>
                    <p className="truncate text-xs text-muted">{user.email}</p>
                    <div className="mt-1 flex gap-1">
                      <Badge tone={user.role === "admin" ? "blue" : "neutral"}>
                        {user.role}
                      </Badge>
                      {user.trustedLender ? (
                        <Badge tone="green">Trusted lender</Badge>
                      ) : null}
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant={user.trustedLender ? "secondary" : "primary"}
                    disabled={busyId === user._id}
                    onClick={() => onTrusted(user._id, !user.trustedLender)}
                  >
                    {busyId === user._id ? <Spinner /> : null}
                    {user.trustedLender ? "Revoke trust" : "Mark trusted"}
                  </Button>
                </Card>
              </li>
            ))}
          </ul>
        ) : null}

        {tab === "automation" ? (
          <div className="space-y-3">
            {(failures ?? []).length === 0 ? (
              <Card className="px-6 py-10 text-center text-sm text-muted">
                No automation failures recorded. Nice.
              </Card>
            ) : (
              (failures ?? []).map((failure) => (
                <Card key={failure._id} className="p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium">
                        {failure.source}{" "}
                        <span className="font-normal text-muted">
                          · {formatDateTime(failure.createdAt)}
                        </span>
                      </p>
                      <p className="mt-1 break-words text-sm text-muted">
                        {failure.message}
                      </p>
                      {failure.requestId ? (
                        <p className="mt-1 text-xs text-muted">
                          Loan: {failure.requestId}
                        </p>
                      ) : null}
                    </div>
                    {failure.resolved ? (
                      <Badge tone="green">Resolved</Badge>
                    ) : (
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={busyId === failure._id}
                        onClick={() => onResolve(failure._id)}
                      >
                        {busyId === failure._id ? <Spinner /> : null}
                        Mark resolved
                      </Button>
                    )}
                  </div>
                </Card>
              ))
            )}
          </div>
        ) : null}

        {tab === "audit" ? (
          <Card className="divide-y divide-line/70">
            {(audit ?? []).length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-muted">
                No audit events yet.
              </p>
            ) : (
              (audit ?? []).map((event) => (
                <div key={event._id} className="flex items-start gap-3 px-4 py-3">
                  <ShieldCheck className="mt-0.5 size-4 shrink-0 text-brand" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm">
                      <span className="font-medium">{event.action}</span>{" "}
                      <span className="text-muted">
                        on {event.targetType}
                        {event.detail ? ` · ${event.detail}` : ""}
                      </span>
                    </p>
                    <p className="text-xs text-muted">
                      {event.actorName} · {formatDateTime(event.createdAt)}
                    </p>
                  </div>
                </div>
              ))
            )}
          </Card>
        ) : null}
      </div>

      <Dialog
        open={removeTarget !== null}
        onClose={() => setRemoveTarget(null)}
        title="Remove this listing?"
        description={
          removeTarget
            ? `“${removeTarget.name}” will be removed from the board and the action recorded in the audit log.`
            : undefined
        }
      >
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setRemoveTarget(null)}>
            Cancel
          </Button>
          <Button variant="danger" onClick={onRemove} disabled={busyId !== null}>
            {busyId ? <Spinner /> : <Trash2 className="size-4" />}
            Remove listing
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
