"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  ChevronLeft, ChevronRight, Download, FileSpreadsheet, Plus, Printer,
} from "lucide-react";
import { useApp } from "@/components/providers/app-provider";
import { useAllCategories, useEvents } from "@/hooks/use-choir-data";
import { MonthlyCalendar } from "@/components/calendar/monthly-calendar";
import { WeeklyTimetable } from "@/components/calendar/weekly-timetable";
import { DailyTimeline } from "@/components/calendar/daily-timeline";
import { YearOverview } from "@/components/calendar/year-overview";
import { AgendaView } from "@/components/calendar/agenda-view";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { categoryAccent, categoryName, STATUS_TONES } from "@/lib/calendar-style";
import { STATUS_LABELS } from "@/lib/permissions";
import { canonicalOccurrences, exportEventsCsv, exportEventsIcs } from "@/lib/export";
import {
  addDaysToKey, addYearsToKey, clampYear, expandOccurrences, formatDisplayDate, fromDateKey,
  isValidDateKey, MAX_YEAR, MIN_YEAR, monthGrid, MONTH_NAMES, occurrenceSlotDate, startOfWeek,
  toDateKey, todayKey,
} from "@/lib/dates";
import { cn } from "@/lib/utils";
import { visibleEvents } from "@/lib/visibility";
import type { EventCategory, EventOccurrence } from "@/types";

export type CalendarView = "month" | "week" | "day" | "year" | "agenda";

const VIEW_DESCRIPTIONS: Record<CalendarView, string> = {
  month: "The choir's programme at a glance. Choose a date to see what is planned.",
  week: "Seven days of rehearsals, services and outreach, with overlaps shown in place.",
  day: "The order of the day, with venues and coordinators alongside each activity.",
  year: "All twelve months in one view. Open a month, or choose a date to inspect the day.",
  agenda: "Upcoming activities grouped from the selected date into a readable order.",
};

const VIEW_TITLES: Record<CalendarView, string> = {
  month: "Calendar",
  week: "Weekly Timetable",
  day: "Daily Timeline",
  year: "Annual Calendar",
  agenda: "Agenda",
};

export function CalendarWorkspace({ view }: { view: CalendarView }) {
  const pathname = usePathname();
  const router = useRouter();
  const { settings, permissions, openQuickAdd, toast, initialized, resolvedTheme } = useApp();
  const allEvents = useEvents();
  const events = useMemo(
    () => visibleEvents(allEvents, permissions.canViewPrivate),
    [allEvents, permissions.canViewPrivate],
  );
  const categories = useAllCategories();
  const startsToday = view === "day" || view === "agenda";
  const [year, setYear] = useState(() => (startsToday ? fromDateKey(todayKey()).getFullYear() : settings.initialYear));
  const [month, setMonth] = useState(() => (startsToday ? fromDateKey(todayKey()).getMonth() : 0));
  const [selectedDate, setSelectedDate] = useState(() => (startsToday ? todayKey() : `${settings.initialYear}-01-01`));
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    if (!initialized || hydrated) return;
    const params = new URLSearchParams(window.location.search);
    const rawDate = params.get("date");
    const today = todayKey();
    if (rawDate && isValidDateKey(rawDate)) {
      setSelectedDate(rawDate);
      setYear(fromDateKey(rawDate).getFullYear());
      setMonth(fromDateKey(rawDate).getMonth());
    } else {
      const fallbackYear = startsToday ? fromDateKey(today).getFullYear() : settings.initialYear;
      const fallbackMonth = startsToday ? fromDateKey(today).getMonth() : 0;
      const parsedYear = params.has("year") ? clampYear(Number(params.get("year")) || fallbackYear) : clampYear(fallbackYear);
      const rawMonth = Number(params.get("month"));
      const parsedMonth = params.has("month") && Number.isFinite(rawMonth)
        ? Math.min(11, Math.max(0, Math.trunc(rawMonth)))
        : fallbackMonth;
      const day = params.has("date") ? 1 : Math.min(fromDateKey(today).getDate(), new Date(parsedYear, parsedMonth + 1, 0).getDate());
      setYear(parsedYear);
      setMonth(parsedMonth);
      setSelectedDate(`${parsedYear}-${String(parsedMonth + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`);
    }
    setHydrated(true);
  }, [initialized, hydrated, settings.initialYear, startsToday, view]);

  useEffect(() => {
    if (!initialized || !hydrated) return;
    const params = new URLSearchParams();
    params.set("year", String(year));
    params.set("month", String(month));
    params.set("date", selectedDate);
    window.history.replaceState(window.history.state, "", `${pathname}?${params.toString()}`);
  }, [initialized, hydrated, year, month, selectedDate, pathname]);

  const monthCells = useMemo(() => monthGrid(year, month), [year, month]);
  const weekStart = toDateKey(startOfWeek(fromDateKey(selectedDate)));
  const agendaEnd = useMemo(() => addYearsToKey(selectedDate, 1), [selectedDate]);

  const range = useMemo(() => {
    if (view === "week") return [weekStart, addDaysToKey(weekStart, 6)] as const;
    if (view === "day") return [selectedDate, selectedDate] as const;
    if (view === "year") return [`${year}-01-01`, `${year}-12-31`] as const;
    if (view === "agenda") return [selectedDate, agendaEnd] as const;
    return [monthCells[0]!.key, monthCells[monthCells.length - 1]!.key] as const;
  }, [view, weekStart, selectedDate, year, agendaEnd, monthCells]);

  const occurrences = useMemo(
    () => expandOccurrences(events, range[0], range[1], { includeMultiDayDates: true }),
    [events, range],
  );
  const selectedOccurrences = useMemo(
    () => expandOccurrences(events, selectedDate, selectedDate, { includeMultiDayDates: true }),
    [events, selectedDate],
  );
  const exportOccurrences = useMemo(() => canonicalOccurrences(occurrences), [occurrences]);
  const occurrenceCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const occurrence of occurrences) {
      counts.set(occurrence.date, (counts.get(occurrence.date) ?? 0) + 1);
    }
    return counts;
  }, [occurrences]);
  const yearCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const occurrence of exportOccurrences) {
      counts.set(occurrence.date, (counts.get(occurrence.date) ?? 0) + 1);
    }
    return counts;
  }, [exportOccurrences]);

  const shiftWeek = (direction: -1 | 1) => {
    const next = addDaysToKey(selectedDate, direction * 7);
    const nextYear = fromDateKey(next).getFullYear();
    if (nextYear < MIN_YEAR || nextYear > MAX_YEAR) return;
    setSelectedDate(next);
    setYear(nextYear);
    setMonth(fromDateKey(next).getMonth());
  };

  const shift = (direction: -1 | 1) => {
    if (view === "year") {
      const nextYear = clampYear(year + direction);
      if (nextYear === year) return;
      setYear(nextYear);
      const day = Math.min(fromDateKey(selectedDate).getDate(), new Date(nextYear, month + 1, 0).getDate());
      setSelectedDate(`${nextYear}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`);
      return;
    }
    if (view === "day") {
      const next = addDaysToKey(selectedDate, direction);
      const nextYear = fromDateKey(next).getFullYear();
      if (nextYear < MIN_YEAR || nextYear > MAX_YEAR) return;
      setSelectedDate(next);
      setYear(nextYear);
      setMonth(fromDateKey(next).getMonth());
      return;
    }
    if (view === "week") {
      shiftWeek(direction);
      return;
    }
    let nextMonth = month + direction;
    let nextYear = year;
    if (nextMonth < 0) { nextMonth = 11; nextYear--; }
    if (nextMonth > 11) { nextMonth = 0; nextYear++; }
    if (nextYear < MIN_YEAR || nextYear > MAX_YEAR) return;
    setMonth(nextMonth);
    setYear(nextYear);
    const day = Math.min(fromDateKey(selectedDate).getDate(), new Date(nextYear, nextMonth + 1, 0).getDate());
    setSelectedDate(`${nextYear}-${String(nextMonth + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`);
  };

  const goToday = () => {
    const today = todayKey();
    setSelectedDate(today);
    setYear(fromDateKey(today).getFullYear());
    setMonth(fromDateKey(today).getMonth());
  };

  const selectDate = (date: string) => {
    if (!isValidDateKey(date)) return;
    setSelectedDate(date);
    setYear(fromDateKey(date).getFullYear());
    setMonth(fromDateKey(date).getMonth());
  };

  const openMonth = (target: number) => {
    const day = Math.min(fromDateKey(selectedDate).getDate(), new Date(year, target + 1, 0).getDate());
    const date = `${year}-${String(target + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    router.push(`/calendar?year=${year}&month=${target}&date=${date}`, { scroll: false });
  };

  const periodLabel = view === "year"
    ? String(year)
    : view === "agenda"
      ? `Agenda · from ${formatDisplayDate(selectedDate, settings.dateFormat)}`
      : view === "month"
        ? `${MONTH_NAMES[month]} ${year}`
        : view === "week"
          ? `${formatDisplayDate(weekStart, "dd MMM")} – ${formatDisplayDate(addDaysToKey(weekStart, 6), settings.dateFormat)}`
          : formatDisplayDate(selectedDate, settings.dateFormat);

  const periodQuery = new URLSearchParams({ year: String(year), month: String(month), date: selectedDate }).toString();
  const viewLinks: { label: string; path: string; active: boolean }[] = [
    { label: "Month", path: "/calendar", active: view === "month" },
    { label: "Week", path: "/calendar/week", active: view === "week" },
    { label: "Day", path: "/calendar/day", active: view === "day" },
    { label: "Year", path: "/calendar/year", active: view === "year" },
    { label: "Agenda", path: "/calendar/agenda", active: view === "agenda" },
  ];
  const years = Array.from({ length: 21 }, (_, index) => year - 10 + index)
    .filter((value) => value >= MIN_YEAR && value <= MAX_YEAR);

  const printParams = new URLSearchParams({ mode: view, year: String(year), month: String(month) });
  if (view === "week") printParams.set("date", weekStart);
  if (view === "day" || view === "agenda") printParams.set("date", selectedDate);

  return (
    <>
      <PageHeader
        eyebrow="Nocturne Conservatory · Choir programme"
        title={VIEW_TITLES[view]}
        description={VIEW_DESCRIPTIONS[view]}
        actions={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => {
              exportEventsCsv(exportOccurrences, categories, `pcmf-${range[0]}-to-${range[1]}.csv`);
              toast("Calendar exported as CSV", "success");
            }} aria-label="Export calendar as CSV"><FileSpreadsheet size={16} aria-hidden="true" /><span className="hidden sm:inline">CSV</span></button>
            <button type="button" className="btn btn-secondary" onClick={() => {
              exportEventsIcs(exportOccurrences, categories, `pcmf-${range[0]}-to-${range[1]}.ics`);
              toast("Calendar exported as iCalendar", "success");
            }} aria-label="Export calendar as iCalendar .ics"><Download size={16} aria-hidden="true" /><span className="hidden sm:inline">.ics</span></button>
            <Link href={`/print?${printParams.toString()}`} className="btn btn-secondary" target="_blank" rel="noopener noreferrer" aria-label="Print calendar"><Printer size={16} aria-hidden="true" /><span className="hidden sm:inline">Print</span></Link>
          </>
        }
      />

      <div className="mb-5 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <p className="eyebrow text-caution-text">Selected period</p>
          <p className="editorial-title mt-1 text-2xl text-ink sm:text-3xl">{periodLabel}</p>
          <p className="mt-1 text-xs text-muted">{exportOccurrences.length} {exportOccurrences.length === 1 ? "event" : "events"} in view</p>
        </div>
        <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-center">
          <div className="grid w-full grid-cols-5 gap-1 rounded-xl border border-line bg-surface p-1 sm:inline-flex sm:w-auto" role="group" aria-label="Calendar view">
            {viewLinks.map((link) => (
              <Link
                key={link.path}
                href={`${link.path}?${periodQuery}`}
                aria-current={link.active ? "page" : undefined}
                prefetch={false}
                className={cn(
                  "flex min-h-11 items-center justify-center rounded-lg px-1 text-[11px] font-semibold transition-colors sm:px-3 sm:text-xs",
                  link.active ? "bg-accent text-on-accent" : "text-muted hover:bg-surface-muted hover:text-ink",
                )}
              >
                {link.label}
              </Link>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button type="button" className={cn("btn-icon", view === "month" && "hidden sm:inline-flex")} onClick={() => shift(-1)} aria-label="Previous period"><ChevronLeft size={18} aria-hidden="true" /></button>
            <button type="button" className={cn("btn-icon", view === "month" && "hidden sm:inline-flex")} onClick={() => shift(1)} aria-label="Next period"><ChevronRight size={18} aria-hidden="true" /></button>
            <label htmlFor="year-select" className="sr-only">Calendar year</label>
            <select
              id="year-select"
              value={year}
              onChange={(event) => {
                const next = clampYear(Number(event.target.value));
                setYear(next);
                const day = Math.min(fromDateKey(selectedDate).getDate(), new Date(next, month + 1, 0).getDate());
                setSelectedDate(`${next}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`);
              }}
              className="field-input h-11 min-h-11 w-auto py-1 text-base font-semibold sm:h-10 sm:min-h-10 sm:text-xs"
            >
              {years.map((value) => <option key={value} value={value}>{value}</option>)}
            </select>
            <button type="button" className="btn btn-secondary btn-sm" onClick={goToday}>Today</button>
            {permissions.canManageEvents ? (
              <button type="button" className="btn btn-primary btn-sm" onClick={() => openQuickAdd(selectedDate)} aria-label={`Add event on ${formatDisplayDate(selectedDate, "d MMMM yyyy")}`}>
                <Plus size={15} aria-hidden="true" /><span className="hidden sm:inline">Add event</span>
              </button>
            ) : null}
          </div>
        </div>
      </div>

      <div className={cn("grid gap-5", (view === "month" || view === "year") && "xl:grid-cols-[minmax(0,1fr)_320px]")}>
        <div className="min-w-0">
          {view === "month" ? (
            <>
              <div className="sm:hidden">
                <div className="panel mb-4 bg-surface p-2">
                  <div className="mb-2 flex items-center justify-between gap-1">
                    <button type="button" className="btn-icon" onClick={() => shiftWeek(-1)} aria-label="Previous week"><ChevronLeft size={18} aria-hidden="true" /></button>
                    <p className="min-w-0 text-[11px] font-semibold uppercase tracking-wide text-muted">Week of {formatDisplayDate(weekStart, settings.dateFormat)}</p>
                    <button type="button" className="btn-icon" onClick={() => shiftWeek(1)} aria-label="Next week"><ChevronRight size={18} aria-hidden="true" /></button>
                  </div>
                  <ul className="flex gap-1" role="group" aria-label="Choose a date in the selected week">
                    {Array.from({ length: 7 }, (_, index) => addDaysToKey(weekStart, index)).map((date) => {
                      const count = occurrenceCounts.get(date) ?? 0;
                      const isSelected = date === selectedDate;
                      const isToday = date === todayKey();
                      return (
                        <li key={date} className="min-w-0 flex-1">
                          <button
                            type="button"
                            onClick={() => selectDate(date)}
                            aria-pressed={isSelected}
                            aria-label={`${formatDisplayDate(date, "EEEE d MMMM")}, ${count} ${count === 1 ? "event" : "events"}`}
                            className={cn(
                              "flex min-h-14 w-full min-w-0 flex-col items-center justify-center rounded-lg px-0.5 py-2 text-[11px] transition-colors sm:text-xs",
                              isSelected ? "bg-accent text-on-accent" : isToday ? "bg-accent-soft text-accent-text" : "text-muted hover:bg-surface-muted",
                            )}
                          >
                            <span className="text-[11px] font-semibold uppercase tracking-wide">{formatDisplayDate(date, "EEE")}</span>
                            <span className="mt-0.5 text-base font-semibold tabular-nums">{fromDateKey(date).getDate()}</span>
                            <span className={cn("mt-0.5 h-1.5 w-1.5 rounded-full bg-current", count === 0 && "opacity-0")} aria-hidden="true" />
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
                <DailyTimeline date={selectedDate} occurrences={selectedOccurrences} categories={categories} />
              </div>
              <div className="hidden sm:block">
                <MonthlyCalendar
                  year={year}
                  month={month}
                  selectedDate={selectedDate}
                  onSelectDate={selectDate}
                  occurrences={occurrences}
                  categories={categories}
                />
                <div className="mt-5 xl:hidden">
                  <DateDetails
                    date={selectedDate}
                    occurrences={selectedOccurrences}
                    categories={categories}
                    dateFormat={settings.dateFormat}
                    theme={resolvedTheme}
                    canManage={permissions.canManageEvents}
                    onAdd={openQuickAdd}
                    sticky={false}
                  />
                </div>
              </div>
            </>
          ) : null}

          {view === "year" ? (
            <>
              <div className="mb-5 xl:hidden">
                <DateDetails
                  date={selectedDate}
                  occurrences={selectedOccurrences}
                  categories={categories}
                  dateFormat={settings.dateFormat}
                  theme={resolvedTheme}
                  canManage={permissions.canManageEvents}
                  onAdd={openQuickAdd}
                  sticky={false}
                />
              </div>
              <YearOverview
                year={year}
                selectedDate={selectedDate}
                counts={yearCounts}
                onSelectDate={selectDate}
                onSelectMonth={openMonth}
              />
            </>
          ) : null}

          {view === "agenda" ? (
            <AgendaView anchor={selectedDate} occurrences={exportOccurrences} categories={categories} />
          ) : null}

          {view === "week" ? (
            <WeeklyTimetable
              weekStart={weekStart}
              occurrences={occurrences}
              categories={categories}
              onSelectDate={(date) => {
                selectDate(date);
                router.push(`/calendar/day?date=${date}`, { scroll: false });
              }}
            />
          ) : null}

          {view === "day" ? (
            <>
              <div className="mb-4 flex items-center justify-between gap-2">
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => shift(-1)}><ChevronLeft size={15} aria-hidden="true" /> Previous day</button>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => shift(1)}>Next day <ChevronRight size={15} aria-hidden="true" /></button>
              </div>
              <DailyTimeline date={selectedDate} occurrences={selectedOccurrences} categories={categories} />
            </>
          ) : null}
        </div>

        {view === "month" || view === "year" ? (
          <aside className="hidden xl:block" aria-label="Selected date details">
            <DateDetails
              date={selectedDate}
              occurrences={selectedOccurrences}
              categories={categories}
              dateFormat={settings.dateFormat}
              theme={resolvedTheme}
              canManage={permissions.canManageEvents}
              onAdd={openQuickAdd}
            />
          </aside>
        ) : null}
      </div>
    </>
  );
}

interface DateDetailsProps {
  date: string;
  occurrences: EventOccurrence[];
  categories: EventCategory[];
  dateFormat: string;
  theme: "light" | "dark";
  canManage: boolean;
  onAdd: (date?: string) => void;
  sticky?: boolean;
}

function DateDetails({ date, occurrences, categories, dateFormat, theme, canManage, onAdd, sticky = true }: DateDetailsProps) {
  return (
    <div className={cn("panel overflow-hidden bg-surface", sticky && "sticky top-24")}>
      <div className="border-b border-line bg-surface-subtle px-5 py-4">
        <p className="eyebrow text-caution-text">Selected date</p>
        <p className="editorial-title mt-1 text-2xl text-ink">{formatDisplayDate(date, dateFormat)}</p>
        <p className="text-xs text-muted">{formatDisplayDate(date, "EEEE")}</p>
      </div>
      <div className="px-5 py-4">
        {occurrences.length === 0 ? (
          <EmptyState
            compact
            title="No activities planned"
            description="This date is free. Authorised organisers can add the choir's next activity here."
            action={canManage ? <button type="button" className="btn btn-primary btn-sm" onClick={() => onAdd(date)}><Plus size={15} aria-hidden="true" /> Add Event</button> : undefined}
          />
        ) : (
          <ul className="space-y-3">
            {occurrences.map((item) => (
              <li key={item.occurrenceId} className="rounded-xl border border-line bg-surface-subtle/40 p-3">
                <div className="flex items-start justify-between gap-2">
                  <Link href={`/events/${item.event.id}?date=${occurrenceSlotDate(item.occurrenceId, item.date)}`} className="min-w-0 break-words text-sm font-semibold text-ink hover:text-accent-text">{item.event.title}</Link>
                  <span className={cn("chip shrink-0", STATUS_TONES[item.event.status])}>{STATUS_LABELS[item.event.status]}</span>
                </div>
                <p className="mt-1 text-xs text-muted">
                  {item.event.allDay ? "All day" : `${item.event.startTime} – ${item.event.endTime}`}
                  {item.event.location ? ` · ${item.event.location}` : ""}
                </p>
                <p className="mt-1.5 inline-flex items-center gap-1.5 text-[11px] text-faint">
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: categoryAccent(item.event.categoryId, categories, theme) }} aria-hidden="true" />
                  {categoryName(item.event.categoryId, categories)}
                </p>
              </li>
            ))}
          </ul>
        )}
        {canManage && occurrences.length > 0 ? (
          <button type="button" className="btn btn-secondary btn-sm mt-4 w-full" onClick={() => onAdd(date)}><Plus size={15} aria-hidden="true" /> Add another</button>
        ) : null}
      </div>
    </div>
  );
}
