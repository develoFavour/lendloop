"use client";

import { X } from "lucide-react";
import {
  type ButtonHTMLAttributes,
  type HTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
  useEffect,
} from "react";
import { cn } from "@/lib/utils";

/* ----------------------------- Button ----------------------------- */

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
type ButtonSize = "sm" | "md";

const buttonVariants: Record<ButtonVariant, string> = {
  primary:
    "bg-highlighter text-ink hover:bg-[#d7e51a] disabled:opacity-45",
  secondary:
    "border border-ink bg-transparent text-ink hover:bg-bone disabled:opacity-45",
  ghost: "bg-transparent text-ink hover:bg-bone disabled:opacity-45",
  danger:
    "border border-danger/40 bg-paper text-danger hover:bg-danger-soft disabled:opacity-45",
};

const buttonSizes: Record<ButtonSize, string> = {
  sm: "h-9 px-3 text-[13px]",
  md: "h-11 px-5 text-[14px]",
};

export function Button({
  variant = "primary",
  size = "md",
  className,
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
}) {
  return (
    <button
      type={type}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-[6px] font-normal transition-colors duration-300 ease-out disabled:cursor-not-allowed",
        buttonVariants[variant],
        buttonSizes[size],
        className,
      )}
      {...props}
    />
  );
}

/* ------------------------------ Card ------------------------------ */

export function Card({
  className,
  children,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "rounded-[16px] border border-hairline bg-paper",
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}

/* ----------------------------- Badge ----------------------------- */

type BadgeTone = "neutral" | "green" | "amber" | "red" | "blue";

const badgeTones: Record<BadgeTone, string> = {
  neutral: "border border-hairline bg-bone text-ash",
  green: "bg-highlighter text-ink",
  amber: "border border-hairline bg-bone text-ink",
  red: "border border-danger/25 bg-danger-soft text-danger",
  blue: "bg-obsidian text-paper",
};

export function Badge({
  tone = "neutral",
  className,
  children,
}: {
  tone?: BadgeTone;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-[6px] px-2 py-0.5 text-[11px] uppercase tracking-[0.04em] font-normal",
        badgeTones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function statusTone(status: string): BadgeTone {
  switch (status) {
    case "approved":
    case "returned":
      return "green";
    case "pending":
      return "amber";
    case "declined":
    case "cancelled":
      return "red";
    default:
      return "neutral";
  }
}

/* --------------------------- Form fields -------------------------- */

export function Label({
  htmlFor,
  children,
  className,
}: {
  htmlFor?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label
      htmlFor={htmlFor}
      className={cn(
        "mb-1.5 block text-[13px] font-normal text-ink",
        className,
      )}
    >
      {children}
    </label>
  );
}

const fieldStyles =
  "w-full rounded-[10px] border border-hairline bg-paper px-3.5 py-2 text-[14px] text-ink placeholder:text-ash transition-colors duration-300 ease-out focus:border-ink focus:outline-none disabled:opacity-60";

export function Input({
  className,
  ...props
}: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(fieldStyles, "h-11", className)} {...props} />;
}

export function Textarea({
  className,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea className={cn(fieldStyles, "min-h-24 py-2.5", className)} {...props} />
  );
}

export function Select({
  className,
  children,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={cn(fieldStyles, "h-11", className)} {...props}>
      {children}
    </select>
  );
}

export function FieldError({ children }: { children?: ReactNode }) {
  if (!children) return null;
  return <p className="mt-1.5 text-[13px] text-danger">{children}</p>;
}

/* ----------------------------- Dialog ---------------------------- */

export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4">
      <button
        type="button"
        aria-label="Close dialog"
        className="absolute inset-0 cursor-default bg-ink/40 backdrop-blur-[8px]"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="relative z-10 max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-[16px] border border-hairline bg-paper p-6 sm:rounded-[16px]"
      >
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <h2 className="text-[20px] leading-[1.3] font-normal tracking-[-0.01em] text-ink">
              {title}
            </h2>
            {description ? (
              <p className="mt-1 text-[14px] text-ash">{description}</p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-[6px] p-1.5 text-ash transition-colors duration-300 ease-out hover:bg-bone hover:text-ink"
            aria-label="Close"
          >
            <X className="size-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

/* ------------------------------ Tabs ----------------------------- */

export function Tabs<T extends string>({
  value,
  onChange,
  items,
}: {
  value: T;
  onChange: (value: T) => void;
  items: { value: T; label: string; count?: number }[];
}) {
  return (
    <div
      role="tablist"
      aria-label="Dashboard sections"
      className="inline-flex flex-wrap gap-1 rounded-[12px] border border-hairline bg-paper p-1"
    >
      {items.map((item) => {
        const selected = item.value === value;
        return (
          <button
            key={item.value}
            role="tab"
            type="button"
            aria-selected={selected}
            onClick={() => onChange(item.value)}
            className={cn(
              "inline-flex items-center gap-2 rounded-[6px] px-3.5 py-2 text-[14px] font-normal transition-colors duration-300 ease-out",
              selected
                ? "bg-highlighter text-ink"
                : "text-ash hover:bg-bone hover:text-ink",
            )}
          >
            {item.label}
            {typeof item.count === "number" && item.count > 0 ? (
              <span
                className={cn(
                  "rounded-[6px] px-1.5 py-0.5 text-[11px]",
                  selected
                    ? "bg-ink text-paper"
                    : "bg-bone text-ink",
                )}
              >
                {item.count}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

/* --------------------------- Misc states -------------------------- */

export function Spinner({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      className={cn("size-4 animate-spin", className)}
      viewBox="0 0 24 24"
      fill="none"
    >
      <circle
        className="opacity-25"
        cx="12"
        cy="12"
        r="10"
        stroke="currentColor"
        strokeWidth="3"
      />
      <path
        className="opacity-75"
        fill="currentColor"
        d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"
      />
    </svg>
  );
}

export function EmptyState({
  title,
  body,
  action,
}: {
  title: string;
  body: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-start justify-center rounded-[16px] border border-hairline bg-paper px-6 py-10">
      <p className="text-[16px] font-normal text-ink">{title}</p>
      <p className="mt-1 max-w-md text-[14px] text-ash">{body}</p>
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

export function LoadingBlock({ label = "Loading…" }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2.5 py-16 text-[14px] text-ash">
      <Spinner /> {label}
    </div>
  );
}
