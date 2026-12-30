import { startOfMonth } from "date-fns";

/** Documents the free plan allows each calendar month ("3 documents a month" on the pricing page). */
export const FREE_DOCUMENTS_PER_MONTH = 3;

/** Start of the current month as an ISO string, for filtering on created_at. */
export function monthStart(now: Date = new Date()): string {
  return startOfMonth(now).toISOString();
}
