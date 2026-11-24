import { addDaysToKey } from "@/lib/dates";
import type { ChoirEvent } from "@/types";

export type ScopedDeleteScope = "this" | "future" | "all";

export function scopedDeleteChange(
  event: ChoirEvent,
  scope: ScopedDeleteScope,
  occurrenceDate: string | null,
): ChoirEvent | null {
  if (scope === "this" && occurrenceDate) {
    return {
      ...event,
      excludedDates: Array.from(new Set([...event.excludedDates, occurrenceDate])).sort(),
    };
  }
  if (scope === "future" && occurrenceDate) {
    return {
      ...event,
      recurrence: {
        ...event.recurrence,
        endDate: addDaysToKey(occurrenceDate, -1),
        count: null,
      },
    };
  }
  return null;
}
