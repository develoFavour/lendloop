"use client";

import { useMutation } from "convex/react";
import { useState } from "react";
import { api } from "@/convex/_generated/api";
import type { BrowseTool } from "@/components/dashboard/browse-tools";
import { useToast } from "@/components/toast";
import {
  Button,
  Dialog,
  FieldError,
  Input,
  Label,
  Spinner,
} from "@/components/ui";
import {
  errorMessage,
  formatRange,
  fromDateInput,
  toDateInput,
} from "@/lib/utils";

const DAY_MS = 24 * 60 * 60 * 1000;

export function RequestDialog({
  tool,
  onClose,
}: {
  tool: BrowseTool;
  onClose: () => void;
}) {
  const createRequest = useMutation(api.requests.create);
  const toast = useToast();

  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const [start, setStart] = useState(toDateInput(today.getTime()));
  const [end, setEnd] = useState(toDateInput(today.getTime() + 3 * DAY_MS));
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (!start || !end) {
      setError("Pick both dates.");
      return;
    }
    const startDate = fromDateInput(start);
    const endDate = fromDateInput(end);
    if (endDate < startDate) {
      setError("The end date must be after the start date.");
      return;
    }
    if (endDate - startDate > 60 * DAY_MS) {
      setError("Loans can be at most 60 days.");
      return;
    }
    setSubmitting(true);
    try {
      await createRequest({ toolId: tool._id, startDate, endDate });
      toast.push(
        `Request sent for ${formatRange(startDate, endDate)}. You'll get an email when it's answered.`,
      );
      onClose();
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={`Request ${tool.name}`}
      description={`From ${tool.ownerName}. Pick the dates you need it.`}
    >
      <form onSubmit={onSubmit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="request-start">Start date</Label>
            <Input
              id="request-start"
              type="date"
              value={start}
              min={toDateInput(today.getTime())}
              onChange={(event) => setStart(event.target.value)}
              required
            />
          </div>
          <div>
            <Label htmlFor="request-end">End date</Label>
            <Input
              id="request-end"
              type="date"
              value={end}
              min={start}
              onChange={(event) => setEnd(event.target.value)}
              required
            />
          </div>
        </div>

        <p className="rounded-[12px] bg-bone px-3.5 py-2.5 text-[13px] text-ash">
          Requests that overlap an already-approved loan are blocked
          automatically.
        </p>

        <FieldError>{error}</FieldError>

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting ? <Spinner /> : null}
            Send request
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
