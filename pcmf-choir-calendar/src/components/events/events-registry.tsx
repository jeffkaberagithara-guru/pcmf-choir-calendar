"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ChevronRight, Download, FileSpreadsheet, Plus, Search, X } from "lucide-react";
import { useApp } from "@/components/providers/app-provider";
import { useAllCategories, useEvents } from "@/hooks/use-choir-data";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { Field, SelectInput, TextInput } from "@/components/ui/field";
import { EVENT_STATUSES, STATUS_CLASSES, STATUS_LABELS } from "@/lib/permissions";
import { exportEventsCsv, exportEventsIcs } from "@/lib/export";
import { CATEGORY_COLORS } from "@/lib/categories";
import { cn } from "@/lib/utils";
import { visibleEvents } from "@/lib/visibility";
import {
  allEventsRange, expandOccurrences, formatDisplayDate, formatTime,
  MAX_YEAR, MIN_YEAR, MONTH_NAMES, occurrenceEndDate, occurrenceSlotDate, todayKey,
} from "@/lib/dates";
import type { EventOccurrence, EventStatus } from "@/types";

type Period = "all" | "upcoming" | "past";
type DirectoryView = Period | "completed" | "cancelled";

interface RegistryFilters {
  query: string;
  status: EventStatus | "all";
  categoryId: string;
  year: string;
  period: Period;
}

function occurrenceHref(occurrence: EventOccurrence, filters: RegistryFilters): string {
  const params = new URLSearchParams({
    date: occurrenceSlotDate(occurrence.occurrenceId, occurrence.date),
    from: "events",
  });
  if (filters.query.trim()) params.set("q", filters.query.trim());
  if (filters.status !== "all") params.set("status", filters.status);
  if (filters.categoryId !== "all") params.set("category", filters.categoryId);
  if (filters.year !== "all") params.set("year", filters.year);
  if (filters.period !== "all") params.set("period", filters.period);
  return `/events/${occurrence.event.id}?${params.toString()}`;
}

const DIRECTORY_VIEWS: { value: DirectoryView; label: string }[] = [
  { value: "all", label: "All events" },
  { value: "upcoming", label: "Upcoming" },
  { value: "past", label: "Past" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
];

export function EventsRegistry() {
  const { permissions, settings, initialized, openQuickAdd, toast } = useApp();
  const allEvents = useEvents();
  const events = useMemo(
    () => visibleEvents(allEvents, permissions.canViewPrivate),
    [allEvents, permissions.canViewPrivate],
  );
  const categories = useAllCategories();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<EventStatus | "all">("all");
  const [categoryId, setCategoryId] = useState("all");
  const [year, setYear] = useState<string>("all");
  const [period, setPeriod] = useState<Period>("all");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const nextQuery = params.get("q");
    if (nextQuery !== null) setQuery(nextQuery);
    const nextStatus = params.get("status");
    if (nextStatus && EVENT_STATUSES.includes(nextStatus as EventStatus)) setStatus(nextStatus as EventStatus);
    const nextCategory = params.get("category");
    if (nextCategory) setCategoryId(nextCategory);
    const nextYear = params.get("year");
    const numericYear = nextYear ? Number(nextYear) : Number.NaN;
    if (nextYear && Number.isInteger(numericYear) && numericYear >= MIN_YEAR && numericYear <= MAX_YEAR) {
      setYear(String(numericYear));
    }
    const nextPeriod = params.get("period");
    if (nextPeriod === "upcoming" || nextPeriod === "past") setPeriod(nextPeriod);
  }, []);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("focus") !== "search") return;
    window.setTimeout(() => document.getElementById("events-search")?.focus(), 30);
  }, []);

  const allRange = useMemo(() => allEventsRange(events, todayKey()), [events]);

  const years = useMemo(() => {
    const values = expandOccurrences(events, allRange[0], allRange[1])
      .map((occurrence) => Number(occurrence.date.slice(0, 4)))
      .filter((value) => Number.isFinite(value) && value >= MIN_YEAR && value <= MAX_YEAR);
    values.push(settings.initialYear);
    return Array.from(new Set(values)).sort((a, b) => b - a);
  }, [events, allRange, settings.initialYear]);

  const range = useMemo(() => {
    if (year !== "all") return [`${year}-01-01`, `${year}-12-31`] as const;
    return allRange;
  }, [allRange, year]);

  const today = todayKey();
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return expandOccurrences(events, range[0], range[1]).filter(({ event, date }) => {
      if (period !== "all") {
        const ends = occurrenceEndDate({ event, date });
        if (period === "upcoming" && ends < today) return false;
        if (period === "past" && ends >= today) return false;
      }
      if (status !== "all" && event.status !== status) return false;
      if (categoryId !== "all" && event.categoryId !== categoryId) return false;
      if (!needle) return true;
      const category = categories.find((item) => item.id === event.categoryId);
      return [
        event.title, event.location, event.coordinator, event.description,
        ...event.assignedPeople, category?.name ?? "", category?.group ?? "",
        permissions.canViewPrivate ? event.internalNotes : "",
      ].some((value) => value.toLowerCase().includes(needle));
    });
  }, [events, range, query, status, categoryId, categories, permissions.canViewPrivate, period, today]);

  const groups = useMemo(() => {
    const result = new Map<string, EventOccurrence[]>();
    for (const occurrence of filtered) {
      const key = occurrence.date.slice(0, 7);
      const list = result.get(key) ?? [];
      list.push(occurrence);
      result.set(key, list);
    }
    return Array.from(result.entries());
  }, [filtered]);

  const activeView: DirectoryView = status === "completed" || status === "cancelled"
    ? status
    : period;

  const selectView = (view: DirectoryView) => {
    if (view === "completed" || view === "cancelled") {
      setPeriod("all");
      setStatus((current) => current === view ? "all" : view);
      return;
    }
    setPeriod(view);
    if (status === "completed" || status === "cancelled") setStatus("all");
  };

  const filtersActive = query.trim() !== "" || status !== "all"
    || categoryId !== "all" || year !== "all" || period !== "all";

  const clearFilters = () => {
    setQuery("");
    setStatus("all");
    setCategoryId("all");
    setYear("all");
    setPeriod("all");
  };

  const activeChips = [
    query.trim() ? { key: "query", label: `Search: ${query.trim()}`, clear: () => setQuery("") } : null,
    categoryId !== "all"
      ? { key: "category", label: categories.find((item) => item.id === categoryId)?.name ?? "Category", clear: () => setCategoryId("all") }
      : null,
    status !== "all" ? { key: "status", label: STATUS_LABELS[status], clear: () => setStatus("all") } : null,
    year !== "all" ? { key: "year", label: `Year ${year}`, clear: () => setYear("all") } : null,
    period !== "all"
      ? { key: "period", label: period === "upcoming" ? "Upcoming" : "Past", clear: () => setPeriod("all") }
      : null,
  ].filter((chip): chip is { key: string; label: string; clear: () => void } => chip !== null);

  return (
    <>
      <PageHeader
        eyebrow="The annual programme"
        title="Events"
        description="Every choir activity in one register — planned, proposed, and completed. Search or filter to find what you need."
        actions={
          <>
            <button
              type="button"
              className="btn btn-secondary"
              aria-label="Export filtered events as CSV"
              title="Export filtered as CSV"
              onClick={() => {
                exportEventsCsv(filtered, categories, `pcmf-events-${year}.csv`);
                toast("Export filtered — CSV saved", "success");
              }}
            ><FileSpreadsheet size={16} aria-hidden="true" /><span className="hidden sm:inline">CSV</span></button>
            <button
              type="button"
              className="btn btn-secondary"
              aria-label="Export filtered events as iCal"
              title="Export filtered events as iCal"
              onClick={() => {
                exportEventsIcs(filtered, categories, `pcmf-events-${year}.ics`);
                toast("Export filtered — iCalendar saved", "success");
              }}
            ><Download size={16} aria-hidden="true" /><span className="hidden sm:inline">iCal</span></button>
            {permissions.canManageEvents ? (
              <button type="button" className="btn btn-primary" onClick={() => openQuickAdd()}>
                <Plus size={16} aria-hidden="true" /> Add Event
              </button>
            ) : null}
          </>
        }
      />

      <div className="panel mb-4 p-4 sm:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-ink">Refine the register</h2>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-muted">{filtered.length} shown</span>
            {filtersActive ? (
              <button type="button" className="btn btn-ghost btn-sm" onClick={clearFilters}>Clear all</button>
            ) : null}
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Search" htmlFor="events-search">
            <div className="relative">
              <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-3 top-3.5 text-faint" />
              <TextInput id="events-search" className="pl-9" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Title, venue, coordinator…" />
            </div>
          </Field>
          <Field label="Category" htmlFor="events-category">
            <SelectInput id="events-category" value={categoryId} onChange={(event) => setCategoryId(event.target.value)}>
              <option value="all">All categories</option>
              {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
            </SelectInput>
          </Field>
          <Field label="Status" htmlFor="events-status">
            <SelectInput id="events-status" value={status} onChange={(event) => setStatus(event.target.value as EventStatus | "all")}>
              <option value="all">All statuses</option>
              {EVENT_STATUSES.map((value) => <option key={value} value={value}>{STATUS_LABELS[value]}</option>)}
            </SelectInput>
          </Field>
          <Field label="Year" htmlFor="events-year">
            <SelectInput id="events-year" value={year} onChange={(event) => setYear(event.target.value)}>
              <option value="all">All years</option>
              {years.map((value) => <option key={value} value={value}>{value}</option>)}
            </SelectInput>
          </Field>
        </div>
        <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Event views">
          {DIRECTORY_VIEWS.map((view) => (
            <button
              key={view.value}
              type="button"
              aria-pressed={activeView === view.value}
              onClick={() => selectView(view.value)}
              className={cn(
                "min-h-11 rounded-full px-4 text-sm font-semibold transition-colors",
                activeView === view.value
                  ? "bg-accent text-on-accent hover:bg-accent-hover"
                  : "bg-surface-subtle text-muted hover:bg-surface-muted hover:text-ink",
              )}
            >
              {view.label}
            </button>
          ))}
        </div>
        {activeChips.length > 0 ? (
          <ul className="mt-4 flex flex-wrap gap-2 border-t border-line pt-4" aria-label="Active filters">
            {activeChips.map((chip) => (
              <li key={chip.key}>
                <button
                  type="button"
                  onClick={chip.clear}
                  aria-label={`Remove filter: ${chip.label}`}
                  className="chip min-h-11 max-w-[min(100%,18rem)] bg-accent-soft text-accent-text hover:bg-caution-soft"
                >
                  <span className="truncate">{chip.label}</span>
                  <X size={14} aria-hidden="true" className="shrink-0" />
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      {!initialized ? (
        <div className="panel p-5 text-sm text-muted" role="status">Loading events…</div>
      ) : filtered.length === 0 ? (
        <div className="panel">
          <EmptyState
            title={events.length === 0 ? "The programme is blank" : "No matching events"}
            description={events.length === 0
              ? "Authorised organisers can add the first activity and it will appear here."
              : "Try a different search term, category, status, or view."}
            action={events.length === 0 && permissions.canManageEvents
              ? <button type="button" className="btn btn-primary btn-sm" onClick={() => openQuickAdd()}><Plus size={15} aria-hidden="true" /> Add Event</button>
              : filtersActive
                ? <button type="button" className="btn btn-secondary btn-sm" onClick={clearFilters}>Clear filters</button>
                : undefined}
          />
        </div>
      ) : (
        <div className="space-y-7">
          {groups.map(([month, items]) => {
            const [yearPart, monthPart] = month.split("-").map(Number);
            return (
              <section key={month} aria-labelledby={`month-${month}`}>
                <div className="mb-3 flex items-baseline gap-3 border-b border-line pb-2">
                  <h2 id={`month-${month}`} className="editorial-title text-xl text-ink">
                    {MONTH_NAMES[(monthPart ?? 1) - 1]} {yearPart}
                  </h2>
                  <span className="text-xs text-faint">{items.length} {items.length === 1 ? "event" : "events"}</span>
                </div>
                <ul className="panel divide-y divide-line overflow-hidden">
                  {items.map((occurrence) => {
                    const category = categories.find((item) => item.id === occurrence.event.categoryId);
                    const color = CATEGORY_COLORS[category?.colorKey ?? ""] ?? CATEGORY_COLORS.sage!;
                    return (
                      <li key={occurrence.occurrenceId}>
                        <Link
                          href={occurrenceHref(occurrence, { query, status, categoryId, year, period })}
                          className="group flex min-h-[76px] flex-wrap items-center gap-x-4 gap-y-2 px-4 py-4 transition-colors hover:bg-surface-muted/60 sm:flex-nowrap"
                        >
                          <span className="flex w-14 shrink-0 flex-col items-center">
                            <span className="block editorial-title text-2xl leading-none text-ink">{occurrence.date.slice(8)}</span>
                            <span className="mt-1 block text-[10px] font-semibold uppercase text-faint">
                              {formatDisplayDate(occurrence.date, "EEE")}
                            </span>
                          </span>
                          <span
                            aria-hidden="true"
                            className="hidden h-10 w-1 shrink-0 rounded-full sm:block"
                            style={{ backgroundColor: color.text }}
                          />
                          <span className="min-w-0 flex-1">
                            <span className="block text-[15px] font-semibold text-ink group-hover:text-accent-text">{occurrence.event.title}</span>
                            <span className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted">
                              <span className="shrink-0">
                                {occurrence.event.allDay
                                  ? "All day"
                                  : `${formatTime(occurrence.event.startTime, settings.timeFormat)} – ${formatTime(occurrence.event.endTime, settings.timeFormat)}`}
                              </span>
                              {occurrence.event.location ? <span className="min-w-0 truncate">{occurrence.event.location}</span> : null}
                              {occurrence.event.coordinator ? <span className="min-w-0 truncate">{occurrence.event.coordinator}</span> : null}
                            </span>
                          </span>
                          <span className="flex shrink-0 flex-wrap items-center justify-end gap-2">
                            {category ? <span className="hidden text-xs text-muted lg:inline">{category.name}</span> : null}
                            <span className={cn("chip", STATUS_CLASSES[occurrence.event.status])}>{STATUS_LABELS[occurrence.event.status]}</span>
                            <ChevronRight size={16} aria-hidden="true" className="text-faint" />
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </>
  );
}
