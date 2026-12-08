"use client";

import { useMutation } from "convex/react";
import type { FunctionReturnType } from "convex/server";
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

type MyRequest = FunctionReturnType<typeof api.requests.listMine>[number];

export function MyRequests({ requests }: { requests?: MyRequest[] }) {
  const cancel = useMutation(api.requests.cancel);
  const toast = useToast();
  const [busyId, setBusyId] = useState<string | null>(null);

  if (requests === undefined)
    return <LoadingBlock label="Loading your requests…" />;

  async function onCancel(requestId: MyRequest["_id"]) {
    setBusyId(requestId);
    try {
      await cancel({ requestId });
      toast.push("Request cancelled.");
    } catch (cause) {
      toast.push(errorMessage(cause), "error");
    } finally {
      setBusyId(null);
    }
  }

  if (requests.length === 0) {
    return (
      <EmptyState
        title="No requests yet"
        body="Find something on the Browse tab and request it for your dates."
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
                  From {request.lenderName} ·{" "}
                  {formatRange(request.startDate, request.endDate)}
                </p>
              </div>
              <Badge tone={statusTone(request.status)}>
                {statusLabel(request.status)}
              </Badge>
            </div>

            {request.status === "pending" ? (
              <div className="mt-4 flex justify-end border-t border-hairline pt-4">
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={busyId === request._id}
                  onClick={() => onCancel(request._id)}
                >
                  {busyId === request._id ? <Spinner /> : null}
                  Cancel request
                </Button>
              </div>
            ) : null}

            <LoanActivity requestId={request._id} />
          </Card>
        </li>
      ))}
    </ul>
  );
}
