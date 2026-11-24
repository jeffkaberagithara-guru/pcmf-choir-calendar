"use client";

import { Plus } from "lucide-react";
import { useApp } from "@/components/providers/app-provider";
import { EventChip } from "@/components/calendar/event-chip";
import { monthGrid, WEEKDAY_LABELS } from "@/lib/dates";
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
    <div className="panel overflow-hidden" data-no-print>
      <div className="grid grid-cols-7 border-b border-line bg-surface-2/50">
        {WEEKDAY_LABELS.map((day) => (
          <div key={day} className="px-2 py-2.5 text-center text-[10px] font-bold uppercase tracking-[0.12em] text-muted sm:px-3 sm:text-[11px]">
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
                "group relative min-h-[84px] border-b border-r border-line p-1 transition-colors sm:min-h-[116px] sm:p-2",
                !cell.inMonth && "bg-surface-2/25",
                isSelected && "bg-brand-soft/70",
              )}
            >
              <button
                type="button"
                onClick={() => onSelectDate(cell.key)}
                aria-label={`${cell.date.toDateString()}${items.length ? `, ${items.length} event${items.length === 1 ? "" : "s"}` : ", no events"}`}
                aria-pressed={isSelected}
                className="flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold tabular-nums transition-colors sm:h-8 sm:w-8 sm:text-[13px]"
              >
                <span className={cn(
                  "flex h-7 w-7 items-center justify-center rounded-full",
                  cell.isToday && !isSelected && "bg-brand text-bg",
                  isSelected && "bg-brand text-bg ring-2 ring-gold ring-offset-2 ring-offset-surface",
                  !cell.inMonth && !cell.isToday && !isSelected && "text-faint",
                  cell.inMonth && !cell.isToday && !isSelected && "text-ink",
                )}>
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
                    className="block w-full truncate rounded px-1 py-0.5 text-left text-[10px] font-semibold text-muted hover:bg-surface-2"
                  >
                    +{items.length - 2} more
                  </button>
                ) : null}
              </div>
              {permissions.canManageEvents ? (
                <button
                  type="button"
                  onClick={() => openQuickAdd(cell.key)}
                  aria-label={`Add event on ${cell.date.toDateString()}`}
                  className="absolute bottom-1.5 right-1.5 hidden h-7 w-7 items-center justify-center rounded-lg border border-line bg-surface text-muted shadow-sm hover:border-brand hover:text-brand-text group-hover:flex sm:h-8 sm:w-8"
                >
                  <Plus size={14} aria-hidden="true" />
                </button>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}
