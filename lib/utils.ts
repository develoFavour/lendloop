import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

/* Dates are stored as UTC-midnight timestamps, so format in UTC too. */
const dateFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

const dateTimeFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "UTC",
});

export function formatDate(timestamp: number): string {
  return dateFormatter.format(new Date(timestamp));
}

export function formatDateTime(timestamp: number): string {
  return dateTimeFormatter.format(new Date(timestamp));
}

export function formatRange(start: number, end: number): string {
  return `${formatDate(start)} – ${formatDate(end)}`;
}

export function toDateInput(timestamp: number): string {
  return new Date(timestamp).toISOString().slice(0, 10);
}

/** Interpret a date input as UTC midnight (matches server-side checks). */
export function fromDateInput(value: string): number {
  return new Date(`${value}T00:00:00.000Z`).getTime();
}

export function daysAgo(timestamp: number): string {
  const days = Math.floor((Date.now() - timestamp) / (24 * 60 * 60 * 1000));
  if (days <= 0) return "today";
  if (days === 1) return "1 day ago";
  return `${days} days ago`;
}

export const CATEGORY_LABELS: Record<string, string> = {
  "power-tools": "Power tools",
  "hand-tools": "Hand tools",
  garden: "Garden",
  kitchen: "Kitchen",
  camping: "Camping",
  other: "Other",
};

export const CATEGORY_OPTIONS = Object.entries(CATEGORY_LABELS).map(
  ([value, label]) => ({ value, label }),
);

export function categoryLabel(category: string): string {
  return CATEGORY_LABELS[category] ?? category;
}

export const CONDITION_LABELS: Record<string, string> = {
  new: "Like new",
  good: "Good",
  fair: "Fair",
  "well-loved": "Well loved",
};

export const CONDITION_OPTIONS = Object.entries(CONDITION_LABELS).map(
  ([value, label]) => ({ value, label }),
);

export function conditionLabel(condition: string): string {
  return CONDITION_LABELS[condition] ?? condition;
}

export const STATUS_LABELS: Record<string, string> = {
  pending: "Pending",
  approved: "Approved",
  declined: "Declined",
  returned: "Returned",
  cancelled: "Cancelled",
};

export function statusLabel(status: string): string {
  return STATUS_LABELS[status] ?? status;
}

/** ConvexError carries structured data; show its message when present. */
export function errorMessage(error: unknown): string {
  if (error && typeof error === "object" && "data" in error) {
    const data = (error as { data?: unknown }).data;
    if (
      data &&
      typeof data === "object" &&
      "message" in data &&
      typeof (data as { message?: unknown }).message === "string"
    ) {
      return (data as { message: string }).message;
    }
  }
  if (error instanceof Error) return error.message;
  return "Something went wrong. Please try again.";
}
