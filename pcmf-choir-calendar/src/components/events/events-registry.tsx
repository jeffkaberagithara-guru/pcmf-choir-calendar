"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Download, FileSpreadsheet, Plus, Search } from "lucide-react";
import { useApp } from "@/components/providers/app-provider";
import { useAllCategories, useEvents } from "@/hooks/use-choir-data";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { Field, SelectInput, TextInput } from "@/components/ui/field";
import { EVENT_STATUSES, STATUS_CLASSES, STATUS_LABELS } from "@/lib/permissions";
import { exportEventsCsv, exportEventsIcs } from "@/lib/export";
import { cn } from "@/lib/utils";
import { visibleEvents } from "@/lib/visibility";
import {
  addYearsToKey, eventHorizonEnd, expandOccurrences, formatDisplayDate, formatTime,
  MAX_YEAR, MIN_YEAR, MONTH_NAMES, todayKey,
} from "@/lib/dates";
import type { EventOccurrence, EventStatus } from "@/types";

export function EventsRegistry() {
  const { permissions, settings, openQuickAdd, toast } = useApp();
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

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("focus") !== "search") return;
    window.setTimeout(() => document.getElementById("events-search")?.focus(), 30);
  }, []);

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
    values.push(settings.initialYear);
    return Array.from(new Set(values)).sort((a, b) => b - a);
  }, [events, allRange, settings.initialYear]);

  const range = useMemo(() => {
    if (year !== "all") return [`${year}-01-01`, `${year}-12-31`] as const;
    return allRange;
  }, [allRange, year]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return expandOccurrences(events, range[0], range[1]).filter(({ event }) => {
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
  }, [events, range, query, status, categoryId, categories, permissions.canViewPrivate]);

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

  const filtersActive = query.trim() !== "" || status !== "all" || categoryId !== "all" || year !== "all";
  const clearFilters = () => {
    setQuery("");
    setStatus("all");
    setCategoryId("all");
    setYear("all");
  };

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
              title="Export filtered"
              onClick={() => {
                exportEventsCsv(filtered, categories, `pcmf-events-${year}.csv`);
                toast("Export filtered — CSV saved", "success");
              }}
            ><FileSpreadsheet size={16} aria-hidden="true" /><span className="hidden sm:inline">Export filtered</span></button>
            <button
              type="button"
              className="btn btn-secondary"
              aria-label="Export filtered events as iCalendar"
              title="Export filtered"
              onClick={() => {
                exportEventsIcs(filtered, categories, `pcmf-events-${year}.ics`);
                toast("Export filtered — iCalendar saved", "success");
              }}
            ><Download size={16} aria-hidden="true" /><span className="hidden sm:inline">Export filtered</span></button>
            {permissions.canManageEvents ? (
              <button type="button" className="btn btn-primary" onClick={() => openQuickAdd()}>
                <Plus size={16} aria-hidden="true" /> Add Event
              </button>
            ) : null}
          </>
        }
      />

      <div className="panel mb-6 grid gap-4 p-4 sm:grid-cols-2 lg:grid-cols-4">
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

      {filtered.length === 0 ? (
        <div className="panel">
          <EmptyState
            title={events.length === 0 ? "The programme is blank" : "No matching events"}
            description={events.length === 0
              ? "Authorised organisers can add the first activity and it will appear here."
              : "Try a different search term, category, status, or year."}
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
                  {items.map((occurrence) => (
                    <li key={occurrence.occurrenceId}>
                      <Link
                        href={`/events/${occurrence.event.id}?date=${occurrence.date}`}
                        className="flex min-h-[72px] flex-wrap items-center gap-3 px-4 py-3 transition-colors hover:bg-surface-2/60 sm:flex-nowrap"
                      >
                        <span className="w-16 shrink-0 text-center">
                          <span className="block editorial-title text-2xl leading-none text-ink">{occurrence.date.slice(8)}</span>
                          <span className="block text-[10px] font-semibold uppercase text-faint">
                            {formatDisplayDate(occurrence.date, "EEE")}
                          </span>
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold text-ink">{occurrence.event.title}</span>
                          <span className="mt-0.5 block truncate text-xs text-muted">
                            {occurrence.event.allDay ? "All day" : `${formatTime(occurrence.event.startTime, settings.timeFormat)} – ${formatTime(occurrence.event.endTime, settings.timeFormat)}`}
                            {occurrence.event.location ? ` · ${occurrence.event.location}` : ""}
                            {occurrence.event.coordinator ? ` · ${occurrence.event.coordinator}` : ""}
                          </span>
                        </span>
                        <span className={cn("chip", STATUS_CLASSES[occurrence.event.status])}>{STATUS_LABELS[occurrence.event.status]}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </>
  );
}
