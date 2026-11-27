"use client";

import { Printer } from "lucide-react";
import { useApp } from "@/components/providers/app-provider";
import { useAllCategories, useEvents } from "@/hooks/use-choir-data";
import { visibleEvents } from "@/lib/visibility";
import {
  addDaysToKey, addYearsToKey, expandOccurrences, formatDisplayDate, formatTime, fromDateKey, isValidDateKey,
  lastDayOfMonthKey, MONTH_NAMES, monthGrid, quarterMonths, quarterForMonth, startOfWeek,
  toDateKey, todayKey, WEEKDAY_LABELS,
} from "@/lib/dates";
import { canonicalOccurrences } from "@/lib/export";
import { STATUS_LABELS } from "@/lib/permissions";
import { cn } from "@/lib/utils";
import type { EventCategory, EventOccurrence } from "@/types";
import { categoryName } from "@/lib/calendar-style";

export type PrintMode = "month" | "week" | "day" | "quarter" | "year" | "agenda";

interface Props {
  mode: string;
  year?: number;
  month?: number;
  date?: string | null;
}

export function PrintCalendar({ mode, year, month = 0, date }: Props) {
  const { settings, permissions, initialized } = useApp();
  const events = useEvents();
  const categories = useAllCategories();
  const resolvedMode: PrintMode = mode === "quarter" || mode === "week" || mode === "day" || mode === "year" || mode === "agenda" ? mode : "month";
  const today = todayKey();
  const resolvedYear = year ?? (resolvedMode === "day" || resolvedMode === "agenda"
    ? fromDateKey(today).getFullYear()
    : settings.initialYear);
  const resolvedMonth = Math.min(11, Math.max(0, month));
  const resolvedDate = date && isValidDateKey(date)
    ? date
    : `${resolvedYear}-${String(resolvedMonth + 1).padStart(2, "0")}-01`;
  const quarter = quarterForMonth(resolvedMonth);
  const months = resolvedMode === "quarter"
    ? quarterMonths(quarter)
    : resolvedMode === "year"
      ? Array.from({ length: 12 }, (_, index) => index)
      : [resolvedMonth];
  const weekStart = toDateKey(startOfWeek(fromDateKey(resolvedDate)));

  const grid = monthGrid(resolvedYear, resolvedMonth).map((cell) => cell.key);
  const range = getRange(resolvedMode, resolvedYear, months, weekStart, resolvedDate, grid);

  const occurrences = (year !== undefined || initialized)
    ? expandOccurrences(visibleEvents(events, permissions.canViewPrivate), range[0], range[1], { includeMultiDayDates: true })
    : [];

  const agendaOccurrences = canonicalOccurrences(occurrences);
  const byDate = new Map<string, EventOccurrence[]>();
  for (const occurrence of occurrences) {
    const list = byDate.get(occurrence.date) ?? [];
    list.push(occurrence);
    byDate.set(occurrence.date, list);
  }

  const title = resolvedMode === "day"
    ? formatDisplayDate(resolvedDate, settings.dateFormat)
    : resolvedMode === "week"
      ? `${formatDisplayDate(weekStart, "dd MMM")} – ${formatDisplayDate(addDaysToKey(weekStart, 6), settings.dateFormat)}`
      : resolvedMode === "quarter"
        ? `Quarter ${quarter} ${resolvedYear}`
        : resolvedMode === "year"
          ? `Annual calendar ${resolvedYear}`
          : resolvedMode === "agenda"
            ? `Agenda from ${formatDisplayDate(resolvedDate, settings.dateFormat)}`
            : `${MONTH_NAMES[resolvedMonth]} ${resolvedYear}`;

  return (
    <>
      <div className="no-print mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="eyebrow text-caution-text">Print view</p>
          <h1 className="editorial-title mt-2 text-3xl text-ink">{title}</h1>
          <p className="mt-1 text-sm text-muted">Use your browser&apos;s print dialog to save as PDF or print on A4.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => window.print()}><Printer size={16} aria-hidden="true" /> Print</button>
      </div>

      <div className="print-full space-y-8">
        {(resolvedMode === "month" || resolvedMode === "quarter" || resolvedMode === "year") ? months.map((value) => {
          const cells = monthGrid(resolvedYear, value);
          const monthOccurrences = cells.flatMap((cell) => byDate.get(cell.key) ?? []);
          return (
            <section key={value} className="print-break">
              <h2 className="editorial-title mb-3 text-xl text-ink">{MONTH_NAMES[value]} {resolvedYear}</h2>
              <div className="sm:hidden print:hidden">
                <AgendaList occurrences={monthOccurrences} categories={categories} timeFormat={settings.timeFormat} dateFormat={settings.dateFormat} />
              </div>
              <div className="hidden rounded-xl border border-line bg-surface sm:block print:block">
                <div className="grid grid-cols-7 border-b border-line bg-surface-subtle">
                  {WEEKDAY_LABELS.map((day) => (
                    <div key={day} className="px-2 py-1.5 text-center text-[10px] font-bold uppercase tracking-wide text-muted">{day}</div>
                  ))}
                </div>
                <div className="grid grid-cols-7">
                  {cells.map((cell) => {
                    const items = byDate.get(cell.key) ?? [];
                    return (
                      <div
                        key={cell.key}
                        className={cn(
                          "min-h-[72px] min-w-0 border-b border-r border-line p-1 sm:min-h-[104px] sm:p-2",
                          !cell.inMonth && "bg-surface-subtle/60",
                        )}
                      >
                        <span className={cn("text-[11px] font-semibold tabular-nums", cell.inMonth ? "text-ink" : "text-faint")}>{cell.date.getDate()}</span>
                        <ul className="mt-0.5 space-y-0.5">
                          {items.map((occurrence) => (
                            <li key={occurrence.occurrenceId} className="break-words text-[9px] leading-tight text-ink sm:text-[10px]">
                              {!occurrence.event.allDay ? <span className="font-bold">{formatTime(occurrence.event.startTime, settings.timeFormat)} </span> : null}
                              {occurrence.event.title}
                              {occurrence.event.status !== "confirmed" ? <span className="text-faint"> ({STATUS_LABELS[occurrence.event.status]})</span> : null}
                            </li>
                          ))}
                        </ul>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>
          );
        }) : null}

        {(resolvedMode === "week" || resolvedMode === "day" || resolvedMode === "agenda") ? (
          <section className="print-break">
            <p className="eyebrow text-caution-text">{resolvedMode === "day" ? "Order of the day" : resolvedMode === "agenda" ? "Upcoming activities" : "Weekly agenda"}</p>
            <div className="mt-3">
              <AgendaList occurrences={agendaOccurrences} categories={categories} timeFormat={settings.timeFormat} dateFormat={settings.dateFormat} showDate={resolvedMode !== "day"} showCategory={resolvedMode === "agenda"} />
            </div>
          </section>
        ) : null}
      </div>
    </>
  );
}

function getRange(
  mode: PrintMode,
  year: number,
  months: number[],
  weekStart: string,
  date: string,
  grid: string[],
): readonly [string, string] {
  if (mode === "day") return [date, date];
  if (mode === "agenda") return [date, addYearsToKey(date, 1)];
  if (mode === "week") return [weekStart, addDaysToKey(weekStart, 6)];
  if (mode === "year") return [`${year}-01-01`, `${year}-12-31`];
  if (mode === "quarter") {
    const firstMonth = months[0] ?? 0;
    const lastMonth = months[months.length - 1] ?? firstMonth + 2;
    return [
      `${year}-${String(firstMonth + 1).padStart(2, "0")}-01`,
      lastDayOfMonthKey(year, lastMonth),
    ];
  }
  return [grid[0] ?? `${year}-${String(months[0]! + 1).padStart(2, "0")}-01`, grid[grid.length - 1] ?? `${year}-12-31`];
}

function AgendaList({
  occurrences,
  categories,
  timeFormat,
  dateFormat,
  showDate = false,
  showCategory = false,
}: {
  occurrences: EventOccurrence[];
  categories: EventCategory[];
  timeFormat: "24h" | "12h";
  dateFormat: string;
  showDate?: boolean;
  showCategory?: boolean;
}) {
  if (occurrences.length === 0) {
    return <p className="rounded-lg border border-line bg-surface-subtle p-4 text-sm text-muted">Nothing scheduled for this period.</p>;
  }
  return (
    <ul className="divide-y divide-line rounded-xl border border-line bg-surface">
      {occurrences.map((occurrence) => (
        <li key={occurrence.occurrenceId} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 p-3 text-sm">
          <span className="w-24 shrink-0 text-xs font-semibold tabular-nums text-muted">
            {showDate ? formatDisplayDate(occurrence.date, dateFormat) : (occurrence.event.allDay ? "All day" : formatTime(occurrence.event.startTime, timeFormat))}
          </span>
          <span className="min-w-0 flex-1 font-semibold text-ink">{occurrence.event.title}</span>
          {showCategory ? <span className="text-xs text-faint">{categoryName(occurrence.event.categoryId, categories)}</span> : null}
          {occurrence.event.location ? <span className="text-xs text-muted">{occurrence.event.location}</span> : null}
          {occurrence.event.status !== "confirmed" ? <span className="text-xs text-faint">{STATUS_LABELS[occurrence.event.status]}</span> : null}
        </li>
      ))}
    </ul>
  );
}
