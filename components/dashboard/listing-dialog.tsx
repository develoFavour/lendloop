"use client";

import { useMutation } from "convex/react";
import { useState } from "react";
import { api } from "@/convex/_generated/api";
import type { Doc } from "@/convex/_generated/dataModel";
import { useToast } from "@/components/toast";
import {
  Button,
  Dialog,
  FieldError,
  Input,
  Label,
  Select,
  Spinner,
  Textarea,
} from "@/components/ui";
import {
  CATEGORY_OPTIONS,
  CONDITION_OPTIONS,
  errorMessage,
} from "@/lib/utils";

export function ListingDialog({
  tool,
  onClose,
}: {
  tool?: Doc<"tools">;
  onClose: () => void;
}) {
  const createTool = useMutation(api.tools.create);
  const updateTool = useMutation(api.tools.update);
  const toast = useToast();

  const [name, setName] = useState(tool?.name ?? "");
  const [category, setCategory] = useState<string>(
    tool?.category ?? "power-tools",
  );
  const [condition, setCondition] = useState<string>(tool?.condition ?? "good");
  const [description, setDescription] = useState(tool?.description ?? "");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const editing = Boolean(tool);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (name.trim().length < 2) {
      setError("Give the tool a name (at least 2 characters).");
      return;
    }
    if (!description.trim()) {
      setError("A short description helps neighbors decide.");
      return;
    }
    setSubmitting(true);
    try {
      if (tool) {
        await updateTool({
          toolId: tool._id,
          name,
          category,
          condition,
          description,
        });
        toast.push(`Updated “${name.trim()}”.`);
      } else {
        await createTool({ name, category, condition, description });
        toast.push(`Listed “${name.trim()}”.`);
      }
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
      title={editing ? "Edit listing" : "List a tool"}
      description={
        editing
          ? "Changes are visible on the board immediately."
          : "Only signed-in neighbors can see the board; your name isn’t shown on the public page."
      }
    >
      <form onSubmit={onSubmit} className="space-y-4">
        <div>
          <Label htmlFor="tool-name">Name</Label>
          <Input
            id="tool-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="e.g. Cordless drill"
            maxLength={80}
            required
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="tool-category">Category</Label>
            <Select
              id="tool-category"
              value={category}
              onChange={(event) => setCategory(event.target.value)}
            >
              {CATEGORY_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="tool-condition">Condition</Label>
            <Select
              id="tool-condition"
              value={condition}
              onChange={(event) => setCondition(event.target.value)}
            >
              {CONDITION_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
          </div>
        </div>

        <div>
          <Label htmlFor="tool-description">Description</Label>
          <Textarea
            id="tool-description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="What is it, what shape is it in, anything a borrower should know?"
            maxLength={500}
            required
          />
          <p className="mt-1 text-right text-[12px] text-ash">
            {description.length}/500
          </p>
        </div>

        <FieldError>{error}</FieldError>

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting ? <Spinner /> : null}
            {editing ? "Save changes" : "Publish listing"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
