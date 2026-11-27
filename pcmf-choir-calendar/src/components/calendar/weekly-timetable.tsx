"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CalendarDays } from "lucide-react";
import type { EventCategory, EventOccurrence } from "@/types";
import { useApp } from "@/components/providers/app-provider";
import { categoryAccent, categoryName, STATUS_TONES } from "@/lib/calendar-style";
import { addDaysToKey, formatDisplayDate, formatTime, fromDateKey, occurrenceSlotDate, todayKey, WEEKDAY_LABELS } from "@/lib/dates";
import { canonicalEndDate, canonicalOccurrences } from "@/lib/export";
import { STATUS_LABELS } from "@/lib/permissions";
import { cn } from "@/lib/utils";

interface WeeklyTimetableProps {
  weekStart: string;
  occurrences: EventOccurrence[];
  categories: EventCategory[];
  onSelectDate: (date: string) => void;
}

type Placement = { column: number; columns: number };

function layoutDay(items: EventOccurrence[]): Map<string, Placement> {
  const result = new Map<string, Placement>();
  const sorted = [...items].sort((a, b) => a.event.startTime.localeCompare(b.event.startTime));
  let cluster: EventOccurrence[] = [];
  let clusterEnd = "";

  const flush = () => {
    if (cluster.length === 0) return;
    const columns: EventOccurrence[][] = [];
    for (const item of cluster) {
      let placed = false;
      for (const column of columns) {
        const last = column[column.length - 1]!;
        if (last.event.endTime <= item.event.startTime) {
          column.push(item);
          result.set(item.occurrenceId, { column: columns.indexOf(column), columns: 0 });
          placed = true;
          break;
        }
      }
      if (!placed) {
        columns.push([item]);
        result.set(item.occurrenceId, { column: columns.length - 1, columns: 0 });
      }
    }
    for (const item of cluster) {
      const placement = result.get(item.occurrenceId)!;
      result.set(item.occurrenceId, { ...placement, columns: columns.length });
    }
    cluster = [];
    clusterEnd = "";
  };

  for (const item of sorted) {
    if (cluster.length > 0 && item.event.startTime >= clusterEnd) flush();
    cluster.push(item);
    if (!clusterEnd || item.event.endTime > clusterEnd) clusterEnd = item.event.endTime;
  }
  flush();
  return result;
}

export function WeeklyTimetable({ weekStart, occurrences, categories, onSelectDate }: WeeklyTimetableProps) {
  const { resolvedTheme, settings } = useApp();
  const [now, setNow] = useState(() => ({ date: todayKey(), time: "00:00" }));
  useEffect(() => {
    const tick = () => {
      const parts = new Intl.DateTimeFormat("en-GB", {
        timeZone: "Africa/Nairobi", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
      }).format(new Date());
      setNow({ date: todayKey(), time: parts });
    };
    tick();
    const timer = window.setInterval(tick, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const days = Array.from({ length: 7 }, (_, index) => addDaysToKey(weekStart, index));
  const canonical = canonicalOccurrences(occurrences);
  const timed = canonical.filter((item) => !item.event.allDay && canonicalEndDate(item) === item.date);
  const allDay = canonical.filter((item) => item.event.allDay || canonicalEndDate(item) > item.date);
  const hours = timed.flatMap((item) => [Number(item.event.startTime.slice(0, 2)), Number(item.event.endTime.slice(0, 2)) + (item.event.endTime.endsWith("00") ? 0 : 1)]);
  const startHour = Math.max(0, Math.min(6, ...hours));
  const endHour = Math.min(24, Math.max(22, ...hours));
  const hourHeight = 56;
  const totalHeight = (endHour - startHour) * hourHeight;
  const nowMinutes = Number(now.time.slice(0, 2)) * 60 + Number(now.time.slice(3, 5));
  const nowOffset = Math.max(0, Math.min(totalHeight, ((nowMinutes / 60) - startHour) * hourHeight));

  return (
    <div className="panel overflow-hidden bg-surface" data-no-print>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-surface-subtle px-4 py-2.5">
        <p className="text-[11px] font-medium text-muted">Monday – Sunday · Times shown in Africa/Nairobi.</p>
        <p className="text-[11px] text-faint">{timed.length} timed {timed.length === 1 ? "activity" : "activities"}</p>
      </div>

      <div className="xl:hidden">
        {days.map((date, index) => {
          const dayAllDay = allDay.filter((item) => date >= item.date && date <= canonicalEndDate(item));
          const dayTimed = timed.filter((item) => item.date === date);
          const dayItems = [...dayAllDay, ...dayTimed];
          const isToday = date === now.date;
          return (
            <section key={date} className="border-b border-line px-4 py-4 last:border-b-0" aria-label={`${formatDisplayDate(date, "EEEE d MMMM")} agenda`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => onSelectDate(date)}
                  aria-label={`Open ${formatDisplayDate(date, "EEEE d MMMM yyyy")} in day view`}
                  className={cn(
                    "flex min-h-10 items-center gap-2 rounded-lg px-2 text-sm font-semibold transition-colors",
                    isToday ? "bg-accent-soft text-accent-text" : "text-ink hover:bg-surface-muted",
                  )}
                >
                  <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted">{WEEKDAY_LABELS[index]}</span>
                  <span className="tabular-nums">{fromDateKey(date).getDate()}</span>
                </button>
                {isToday ? <span className="chip bg-accent text-on-accent">Today</span> : null}
              </div>
              {dayItems.length === 0 ? (
                <p className="py-3 text-xs text-faint">Nothing scheduled.</p>
              ) : (
                <ul className="mt-2 space-y-2">
                  {dayItems.map((item) => (
                    <li key={item.occurrenceId} className="flex flex-wrap items-start gap-x-3 gap-y-2 rounded-xl border border-line bg-surface-subtle/60 p-3">
                      <span className="w-16 shrink-0 text-xs font-semibold tabular-nums text-accent-text">
                        {item.event.allDay || canonicalEndDate(item) > item.date ? "All day" : formatTime(item.event.startTime, settings.timeFormat)}
                      </span>
                      <span className="min-w-0 flex-1">
                        <Link href={`/events/${item.event.id}?date=${occurrenceSlotDate(item.occurrenceId, item.date)}`} className="block break-words text-sm font-semibold text-ink hover:text-accent-text">{item.event.title}</Link>
                        <span className="mt-0.5 block text-xs text-muted">
                          {categoryName(item.event.categoryId, categories)}{item.event.location ? ` · ${item.event.location}` : ""}
                        </span>
                      </span>
                      <span className={cn("chip", STATUS_TONES[item.event.status])}>{STATUS_LABELS[item.event.status]}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>

      <div className="hidden overflow-x-auto xl:block">
        <div className="min-w-[920px]">
          <div className="grid grid-cols-[64px_repeat(7,minmax(0,1fr))] border-b border-line">
            <div className="border-r border-line" />
            {days.map((date, index) => {
              const isToday = date === now.date;
              return (
                <button
                  key={date}
                  type="button"
                  onClick={() => onSelectDate(date)}
                  aria-label={`Open ${formatDisplayDate(date, "EEEE d MMMM yyyy")} in day view`}
                  aria-current={isToday ? "date" : undefined}
                  className={cn("flex min-h-14 flex-col items-center border-r border-line px-2 py-2 transition-colors last:border-r-0 hover:bg-surface-muted", isToday && "bg-accent-soft/60")}
                >
                  <span className="text-[10px] font-bold uppercase tracking-[0.1em] text-muted">{WEEKDAY_LABELS[index]}</span>
                  <span className={cn("mt-1 flex h-8 w-8 items-center justify-center rounded-full text-sm font-semibold tabular-nums", isToday ? "bg-accent text-on-accent" : "text-ink")}>{fromDateKey(date).getDate()}</span>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-[64px_repeat(7,minmax(0,1fr))] border-b border-line bg-surface-subtle/60">
            <div className="flex items-center justify-center border-r border-line px-2 py-2 text-[10px] font-semibold uppercase tracking-wide text-faint">All day</div>
            {days.map((date) => (
              <div key={date} className="min-h-12 border-r border-line p-1 last:border-r-0">
                {allDay.filter((item) => date >= item.date && date <= canonicalEndDate(item)).map((item) => (
                  <Link
                    key={item.occurrenceId}
                    href={`/events/${item.event.id}?date=${occurrenceSlotDate(item.occurrenceId, item.date)}`}
                    title={`${item.event.title} · ${categoryName(item.event.categoryId, categories)} · ${STATUS_LABELS[item.event.status]}`}
                    style={{ borderLeftColor: categoryAccent(item.event.categoryId, categories, resolvedTheme) }}
                    className="mb-1 flex min-h-8 items-center rounded border-l-2 bg-accent-soft px-1.5 py-1 text-[10px] font-semibold text-accent-text transition-colors hover:bg-accent-soft/70"
                  >
                    <span className="min-w-0 break-words">{item.event.title}</span>
                    {item.event.status !== "confirmed" ? <span className="sr-only">{STATUS_LABELS[item.event.status]}</span> : null}
                  </Link>
                ))}
              </div>
            ))}
          </div>

          <div className="relative grid grid-cols-[64px_repeat(7,minmax(0,1fr))]" style={{ height: totalHeight + 24 }} role="group" aria-label="Weekly timetable">
            <div className="relative border-r border-line">
              {Array.from({ length: endHour - startHour }, (_, index) => (
                <div key={index} className="absolute left-0 right-0 flex justify-end pr-2 text-[10px] font-medium tabular-nums text-faint" style={{ top: index * hourHeight - 6 }}>
                  {formatTime(`${String(startHour + index).padStart(2, "0")}:00`, settings.timeFormat)}
                </div>
              ))}
            </div>
            {days.map((date) => {
              const dayItems = timed.filter((item) => item.date === date);
              const placements = layoutDay(dayItems);
              const isToday = date === now.date;
              return (
                <div key={date} className={cn("relative min-w-0 border-r border-line last:border-r-0", isToday && "bg-accent-soft/20")}>
                  {Array.from({ length: endHour - startHour }, (_, index) => (
                    <div key={index} className="absolute inset-x-0 border-t border-line" style={{ top: index * hourHeight }} aria-hidden="true" />
                  ))}
                  {isToday ? (
                    <div className="pointer-events-none absolute inset-x-0 z-10 border-t-2 border-critical" style={{ top: nowOffset }} aria-hidden="true" />
                  ) : null}
                  {dayItems.map((item) => {
                    const placement = placements.get(item.occurrenceId) ?? { column: 0, columns: 1 };
                    const startMinutes = Number(item.event.startTime.slice(0, 2)) * 60 + Number(item.event.startTime.slice(3, 5));
                    const endMinutes = Math.max(startMinutes + 30, Number(item.event.endTime.slice(0, 2)) * 60 + Number(item.event.endTime.slice(3, 5)));
                    const width = 96 / placement.columns;
                    return (
                      <Link
                        key={item.occurrenceId}
                        href={`/events/${item.event.id}?date=${occurrenceSlotDate(item.occurrenceId, item.date)}`}
                        title={`${item.event.title} · ${categoryName(item.event.categoryId, categories)} · ${STATUS_LABELS[item.event.status]}`}
                        style={{
                          top: ((startMinutes / 60) - startHour) * hourHeight + 1,
                          height: Math.max(24, ((endMinutes - startMinutes) / 60) * hourHeight - 2),
                          left: `calc(${2 + placement.column * width}% )`,
                          width: `calc(${width}% - 4px)`,
                          borderLeftColor: categoryAccent(item.event.categoryId, categories, resolvedTheme),
                        }}
                        className="absolute overflow-hidden rounded-md border-l-2 bg-surface-muted px-1.5 py-1 text-[10px] font-semibold leading-tight text-ink transition-colors hover:bg-accent-soft focus-visible:bg-accent-soft"
                      >
                        <span className="block break-words">{item.event.title}</span>
                        <span className="block truncate text-accent-text">{formatTime(item.event.startTime, settings.timeFormat)}</span>
                        {item.event.status !== "confirmed" ? <span className="block truncate text-[9px] font-medium text-muted">{STATUS_LABELS[item.event.status]}</span> : null}
                      </Link>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-3 text-xs text-muted">
        <span className="flex items-center gap-2"><CalendarDays size={14} aria-hidden="true" /> {timed.length} timed {timed.length === 1 ? "activity" : "activities"} this week</span>
        <button type="button" className="btn btn-ghost btn-sm min-h-11 px-2" onClick={() => onSelectDate(todayKey())}>Open today</button>
      </div>
    </div>
  );
}
