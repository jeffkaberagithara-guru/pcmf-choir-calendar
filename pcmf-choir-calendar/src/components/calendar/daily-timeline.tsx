"use client";

import Link from "next/link";
import { BookOpen, Clock3, MapPin, Plus, UserRound } from "lucide-react";
import type { EventCategory, EventOccurrence } from "@/types";
import { useApp } from "@/components/providers/app-provider";
import { EmptyState } from "@/components/ui/empty-state";
import { categoryAccent, categoryName, STATUS_TONES } from "@/lib/calendar-style";
import { formatDisplayDate, formatTime, occurrenceSlotDate } from "@/lib/dates";
import { canonicalEndDate, canonicalOccurrences } from "@/lib/export";
import { STATUS_LABELS } from "@/lib/permissions";
import { cn } from "@/lib/utils";

interface DailyTimelineProps {
  date: string;
  occurrences: EventOccurrence[];
  categories: EventCategory[];
}

export function DailyTimeline({ date, occurrences, categories }: DailyTimelineProps) {
  const { permissions, openQuickAdd, resolvedTheme, settings } = useApp();
  const canonical = canonicalOccurrences(occurrences);
  const allDay = canonical.filter((item) => item.event.allDay || canonicalEndDate(item) > item.date);
  const timed = [...canonical]
    .filter((item) => !item.event.allDay && canonicalEndDate(item) === item.date)
    .sort((a, b) => a.event.startTime.localeCompare(b.event.startTime));

  return (
    <div className="panel bg-surface px-4 py-5 sm:px-7 sm:py-7">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3 border-b border-line pb-5">
        <div className="min-w-0">
          <p className="eyebrow text-caution-text">{formatDisplayDate(date, "EEEE")}</p>
          <h2 className="editorial-title mt-1 text-2xl text-ink sm:text-3xl">{formatDisplayDate(date, settings.dateFormat)}</h2>
        </div>
        <p className="text-sm text-muted">{canonical.length} {canonical.length === 1 ? "activity" : "activities"}</p>
      </div>

      {allDay.length > 0 ? (
        <section className="mb-7" aria-label="All day and multi-day activities">
          <h3 className="mb-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-faint">All day &amp; multi-day</h3>
          <ul className="grid gap-2 sm:grid-cols-2">
            {allDay.map((item) => (
              <li key={item.occurrenceId}>
                <Link
                  href={`/events/${item.event.id}?date=${occurrenceSlotDate(item.occurrenceId, item.date)}`}
                  className="flex min-h-14 items-center gap-3 rounded-xl border border-line bg-surface-subtle/60 p-3 transition-colors hover:border-line-strong hover:bg-accent-soft/40"
                >
                  <span className="h-9 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: categoryAccent(item.event.categoryId, categories, resolvedTheme) }} aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-ink">{item.event.title}</span>
                    <span className="mt-0.5 block truncate text-xs text-muted">{categoryName(item.event.categoryId, categories)}</span>
                  </span>
                  <span className={cn("chip shrink-0", STATUS_TONES[item.event.status])}>{STATUS_LABELS[item.event.status]}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {timed.length > 0 ? (
        <section aria-label="Timed activities">
          <h3 className="mb-4 text-[11px] font-semibold uppercase tracking-[0.16em] text-faint">Order of the day</h3>
          <ol className="space-y-4">
            {timed.map((item) => (
              <li key={item.occurrenceId} className="grid gap-2 sm:grid-cols-[104px_minmax(0,1fr)] sm:gap-4">
                <div className="flex items-baseline gap-2 sm:flex-col sm:items-end sm:pt-4">
                  <time dateTime={`${item.date}T${item.event.startTime}`} className="text-sm font-semibold tabular-nums text-accent-text">
                    {formatTime(item.event.startTime, settings.timeFormat)}
                  </time>
                  <span className="text-xs tabular-nums text-faint">– {formatTime(item.event.endTime, settings.timeFormat)}</span>
                </div>
                <article className="relative overflow-hidden rounded-xl border border-line bg-surface-subtle/40 p-4 transition-colors hover:border-line-strong">
                  <span className="absolute inset-y-4 left-0 w-1 rounded-full" style={{ backgroundColor: categoryAccent(item.event.categoryId, categories, resolvedTheme) }} aria-hidden="true" />
                  <div className="flex flex-wrap items-start justify-between gap-2 pl-3">
                    <div className="min-w-0">
                      <Link href={`/events/${item.event.id}?date=${occurrenceSlotDate(item.occurrenceId, item.date)}`} className="editorial-title block break-words text-lg text-ink hover:text-accent-text">{item.event.title}</Link>
                      <p className="mt-1 text-xs font-medium text-muted">{categoryName(item.event.categoryId, categories)}</p>
                    </div>
                    <span className={cn("chip shrink-0", STATUS_TONES[item.event.status])}>{STATUS_LABELS[item.event.status]}</span>
                  </div>
                  {item.event.description ? <p className="mt-2 pl-3 text-sm leading-relaxed text-muted">{item.event.description}</p> : null}
                  <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 pl-3 text-xs text-muted">
                    {item.event.location ? <span className="inline-flex items-center gap-1.5"><MapPin size={13} aria-hidden="true" /> {item.event.location}</span> : null}
                    {item.event.coordinator ? <span className="inline-flex items-center gap-1.5"><UserRound size={13} aria-hidden="true" /> {item.event.coordinator}</span> : null}
                    <span className="inline-flex items-center gap-1.5"><Clock3 size={13} aria-hidden="true" /> Africa/Nairobi</span>
                  </div>
                </article>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      {canonical.length === 0 ? (
        <EmptyState
          icon={<BookOpen size={21} aria-hidden="true" />}
          title="A quiet day in the calendar"
          description="No activities have been scheduled for this date. When the choir's programme is added, it will appear here in order."
          action={permissions.canManageEvents ? <button type="button" className="btn btn-primary" onClick={() => openQuickAdd(date)}><Plus size={16} aria-hidden="true" /> Add an activity</button> : undefined}
        />
      ) : null}
    </div>
  );
}
