"use client";

import Link from "next/link";
import { BookOpen, Clock3, MapPin, Plus, UserRound } from "lucide-react";
import type { EventCategory, EventOccurrence } from "@/types";
import { useApp } from "@/components/providers/app-provider";
import { EmptyState } from "@/components/ui/empty-state";
import { CATEGORY_COLORS } from "@/lib/categories";
import { formatDisplayDate, formatTime, occurrenceEndDate } from "@/lib/dates";
import { STATUS_CLASSES, STATUS_LABELS } from "@/lib/permissions";
import { cn } from "@/lib/utils";

interface DailyTimelineProps {
  date: string;
  occurrences: EventOccurrence[];
  categories: EventCategory[];
}

export function DailyTimeline({ date, occurrences, categories }: DailyTimelineProps) {
  const { permissions, openQuickAdd, settings } = useApp();
  const allDay = occurrences.filter((item) => item.event.allDay || occurrenceEndDate(item) > item.date);
  const timed = occurrences.filter((item) => !item.event.allDay && occurrenceEndDate(item) === item.date);

  return (
    <div className="panel px-4 py-5 sm:px-7 sm:py-7">
      <div className="mb-6 flex items-center justify-between gap-3 border-b border-line pb-5">
        <div>
          <p className="eyebrow">{new Date(`${date}T00:00:00`).toLocaleDateString("en-GB", { weekday: "long" })}</p>
          <h2 className="editorial-title mt-1 text-2xl text-ink sm:text-3xl">{formatDisplayDate(date, settings.dateFormat)}</h2>
        </div>
        <p className="text-sm text-muted">{occurrences.length} {occurrences.length === 1 ? "activity" : "activities"}</p>
      </div>

      {allDay.length > 0 ? (
        <section className="mb-7">
          <h3 className="mb-3 text-[11px] font-bold uppercase tracking-[0.14em] text-faint">All day & multi-day</h3>
          <div className="grid gap-2 sm:grid-cols-2">
            {allDay.map((item) => {
              const color = CATEGORY_COLORS[categories.find((category) => category.id === item.event.categoryId)?.colorKey ?? "sage"] ?? CATEGORY_COLORS.sage!;
              return (
                <Link key={item.occurrenceId} href={`/events/${item.event.id}?date=${item.date}`} className="flex items-center gap-3 rounded-xl border border-line p-3 hover:border-brand/40">
                  <span className="h-9 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: color.text }} aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-ink">{item.event.title}</span>
                    <span className="block truncate text-xs text-muted">{categories.find((category) => category.id === item.event.categoryId)?.name ?? "Uncategorised"}</span>
                  </span>
                  <span className={cn("chip", STATUS_CLASSES[item.event.status])}>{STATUS_LABELS[item.event.status]}</span>
                </Link>
              );
            })}
          </div>
        </section>
      ) : null}

      {timed.length > 0 ? (
        <section>
          <h3 className="mb-4 text-[11px] font-bold uppercase tracking-[0.14em] text-faint">Order of the day</h3>
          <ol className="relative space-y-5 border-l border-line pl-5 sm:pl-8">
            {timed.map((item) => {
              const color = CATEGORY_COLORS[categories.find((category) => category.id === item.event.categoryId)?.colorKey ?? "sage"] ?? CATEGORY_COLORS.sage!;
              return (
                <li key={item.occurrenceId} className="relative">
                  <span className="absolute -left-[26px] top-1.5 h-3 w-3 rounded-full border-2 border-bg sm:-left-[38px]" style={{ backgroundColor: color.text }} aria-hidden="true" />
                  <div className="rounded-xl border border-line p-4 transition-colors hover:border-brand/40">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-bold tabular-nums text-brand-text">
                          {formatTime(item.event.startTime, settings.timeFormat)} – {formatTime(item.event.endTime, settings.timeFormat)}
                        </p>
                        <Link href={`/events/${item.event.id}?date=${item.date}`} className="editorial-title mt-1 block text-lg text-ink hover:underline">{item.event.title}</Link>
                      </div>
                      <span className={cn("chip", STATUS_CLASSES[item.event.status])}>{STATUS_LABELS[item.event.status]}</span>
                    </div>
                    {item.event.description ? <p className="mt-2 text-sm leading-relaxed text-muted">{item.event.description}</p> : null}
                    <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-muted">
                      {item.event.location ? <span className="flex items-center gap-1.5"><MapPin size={13} aria-hidden="true" /> {item.event.location}</span> : null}
                      {item.event.coordinator ? <span className="flex items-center gap-1.5"><UserRound size={13} aria-hidden="true" /> {item.event.coordinator}</span> : null}
                      <span className="flex items-center gap-1.5"><Clock3 size={13} aria-hidden="true" /> Africa/Nairobi</span>
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      ) : null}

      {occurrences.length === 0 ? (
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
