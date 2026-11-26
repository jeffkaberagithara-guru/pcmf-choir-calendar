import {
  addDaysToKey, formatDisplayDate, fromDateKey, lastDayOfMonthKey, startOfWeek, toDateKey,
} from "@/lib/dates";

export interface AgendaGroup {
  key: string;
  label: string;
  hint: string;
  from: string;
  to: string;
}

interface AgendaDefinition {
  key: string;
  label: string;
  from: string;
  to: string;
  hint: (from: string, to: string) => string;
}

export function buildAgendaGroups(anchor: string): AgendaGroup[] {
  const parsed = fromDateKey(anchor);
  const tomorrow = addDaysToKey(anchor, 1);
  const weekStart = toDateKey(startOfWeek(parsed));
  const weekEnd = addDaysToKey(weekStart, 6);
  const nextWeekEnd = addDaysToKey(weekEnd, 7);
  const monthEnd = lastDayOfMonthKey(parsed.getFullYear(), parsed.getMonth());

  const definitions: AgendaDefinition[] = [
    {
      key: "today",
      label: "Today",
      from: anchor,
      to: anchor,
      hint: () => formatDisplayDate(anchor, "d MMM yyyy"),
    },
    {
      key: "tomorrow",
      label: "Tomorrow",
      from: tomorrow,
      to: tomorrow,
      hint: () => formatDisplayDate(tomorrow, "d MMM yyyy"),
    },
    {
      key: "week",
      label: "This week",
      from: addDaysToKey(tomorrow, 1),
      to: weekEnd,
      hint: (from, to) => `${formatDisplayDate(from, "d MMM")} – ${formatDisplayDate(to, "d MMM")}`,
    },
    {
      key: "nextWeek",
      label: "Next week",
      from: addDaysToKey(weekEnd, 1),
      to: nextWeekEnd,
      hint: (from, to) => `${formatDisplayDate(from, "d MMM")} – ${formatDisplayDate(to, "d MMM")}`,
    },
    {
      key: "month",
      label: "This month",
      from: addDaysToKey(nextWeekEnd, 1),
      to: monthEnd,
      hint: (_from, to) => formatDisplayDate(to, "MMMM yyyy"),
    },
    {
      key: "upcoming",
      label: "Upcoming",
      from: addDaysToKey(monthEnd, 1),
      to: "9999-12-31",
      hint: (from) => `from ${formatDisplayDate(from, "d MMM yyyy")}`,
    },
  ];

  const groups: AgendaGroup[] = [];
  let cursor = anchor;
  for (const definition of definitions) {
    const from = definition.from > cursor ? definition.from : cursor;
    if (from > definition.to) continue;
    groups.push({
      key: definition.key,
      label: definition.label,
      hint: definition.hint(from, definition.to),
      from,
      to: definition.to,
    });
    cursor = addDaysToKey(definition.to, 1);
  }
  return groups;
}
