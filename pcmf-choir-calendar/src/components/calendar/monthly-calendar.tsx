"use client";

import { Plus } from "lucide-react";
import { useApp } from "@/components/providers/app-provider";
import { EventChip } from "@/components/calendar/event-chip";
import { formatDisplayDate, monthGrid, WEEKDAY_LABELS } from "@/lib/dates";
import { cn } from "@/lib/utils";
import type { EventCategory, EventOccurrence } from "@/types";

interface MonthlyCalendarProps {
  year: number;
  month: number;
  selectedDate: string;
  onSelectDate: (date: string) => void;
  occurrences: EventOccurrence[];
  categories: EventCategory[];
}

export function MonthlyCalendar({ year, month, selectedDate, onSelectDate, occurrences, categories }: MonthlyCalendarProps) {
  const { permissions, openQuickAdd } = useApp();
  const cells = monthGrid(year, month);
  const byDate = new Map<string, EventOccurrence[]>();
  for (const occurrence of occurrences) {
    const list = byDate.get(occurrence.date) ?? [];
    list.push(occurrence);
    byDate.set(occurrence.date, list);
  }

  return (
    <div className="panel overflow-hidden bg-surface" data-no-print>
      <div className="grid grid-cols-7 border-b border-line bg-surface-subtle">
        {WEEKDAY_LABELS.map((day) => (
          <div key={day} className="px-1 py-2.5 text-center text-[10px] font-semibold uppercase tracking-[0.14em] text-muted sm:text-[11px]">
            <span className="hidden sm:inline">{day}</span><span className="sm:hidden">{day.slice(0, 1)}</span>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {cells.map((cell) => {
          const items = byDate.get(cell.key) ?? [];
          const isSelected = cell.key === selectedDate;
          return (
            <div
              key={cell.key}
              className={cn(
                "group relative min-w-0 border-b border-r border-line p-0.5 sm:min-h-[124px] sm:p-1.5",
                !cell.inMonth && "bg-surface-subtle/60",
                isSelected && "bg-accent-soft/30",
              )}
            >
              <button
                type="button"
                onClick={() => onSelectDate(cell.key)}
                aria-label={`${formatDisplayDate(cell.key, "EEEE d MMMM yyyy")}${items.length ? `, ${items.length} event${items.length === 1 ? "" : "s"}` : ", no events"}`}
                aria-pressed={isSelected}
                className="flex h-10 w-10 max-w-full items-center justify-center rounded-lg text-[13px] font-semibold tabular-nums transition-colors sm:h-11 sm:w-11"
              >
                <span
                  className={cn(
                    "flex h-8 w-8 items-center justify-center rounded-full",
                    cell.isToday && !isSelected && "bg-accent-soft text-accent-text ring-1 ring-accent",
                    isSelected && "bg-accent text-on-accent",
                    !cell.inMonth && !cell.isToday && !isSelected && "text-faint",
                    cell.inMonth && !cell.isToday && !isSelected && "text-ink hover:bg-surface-muted",
                  )}
                >
                  {cell.date.getDate()}
                </span>
              </button>
              <div className="mt-0.5 space-y-0.5 sm:mt-1 sm:space-y-1">
                {items.slice(0, 2).map((occurrence) => (
                  <EventChip key={occurrence.occurrenceId} occurrence={occurrence} categories={categories} compact showTime={false} />
                ))}
                {items.length > 2 ? (
                  <button
                    type="button"
                    onClick={() => onSelectDate(cell.key)}
                    aria-label={`Show all ${items.length} events on ${formatDisplayDate(cell.key, "d MMMM")}`}
                    className="flex min-h-11 w-full items-center rounded px-1 text-left text-[10px] font-semibold text-accent-text hover:bg-accent-soft"
                  >
                    +{items.length - 2} more
                  </button>
                ) : null}
              </div>
              {permissions.canManageEvents ? (
                <button
                  type="button"
                  onClick={() => openQuickAdd(cell.key)}
                  aria-label={`Add event on ${formatDisplayDate(cell.key, "EEEE d MMMM yyyy")}`}
                  className="show-on-touch absolute bottom-1 right-1 flex h-11 w-11 items-center justify-center rounded-lg border border-line bg-surface text-muted opacity-0 transition-colors hover:border-line-strong hover:text-accent-text focus-visible:opacity-100 group-hover:opacity-100 group-focus-within:opacity-100"
                >
                  <Plus size={15} aria-hidden="true" />
                </button>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}
