// Live API reject reasons are snake_case codes; the UI uses human labels.

import type { RejectReason } from "@/lib/api/types";
import { REJECT_REASONS } from "@/lib/api/types";

const LABEL_TO_CODE: Record<RejectReason, string> = {
  "Already a stop": "already_a_stop",
  "Not a public place": "not_public",
  "Not enough info": "not_enough_info",
  "Permanently closed": "permanently_closed",
};

const CODE_TO_LABEL: Record<string, RejectReason> = Object.fromEntries(
  Object.entries(LABEL_TO_CODE).map(([label, code]) => [code, label as RejectReason]),
) as Record<string, RejectReason>;

/** App label → wire `reason` for POST /admin/suggestions/:id/reject. */
export function toApiRejectReason(label: RejectReason): string {
  return LABEL_TO_CODE[label];
}

/** Wire code or legacy label → app RejectReason. */
export function fromApiRejectReason(value: string | null): RejectReason | null {
  if (!value) return null;
  if ((REJECT_REASONS as readonly string[]).includes(value)) return value as RejectReason;
  return CODE_TO_LABEL[value] ?? null;
}
