"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Download, FileSpreadsheet, Plus, Printer, TriangleAlert } from "lucide-react";
import { useApp } from "@/components/providers/app-provider";
import { useAllCategories, useEvents } from "@/hooks/use-choir-data";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { Field, SelectInput } from "@/components/ui/field";
import { exportEventsCsv, exportEventsIcs } from "@/lib/export";
import { categoryAccent, categoryName, STATUS_TONES } from "@/lib/calendar-style";
import {
  addYearsToKey, eventHorizonEnd, expandOccurrences, formatDisplayDate, formatTime,
  INITIAL_YEAR, MAX_YEAR, MIN_YEAR, MONTH_NAMES, occurrenceConflicts, occurrenceSlotDate,
  quarterMonths, todayKey,
} from "@/lib/dates";
import { STATUS_LABELS } from "@/lib/permissions";
import { cn } from "@/lib/utils";
import { visibleEvents } from "@/lib/visibility";

export function QuarterlyPlanner() {
  const { permissions, settings, openQuickAdd, toast, initialized, resolvedTheme } = useApp();
  const allEvents = useEvents();
  const events = useMemo(
    () => visibleEvents(allEvents, permissions.canViewPrivate),
    [allEvents, permissions.canViewPrivate],
  );
  const categories = useAllCategories();
  const [year, setYear] = useState(() => settings.initialYear || INITIAL_YEAR);
  const [yearManuallySet, setYearManuallySet] = useState(false);
  const [quarter, setQuarter] = useState(1);

  const allRange = useMemo(() => {
    const today = todayKey();
    const fallbackEnd = addYearsToKey(today, 5);
    const first = events.reduce((min, event) => (event.startDate < min ? event.startDate : min), today);
    const last = events.reduce((max, event) => {
      const bound = eventHorizonEnd(event, fallbackEnd);
      return bound > max ? bound : max;
    }, fallbackEnd);
    const upper = last > `${MAX_YEAR}-12-31` ? `${MAX_YEAR}-12-31` : last;
    const lower = first < `${MIN_YEAR}-01-01` ? `${MIN_YEAR}-01-01` : first;
    return [lower <= upper ? lower : upper, upper] as const;
  }, [events]);

  const years = useMemo(() => {
    const values = expandOccurrences(events, allRange[0], allRange[1])
      .map((occurrence) => Number(occurrence.date.slice(0, 4)))
      .filter((value) => Number.isFinite(value) && value >= MIN_YEAR && value <= MAX_YEAR);
    values.push(INITIAL_YEAR, settings.initialYear);
    return Array.from(new Set(values)).sort((a, b) => b - a);
  }, [events, allRange, settings.initialYear]);

  useEffect(() => {
    if (!initialized || yearManuallySet) return;
    setYear(settings.initialYear);
  }, [initialized, settings.initialYear, yearManuallySet]);

  useEffect(() => {
    if (!initialized || yearManuallySet || years.includes(year)) return;
    setYear(years[0] ?? settings.initialYear);
  }, [initialized, years, year, yearManuallySet, settings.initialYear]);

  const months = useMemo(() => quarterMonths(quarter as 1 | 2 | 3 | 4), [quarter]);

  const occurrences = useMemo(
    () => expandOccurrences(events, `${year}-01-01`, `${year}-12-31`, { includeMultiDayDates: true }),
    [events, year],
  );
  const quarterOccurrences = useMemo(() => {
    const prefixes = months.map((month) => `${year}-${String(month + 1).padStart(2, "0")}`);
    return occurrences.filter((occurrence) => prefixes.includes(occurrence.date.slice(0, 7)));
  }, [occurrences, months, year]);

  const conflictCount = useMemo(() => {
    let count = 0;
    const seen = new Set<string>();
    for (let index = 0; index < quarterOccurrences.length; index++) {
      for (let other = index + 1; other < quarterOccurrences.length; other++) {
        const first = quarterOccurrences[index]!;
        const second = quarterOccurrences[other]!;
        const key = [first.occurrenceId.split("#")[0], second.occurrenceId.split("#")[0]].sort().join("|");
        if (seen.has(key)) continue;
        if (occurrenceConflicts(first, second)) {
          seen.add(key);
          count++;
        }
      }
    }
    return count;
  }, [quarterOccurrences]);

  const confirmed = quarterOccurrences.filter(({ event }) => event.status === "confirmed").length;
  const printParams = new URLSearchParams({
    mode: "quarter",
    year: String(year),
    month: String((quarter - 1) * 3),
  });

  return (
    <>
      <PageHeader
        eyebrow="Looking ahead"
        title="Quarterly Planner"
        description="A broad view of the choir's programme, one quarter at a time. Use it to spot gaps, clashes, and activities awaiting confirmation."
        actions={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => {
              exportEventsCsv(quarterOccurrences, categories, `pcmf-quarter-${year}-q${quarter}.csv`);
              toast("Quarter exported as CSV", "success");
            }} aria-label="Export quarter as CSV"><FileSpreadsheet size={16} aria-hidden="true" /><span className="hidden sm:inline">CSV</span></button>
            <button type="button" className="btn btn-secondary" onClick={() => {
              exportEventsIcs(quarterOccurrences, categories, `pcmf-quarter-${year}-q${quarter}.ics`);
              toast("Quarter exported as iCalendar", "success");
            }} aria-label="Export quarter as iCalendar"><Download size={16} aria-hidden="true" /><span className="hidden sm:inline">.ics</span></button>
            <Link href={`/print?${printParams.toString()}`} className="btn btn-secondary" target="_blank" rel="noopener noreferrer" aria-label="Print quarterly planner"><Printer size={16} aria-hidden="true" /><span className="hidden sm:inline">Print</span></Link>
          </>
        }
      />

      <div className="mb-6 flex flex-wrap items-end gap-4">
        <Field label="Planning year" htmlFor="planner-year" className="w-36">
          <SelectInput id="planner-year" value={year} onChange={(change) => {
            setYearManuallySet(true);
            setYear(Number(change.target.value));
          }}>
            {years.map((value) => <option key={value} value={value}>{value}</option>)}
          </SelectInput>
        </Field>
        <div className="flex flex-1 flex-wrap gap-2" role="group" aria-label="Quarter">
          {[1, 2, 3, 4].map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setQuarter(value)}
              aria-pressed={quarter === value}
              className={cn("btn btn-sm", quarter === value ? "btn-primary" : "btn-secondary")}
            >
              Quarter {value}
            </button>
          ))}
        </div>
      </div>

      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <div className="panel bg-surface p-5"><p className="eyebrow text-caution-text">Activities</p><p className="editorial-title mt-2 text-3xl text-ink">{quarterOccurrences.length}</p></div>
        <div className="panel bg-surface p-5"><p className="eyebrow text-caution-text">Confirmed</p><p className="editorial-title mt-2 text-3xl text-ink">{confirmed}</p></div>
        <div className="panel bg-surface p-5">
          <p className="eyebrow text-caution-text">Scheduling clashes</p>
          <p className={cn("editorial-title mt-2 flex items-center gap-2 text-3xl", conflictCount > 0 ? "text-critical" : "text-ink")}>
            {conflictCount > 0 ? <TriangleAlert size={20} aria-hidden="true" /> : null}{conflictCount}
          </p>
        </div>
      </div>

      {quarterOccurrences.length === 0 ? (
        <div className="panel bg-surface">
          <EmptyState
            title="Nothing planned this quarter"
            description="Use the annual calendar to add activities, then return here to see the wider picture."
            action={permissions.canManageEvents ? (
              <button type="button" className="btn btn-primary btn-sm" onClick={() => openQuickAdd(`${year}-${String(months[0]! + 1).padStart(2, "0")}-01`)}>
                <Plus size={15} aria-hidden="true" /> Add Event
              </button>
            ) : undefined}
          />
        </div>
      ) : (
        <div className="grid gap-5 xl:grid-cols-3">
          {months.map((month) => {
            const items = quarterOccurrences.filter((occurrence) => Number(occurrence.date.slice(5, 7)) === month + 1);
            return (
              <section key={month} className="panel flex flex-col overflow-hidden bg-surface">
                <div className="flex items-center justify-between gap-3 border-b border-line bg-surface-subtle px-5 py-4">
                  <h2 className="editorial-title text-xl text-ink">{MONTH_NAMES[month]} {year}</h2>
                  <span className="text-xs text-faint">{items.length}</span>
                </div>
                <div className="flex-1 p-4">
                  {items.length === 0 ? (
                    <p className="py-8 text-center text-xs text-faint">No activities scheduled.</p>
                  ) : (
                    <ul className="space-y-2">
                      {items.map((occurrence) => (
                        <li key={occurrence.occurrenceId} className="print-break rounded-xl border border-line p-3 transition-colors hover:bg-surface-subtle/60">
                          <div className="flex items-start justify-between gap-2">
                            <Link href={`/events/${occurrence.event.id}?date=${occurrenceSlotDate(occurrence.occurrenceId, occurrence.date)}`} className="min-w-0 flex-1 text-sm font-semibold text-ink hover:text-accent-text">
                              <span className="block break-words">{occurrence.event.title}</span>
                            </Link>
                            <span className={cn("chip shrink-0", STATUS_TONES[occurrence.event.status])}>{STATUS_LABELS[occurrence.event.status]}</span>
                          </div>
                          <p className="mt-1 flex items-center gap-1.5 text-xs text-muted">
                            <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: categoryAccent(occurrence.event.categoryId, categories, resolvedTheme) }} aria-hidden="true" />
                            {categoryName(occurrence.event.categoryId, categories)}
                          </p>
                          <p className="mt-1 text-xs text-muted">
                            {formatDisplayDate(occurrence.date, "EEE dd MMM")}
                            {occurrence.event.allDay ? " · All day" : ` · ${formatTime(occurrence.event.startTime, settings.timeFormat)}`}
                            {occurrence.event.location ? ` · ${occurrence.event.location}` : ""}
                          </p>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                {permissions.canManageEvents ? (
                  <div className="border-t border-line px-4 py-3">
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm w-full"
                      onClick={() => openQuickAdd(`${year}-${String(month + 1).padStart(2, "0")}-01`)}
                    ><Plus size={15} aria-hidden="true" /> Add to {MONTH_NAMES[month]}</button>
                  </div>
                ) : null}
              </section>
            );
          })}
        </div>
      )}
    </>
  );
}
