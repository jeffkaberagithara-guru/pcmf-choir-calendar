"use client";

import { formatDisplayDate, fromDateKey, monthGrid, MONTH_NAMES, todayKey, WEEKDAY_LABELS } from "@/lib/dates";
import { cn } from "@/lib/utils";

interface YearOverviewProps {
  year: number;
  selectedDate: string;
  counts: Map<string, number>;
  onSelectDate: (date: string) => void;
  onSelectMonth: (month: number) => void;
}

export function YearOverview({ year, selectedDate, counts, onSelectDate, onSelectMonth }: YearOverviewProps) {
  const today = todayKey();
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-2 2xl:grid-cols-3">
      {MONTH_NAMES.map((name, month) => {
        const cells = monthGrid(year, month).filter((cell) => cell.inMonth);
        const firstKey = `${year}-${String(month + 1).padStart(2, "0")}-01`;
        const leading = (fromDateKey(firstKey).getDay() + 6) % 7;
        const monthCount = cells.reduce((total, cell) => total + (counts.get(cell.key) ?? 0), 0);
        return (
          <section key={month} className="panel min-w-0 bg-surface p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
              <button
                type="button"
                onClick={() => onSelectMonth(month)}
                aria-label={`${name} ${year} — open month view`}
                className="group flex min-h-11 items-center gap-2 rounded-lg text-left"
              >
                <span className="editorial-title text-lg text-ink transition-colors group-hover:text-accent-text">{name}</span>{" "}
                <span className="text-[11px] text-faint">{year}</span>
              </button>
              <span className="text-[11px] tabular-nums text-muted">{monthCount} {monthCount === 1 ? "event" : "events"}</span>
            </div>
            <div className="grid grid-cols-7 gap-0.5">
              {WEEKDAY_LABELS.map((day) => <span key={`${month}-${day}`} className="text-center text-[9px] font-semibold uppercase text-faint" aria-hidden="true">{day.charAt(0)}</span>)}
              {Array.from({ length: leading }, (_, index) => <span key={`${month}-blank-${index}`} aria-hidden="true" />)}
              {cells.map((cell) => {
                const count = counts.get(cell.key) ?? 0;
                const isSelected = cell.key === selectedDate;
                const isToday = cell.key === today;
                return (
                  <button
                    key={cell.key}
                    type="button"
                    onClick={() => onSelectDate(cell.key)}
                    aria-pressed={isSelected}
                    aria-label={`${formatDisplayDate(cell.key, "EEEE d MMMM yyyy")}, ${count} ${count === 1 ? "event" : "events"}`}
                    className={cn(
                      "relative flex h-11 w-full items-center justify-center rounded-md text-[11px] font-medium tabular-nums transition-colors",
                      isSelected ? "bg-accent text-on-accent" : isToday ? "bg-accent-soft text-accent-text ring-1 ring-accent" : "text-ink hover:bg-surface-muted",
                      count > 0 && !isSelected && "font-semibold",
                    )}
                  >
                    {cell.date.getDate()}
                    {count > 0 ? <span className="absolute bottom-0.5 h-1 w-1 rounded-full bg-current opacity-70" aria-hidden="true" /> : null}
                  </button>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
