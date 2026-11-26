"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  ChevronLeft, ChevronRight, Download, FileSpreadsheet,
  Plus, Printer, Sparkles,
} from "lucide-react";
import { useApp } from "@/components/providers/app-provider";
import { useAllCategories, useEvents } from "@/hooks/use-choir-data";
import { MonthlyCalendar } from "@/components/calendar/monthly-calendar";
import { WeeklyTimetable } from "@/components/calendar/weekly-timetable";
import { DailyTimeline } from "@/components/calendar/daily-timeline";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { STATUS_CLASSES, STATUS_LABELS } from "@/lib/permissions";
import { canonicalOccurrences, exportEventsCsv, exportEventsIcs } from "@/lib/export";
import {
  addDaysToKey, clampYear, expandOccurrences, formatDisplayDate, fromDateKey,
  isValidDateKey, MAX_YEAR, MIN_YEAR, monthGrid, MONTH_NAMES, startOfWeek,
  toDateKey, todayKey,
} from "@/lib/dates";
import { cn } from "@/lib/utils";
import { visibleEvents } from "@/lib/visibility";

export function CalendarWorkspace({ view }: { view: "month" | "week" | "day" }) {
  const pathname = usePathname();
  const router = useRouter();
  const { settings, permissions, openQuickAdd, toast, initialized } = useApp();
  const allEvents = useEvents();
  const events = useMemo(
    () => visibleEvents(allEvents, permissions.canViewPrivate),
    [allEvents, permissions.canViewPrivate],
  );
  const categories = useAllCategories();
  const [year, setYear] = useState(() => (view === "day" ? fromDateKey(todayKey()).getFullYear() : settings.initialYear));
  const [month, setMonth] = useState(() => (view === "day" ? fromDateKey(todayKey()).getMonth() : 0));
  const [selectedDate, setSelectedDate] = useState(() => (view === "day" ? todayKey() : `${settings.initialYear}-01-01`));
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
      const fallbackYear = view === "day" ? fromDateKey(today).getFullYear() : settings.initialYear;
      const fallbackMonth = view === "day" ? fromDateKey(today).getMonth() : 0;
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
  }, [initialized, hydrated, settings.initialYear, view]);

  useEffect(() => {
    if (!initialized || !hydrated) return;
    const params = new URLSearchParams();
    params.set("year", String(year));
    params.set("month", String(month));
    params.set("date", selectedDate);
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  }, [initialized, hydrated, year, month, selectedDate, pathname, router]);

  const monthCells = useMemo(() => monthGrid(year, month), [year, month]);
  const weekStart = toDateKey(startOfWeek(fromDateKey(selectedDate)));

  const range = useMemo(() => {
    if (view === "week") return [weekStart, addDaysToKey(weekStart, 6)] as const;
    if (view === "day") return [selectedDate, selectedDate] as const;
    return [monthCells[0]!.key, monthCells[monthCells.length - 1]!.key] as const;
  }, [view, weekStart, selectedDate, monthCells]);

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

  const shift = (direction: -1 | 1) => {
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
      const next = addDaysToKey(selectedDate, direction * 7);
      const nextYear = fromDateKey(next).getFullYear();
      if (nextYear < MIN_YEAR || nextYear > MAX_YEAR) return;
      setSelectedDate(next);
      setYear(nextYear);
      setMonth(fromDateKey(next).getMonth());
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

  const periodLabel = view === "month"
    ? `${MONTH_NAMES[month]} ${year}`
    : view === "week"
      ? `${formatDisplayDate(weekStart, "dd MMM")} – ${formatDisplayDate(addDaysToKey(weekStart, 6), settings.dateFormat)}`
      : formatDisplayDate(selectedDate, settings.dateFormat);

  const periodQuery = new URLSearchParams({ year: String(year), month: String(month), date: selectedDate }).toString();
  const viewLinks = [
    { label: "Month", path: "/calendar", active: view === "month" },
    { label: "Week", path: "/calendar/week", active: view === "week" },
    { label: "Day", path: "/calendar/day", active: view === "day" },
  ];
  const years = Array.from({ length: 21 }, (_, index) => year - 10 + index)
    .filter((value) => value >= MIN_YEAR && value <= MAX_YEAR);

  const printParams = new URLSearchParams({
    mode: view,
    year: String(year),
    month: String(month),
  });
  if (view !== "month") printParams.set("date", view === "week" ? weekStart : selectedDate);

  return (
    <>
      <PageHeader
        eyebrow="The annual programme"
        title={view === "month" ? "Calendar" : view === "week" ? "Weekly Timetable" : "Daily Timeline"}
        description="A blank, beautifully organised year — ready for the choir's programme. Choose a date to see what is planned."
        actions={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => {
              exportEventsCsv(exportOccurrences, categories, `pcmf-${range[0]}-to-${range[1]}.csv`);
              toast("Calendar exported as CSV", "success");
            }} aria-label="Export calendar as CSV"><FileSpreadsheet size={16} aria-hidden="true" /><span className="hidden sm:inline">CSV</span></button>
            <button type="button" className="btn btn-secondary" onClick={() => {
              exportEventsIcs(exportOccurrences, categories, `pcmf-${range[0]}-to-${range[1]}.ics`);
              toast("Calendar exported as iCalendar", "success");
            }} aria-label="Export calendar as iCalendar"><Download size={16} aria-hidden="true" /><span className="hidden sm:inline">.ics</span></button>
            <Link href={`/print?${printParams.toString()}`} className="btn btn-secondary" target="_blank" rel="noopener noreferrer" aria-label="Print calendar"><Printer size={16} aria-hidden="true" /><span className="hidden sm:inline">Print</span></Link>
          </>
        }
      />

      <div className="mb-5 flex flex-wrap items-center gap-2">
        <div className="inline-flex rounded-lg border border-line bg-surface p-1" role="group" aria-label="Calendar view">
          {viewLinks.map((link) => {
            const href = `${link.path}?${periodQuery}`;
            return (
              <Link
                key={link.path}
                href={href}
                  aria-current={link.active ? "page" : undefined}
                  className={cn("min-h-8 rounded-md px-3 text-xs font-semibold", link.active ? "bg-brand text-bg" : "text-muted hover:bg-surface-2")}
              >
                {link.label}
              </Link>
            );
          })}
        </div>

        <div className="flex items-center gap-1">
          <button type="button" className="btn-icon" onClick={() => shift(-1)} aria-label="Previous period"><ChevronLeft size={18} aria-hidden="true" /></button>
          <button type="button" className="btn-icon" onClick={() => shift(1)} aria-label="Next period"><ChevronRight size={18} aria-hidden="true" /></button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={goToday}>Today</button>
        </div>

        <div className="flex min-w-0 items-center gap-2">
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
            className="field-input h-9 min-h-9 w-auto py-1 text-xs font-semibold"
          >
            {years.map((value) => <option key={value} value={value}>{value}</option>)}
          </select>
          {view === "month" ? (
            <span className="editorial-title truncate text-lg text-ink sm:text-xl">{periodLabel}</span>
          ) : (
            <span className="truncate text-sm font-semibold text-ink">{periodLabel}</span>
          )}
        </div>

        {pathname === "/calendar" && occurrences.length === 0 ? (
          <span className="ml-auto hidden items-center gap-1.5 text-xs text-faint lg:flex"><Sparkles size={14} aria-hidden="true" /> Nothing scheduled yet</span>
        ) : null}
      </div>

      <div className={cn("grid gap-5", view === "month" && "xl:grid-cols-[minmax(0,1fr)_320px]")}>
        <div className="min-w-0">
          {view === "month" ? (
            <>
              <div className="sm:hidden">
                <div className="panel mb-4 flex gap-1 overflow-x-auto p-2" aria-label="Choose a date in the selected week">
                  {Array.from({ length: 7 }, (_, index) => addDaysToKey(weekStart, index)).map((date) => {
                    const count = occurrenceCounts.get(date) ?? 0;
                    return (
                      <button
                        key={date}
                        type="button"
                        onClick={() => selectDate(date)}
                        aria-pressed={date === selectedDate}
                        className={cn("flex min-w-[52px] flex-col items-center rounded-lg px-2 py-2 text-xs", date === selectedDate ? "bg-brand text-bg" : "text-muted")}
                      >
                        <span className="text-[10px] uppercase">{new Date(`${date}T00:00:00`).toLocaleDateString("en-GB", { weekday: "short" })}</span>
                        <span className="mt-0.5 text-base font-semibold tabular-nums">{fromDateKey(date).getDate()}</span>
                        <span className={cn("mt-0.5 h-1.5 w-1.5 rounded-full", count > 0 ? "bg-gold" : "bg-transparent")} />
                      </button>
                    );
                  })}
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
              </div>
            </>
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

        {view === "month" ? (
          <aside className="hidden xl:block" aria-label="Selected date details">
            <div className="panel sticky top-24 overflow-hidden">
              <div className="border-b border-line bg-surface-2/40 px-5 py-4">
                <p className="eyebrow">Selected date</p>
                <p className="editorial-title mt-1 text-2xl text-ink">{formatDisplayDate(selectedDate, settings.dateFormat)}</p>
                <p className="text-xs text-muted">{new Date(`${selectedDate}T00:00:00`).toLocaleDateString("en-GB", { weekday: "long" })}</p>
              </div>
              <div className="px-5 py-4">
                {selectedOccurrences.length === 0 ? (
                  <EmptyState
                    compact
                    title="No activities planned"
                    description="This date is free. Authorised organisers can add the choir's next activity here."
                    action={permissions.canManageEvents ? <button type="button" className="btn btn-primary btn-sm" onClick={() => openQuickAdd(selectedDate)}><Plus size={15} aria-hidden="true" /> Add Event</button> : undefined}
                  />
                ) : (
                  <ul className="space-y-3">
                    {selectedOccurrences.map((item) => (
                      <li key={item.occurrenceId} className="rounded-lg border border-line p-3">
                        <div className="flex items-start justify-between gap-2">
                          <Link href={`/events/${item.event.id}?date=${item.date}`} className="text-sm font-semibold text-ink hover:underline">{item.event.title}</Link>
                          <span className={cn("chip shrink-0", STATUS_CLASSES[item.event.status])}>{STATUS_LABELS[item.event.status]}</span>
                        </div>
                        <p className="mt-1 text-xs text-muted">
                          {item.event.allDay ? "All day" : `${item.event.startTime} – ${item.event.endTime}`}
                          {item.event.location ? ` · ${item.event.location}` : ""}
                        </p>
                        <p className="mt-1 text-[11px] text-faint">{categories.find((category) => category.id === item.event.categoryId)?.name ?? "Uncategorised"}</p>
                      </li>
                    ))}
                  </ul>
                )}
                {permissions.canManageEvents && selectedOccurrences.length > 0 ? (
                  <button type="button" className="btn btn-secondary btn-sm mt-4 w-full" onClick={() => openQuickAdd(selectedDate)}><Plus size={15} aria-hidden="true" /> Add another</button>
                ) : null}
              </div>
            </div>
          </aside>
        ) : null}
      </div>
    </>
  );
}
