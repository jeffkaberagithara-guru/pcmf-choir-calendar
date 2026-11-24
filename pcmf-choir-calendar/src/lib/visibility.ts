import type { ChoirEvent } from "@/types";

export function visibleEvents<T extends Pick<ChoirEvent, "visibility">>(
  events: T[],
  canViewPrivate: boolean,
): T[] {
  return canViewPrivate ? events : events.filter((event) => event.visibility !== "private");
}
