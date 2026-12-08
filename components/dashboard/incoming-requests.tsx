"use client";

import { useMutation } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { ArrowDownToLine, Check, X } from "lucide-react";
import { useState } from "react";
import { api } from "@/convex/_generated/api";
import { LoanActivity } from "@/components/dashboard/loan-activity";
import { useToast } from "@/components/toast";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  LoadingBlock,
  Spinner,
  statusTone,
} from "@/components/ui";
import { errorMessage, formatRange, statusLabel } from "@/lib/utils";

type IncomingRequest = FunctionReturnType<
  typeof api.requests.listIncoming
>[number];

export function IncomingRequests({
  requests,
}: {
  requests?: IncomingRequest[];
}) {
  const decide = useMutation(api.requests.decide);
  const markReturned = useMutation(api.requests.markReturned);
  const toast = useToast();
  const [busyId, setBusyId] = useState<string | null>(null);

  if (requests === undefined)
    return <LoadingBlock label="Loading incoming requests…" />;

  async function onDecide(
    requestId: IncomingRequest["_id"],
    decision: "approved" | "declined",
  ) {
    setBusyId(requestId);
    try {
      await decide({ requestId, decision });
      toast.push(
        decision === "approved" ? "Request approved." : "Request declined.",
      );
    } catch (cause) {
      toast.push(errorMessage(cause), "error");
    } finally {
      setBusyId(null);
    }
  }

  async function onReturned(requestId: IncomingRequest["_id"]) {
    setBusyId(requestId);
    try {
      await markReturned({ requestId });
      toast.push("Loan closed.");
    } catch (cause) {
      toast.push(errorMessage(cause), "error");
    } finally {
      setBusyId(null);
    }
  }

  if (requests.length === 0) {
    return (
      <EmptyState
        title="Nothing incoming"
        body="Requests for your tools will show up here. You'll also get an email."
      />
    );
  }

  return (
    <ul className="grid gap-4 md:grid-cols-2">
      {requests.map((request) => (
        <li key={request._id}>
          <Card className="p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="truncate text-[18px] leading-[1.3] font-normal tracking-[-0.01em] text-ink">
                  {request.toolName}
                </h3>
                <p className="mt-1 text-[13px] text-ash">
                  From {request.borrowerName} ·{" "}
                  {formatRange(request.startDate, request.endDate)}
                </p>
                {request.borrowerTrusted ? (
                  <Badge tone="blue" className="mt-2">
                    Trusted lender
                  </Badge>
                ) : null}
              </div>
              <Badge tone={statusTone(request.status)}>
                {statusLabel(request.status)}
              </Badge>
            </div>

            {(request.status === "pending" || request.status === "approved") ? (
              <div className="mt-4 flex flex-wrap justify-end gap-2 border-t border-hairline pt-4">
                {request.status === "pending" ? (
                  <>
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={busyId === request._id}
                      onClick={() => onDecide(request._id, "declined")}
                    >
                      <X className="size-3.5" /> Decline
                    </Button>
                    <Button
                      size="sm"
                      disabled={busyId === request._id}
                      onClick={() => onDecide(request._id, "approved")}
                    >
                      {busyId === request._id ? (
                        <Spinner />
                      ) : (
                        <Check className="size-3.5" />
                      )}
                      Approve
                    </Button>
                  </>
                ) : null}
                {request.status === "approved" ? (
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={busyId === request._id}
                    onClick={() => onReturned(request._id)}
                  >
                    {busyId === request._id ? (
                      <Spinner />
                    ) : (
                      <ArrowDownToLine className="size-3.5" />
                    )}
                    Mark returned
                  </Button>
                ) : null}
              </div>
            ) : null}

            <LoanActivity requestId={request._id} />
          </Card>
        </li>
      ))}
    </ul>
  );
}
