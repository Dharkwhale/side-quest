// Admin building blocks: flat surfaces, 1 px borders, 8–12 px corners.
// Category colours appear only in CategoryTag, never as chrome.

import type { ReactNode } from "react";
import { categoryVars } from "@/components/candy/vars";
import { CATEGORIES, type Category } from "@/lib/tokens";

const BUTTON_BASE =
  "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-admin-sm px-4 pt-0.5 text-base font-semibold whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-50";

/** Button styles; use on <button> and <Link>. */
export const adminButton = {
  primary: `${BUTTON_BASE} bg-admin-primary text-admin-on-primary hover:bg-admin-hover`,
  approve: `${BUTTON_BASE} bg-admin-approve text-admin-on-primary hover:brightness-95`,
  reject: `${BUTTON_BASE} bg-admin-reject text-admin-on-primary hover:brightness-95`,
  secondary: `${BUTTON_BASE} border border-admin-border bg-admin-surface text-admin-text hover:bg-admin-subtle`,
  /** Toggles: pair with aria-pressed. */
  toggle: `${BUTTON_BASE} min-h-9 tap-target border border-admin-border bg-admin-surface px-3 text-sm text-admin-text hover:bg-admin-subtle aria-pressed:border-admin-primary aria-pressed:bg-admin-primary aria-pressed:text-admin-on-primary`,
  /** Compact row actions inside tables. */
  small: `${BUTTON_BASE} min-h-9 tap-target border border-admin-border bg-admin-surface px-3 text-sm text-admin-text hover:bg-admin-subtle`,
} as const;

/** Text fields and selects: 16 px so iOS doesn't zoom. */
export const adminField =
  "block min-h-11 w-full rounded-admin-sm border border-admin-border bg-admin-surface px-3 pt-1 text-base text-admin-text placeholder:text-admin-muted read-only:bg-admin-subtle disabled:bg-admin-subtle aria-invalid:border-admin-reject";

export const adminLabel = "mb-1 block text-sm font-semibold text-admin-text";

/** Drawer form shell — matches StopEditor: scroll body + sticky footer. */
export const adminForm = "flex min-h-0 flex-1 flex-col";
export const adminFormBody = "flex flex-1 flex-col gap-4 overflow-y-auto px-4 py-4";
export const adminFormFooter =
  "flex flex-none flex-wrap justify-end gap-2 border-t border-admin-border px-4 pt-3 pb-[calc(12px+env(safe-area-inset-bottom,0px))]";
export const adminFormError = "text-sm font-semibold text-admin-reject";

/** Label + control block used inside adminFormBody (gap-4 spaces these). */
export function AdminField({
  label,
  htmlFor,
  children,
}: {
  label: string;
  htmlFor: string;
  children: ReactNode;
}) {
  return (
    <div>
      <label htmlFor={htmlFor} className={adminLabel}>
        {label}
      </label>
      {children}
    </div>
  );
}

// relative: contains sr-only (absolute) labels inside scrolling tables.
export const adminCard = "relative rounded-admin border border-admin-border bg-admin-surface";

/** Table cells: dense, with a hairline between rows. */
export const adminTable = {
  table: "w-full min-w-160 border-collapse text-left text-sm",
  th: "border-b border-admin-border px-3 pt-2.5 pb-2 text-xs font-bold tracking-wide text-admin-muted uppercase",
  td: "border-b border-admin-border px-3 py-2 align-middle whitespace-nowrap text-admin-text",
} as const;

/** The page title and actions. The mobile top bar already shows the title, so
 *  phones get it for screen readers only. */
export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="sr-only text-3xl font-extrabold text-admin-text lg:not-sr-only">{title}</h1>
        {description && <p className="text-base text-admin-muted">{description}</p>}
      </div>
      {actions}
    </div>
  );
}

/** A category as a small tag: a colour dot and the label. */
export function CategoryTag({ category }: { category: Category }) {
  return (
    <span
      style={categoryVars(category)}
      className="inline-flex items-center gap-1.5 rounded-full border border-admin-border px-2 pt-0.5 text-xs font-semibold whitespace-nowrap text-admin-text"
    >
      <span aria-hidden="true" className="size-2 rounded-full bg-(--c)" />
      {CATEGORIES[category].label}
    </span>
  );
}

/** Empty and error states: a centred message in a card. */
export function StateCard({
  title,
  body,
  action,
  icon,
}: {
  title: string;
  body?: string;
  action?: ReactNode;
  icon?: string;
}) {
  return (
    <div className={`${adminCard} px-6 py-10 text-center`}>
      {icon && (
        <div aria-hidden="true" className="mb-2 text-4xl">
          {icon}
        </div>
      )}
      <h2 className="text-xl font-bold text-admin-text">{title}</h2>
      {body && <p className="mt-1 text-base text-admin-muted">{body}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

/** The error state with Retry, for every admin query. */
export function ErrorCard({ onRetry, what }: { onRetry: () => void; what: string }) {
  return (
    <StateCard
      title={`Couldn’t load ${what}`}
      body="Check your connection and try again."
      action={
        <button type="button" className={adminButton.secondary} onClick={onRetry}>
          Retry
        </button>
      }
    />
  );
}

/** Grey placeholder blocks while a list or table loads. */
export function SkeletonRows({ rows = 4, label }: { rows?: number; label: string }) {
  return (
    <div role="status" aria-label={label} className={`${adminCard} flex flex-col gap-3 p-4`}>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="h-10 animate-pulse rounded-admin-sm bg-admin-subtle motion-reduce:animate-none" />
      ))}
    </div>
  );
}
