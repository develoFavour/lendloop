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
    <Card className="px-4 py-4">
      <p className="text-[10px] uppercase tracking-[0.05em] text-ash">
        {label}
      </p>
      <p className="mt-2 text-[28px] leading-[1.14] tracking-[-0.02em] font-normal text-ink">
        {value}
      </p>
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
    <div className="mx-auto w-full max-w-[1200px] px-4 py-10 sm:px-6 sm:py-12">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-hairline pb-6">
        <div>
          <p className="text-[10px] uppercase tracking-[0.05em] text-ash">
            Operations
          </p>
          <h1 className="mt-2 text-[28px] leading-[1.14] tracking-[-0.02em] font-normal text-ink sm:text-[40px]">
            Admin
          </h1>
        </div>
        <Badge tone="blue">
          <ShieldCheck className="size-3.5" /> Admin access
        </Badge>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-5">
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

      <div className="mt-6">
        {tab === "loans" ? (
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-[14px]">
                <thead className="border-b border-hairline bg-bone text-left text-[10px] uppercase tracking-[0.05em] text-ash">
                  <tr>
                    <th className="px-5 py-3.5 font-normal">Tool</th>
                    <th className="px-5 py-3.5 font-normal">Borrower</th>
                    <th className="px-5 py-3.5 font-normal">Lender</th>
                    <th className="px-5 py-3.5 font-normal">Dates</th>
                    <th className="px-5 py-3.5 font-normal">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-hairline">
                  {overview.loans.map((loan) => (
                    <tr key={loan._id}>
                      <td className="px-5 py-3.5 text-ink">{loan.toolName}</td>
                      <td className="px-5 py-3.5 text-ash">{loan.borrowerName}</td>
                      <td className="px-5 py-3.5 text-ash">{loan.lenderName}</td>
                      <td className="px-5 py-3.5 text-ash">
                        {formatRange(loan.startDate, loan.endDate)}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex flex-wrap items-center gap-1.5">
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
                      <td colSpan={5} className="px-5 py-8 text-center text-ash">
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
              <table className="w-full min-w-[680px] text-[14px]">
                <thead className="border-b border-hairline bg-bone text-left text-[10px] uppercase tracking-[0.05em] text-ash">
                  <tr>
                    <th className="px-5 py-3.5 font-normal">Tool</th>
                    <th className="px-5 py-3.5 font-normal">Owner</th>
                    <th className="px-5 py-3.5 font-normal">Category</th>
                    <th className="px-5 py-3.5 font-normal">Status</th>
                    <th className="px-5 py-3.5 text-right font-normal">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-hairline">
                  {(tools ?? []).map((tool) => (
                    <tr key={tool._id}>
                      <td className="px-5 py-3.5">
                        <p className="text-ink">{tool.name}</p>
                        <p className="text-[12px] text-ash">
                          {conditionLabel(tool.condition)}
                        </p>
                      </td>
                      <td className="px-5 py-3.5 text-ash">
                        <p className="text-ink">{tool.ownerName}</p>
                        <p className="text-[12px]">{tool.ownerEmail}</p>
                      </td>
                      <td className="px-5 py-3.5 text-ash">
                        {categoryLabel(tool.category)}
                      </td>
                      <td className="px-5 py-3.5">
                        {tool.status === "active" ? (
                          <Badge tone="green">Active</Badge>
                        ) : (
                          <Badge tone="red">Removed</Badge>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-right">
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
          <ul className="grid gap-4 md:grid-cols-2">
            {(users ?? []).map((user) => (
              <li key={user._id}>
                <Card className="flex flex-wrap items-center justify-between gap-3 p-5">
                  <div className="min-w-0">
                    <p className="truncate text-[16px] text-ink">{user.name}</p>
                    <p className="truncate text-[13px] text-ash">{user.email}</p>
                    <div className="mt-2 flex gap-1.5">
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
              <Card className="px-6 py-10 text-center text-[14px] text-ash">
                No automation failures recorded.
              </Card>
            ) : (
              (failures ?? []).map((failure) => (
                <Card key={failure._id} className="p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[14px] text-ink">
                        {failure.source}{" "}
                        <span className="text-ash">
                          · {formatDateTime(failure.createdAt)}
                        </span>
                      </p>
                      <p className="mt-1 break-words text-[14px] text-ash">
                        {failure.message}
                      </p>
                      {failure.requestId ? (
                        <p className="mt-1 text-[12px] text-ash">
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
          <Card className="divide-y divide-hairline">
            {(audit ?? []).length === 0 ? (
              <p className="px-5 py-8 text-center text-[14px] text-ash">
                No audit events yet.
              </p>
            ) : (
              (audit ?? []).map((event) => (
                <div key={event._id} className="flex items-start gap-3 px-5 py-3.5">
                  <ShieldCheck className="mt-0.5 size-4 shrink-0 text-ink" />
                  <div className="min-w-0 flex-1">
                    <p className="text-[14px] text-ink">
                      {event.action}{" "}
                      <span className="text-ash">
                        on {event.targetType}
                        {event.detail ? ` · ${event.detail}` : ""}
                      </span>
                    </p>
                    <p className="text-[12px] text-ash">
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
