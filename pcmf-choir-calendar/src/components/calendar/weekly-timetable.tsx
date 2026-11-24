"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CalendarDays } from "lucide-react";
import type { EventCategory, EventOccurrence } from "@/types";
import { useApp } from "@/components/providers/app-provider";
import { CATEGORY_COLORS } from "@/lib/categories";
import { addDaysToKey, formatTime, occurrenceEndDate, todayKey, WEEKDAY_LABELS } from "@/lib/dates";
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

  const timed = occurrences.filter((item) => !item.event.allDay && occurrenceEndDate(item) === item.date);
  const allDay = occurrences.filter((item) => item.event.allDay || occurrenceEndDate(item) > item.date);
  const hours = timed.flatMap((item) => [Number(item.event.startTime.slice(0, 2)), Number(item.event.endTime.slice(0, 2)) + (item.event.endTime.endsWith("00") ? 0 : 1)]);
  const startHour = Math.max(0, Math.min(6, ...hours));
  const endHour = Math.min(24, Math.max(22, ...hours));
  const hourHeight = 56;
  const totalHeight = (endHour - startHour) * hourHeight;

  return (
    <div className="panel overflow-hidden" data-no-print>
      <p className="border-b border-line bg-surface-2/50 px-4 py-2 text-[11px] text-muted">
        Monday – Sunday · Times shown in Africa/Nairobi. Swipe sideways on smaller screens to see all seven days.
      </p>
      <div className="overflow-x-auto">
        <div className="min-w-[920px]">
          <div className="grid grid-cols-[64px_repeat(7,minmax(0,1fr))] border-b border-line">
            <div className="border-r border-line" />
            {days.map((date, index) => {
              const parsed = new Date(`${date}T00:00:00`);
              const isToday = date === now.date;
              return (
                <button
                  key={date}
                  type="button"
                  onClick={() => onSelectDate(date)}
                  className={cn("flex flex-col items-center border-r border-line px-2 py-2.5 last:border-r-0 hover:bg-surface-2", isToday && "bg-brand-soft/60")}
                >
                  <span className="text-[10px] font-bold uppercase tracking-[0.1em] text-muted">{WEEKDAY_LABELS[index]}</span>
                  <span className={cn("mt-1 flex h-7 w-7 items-center justify-center rounded-full text-sm font-semibold tabular-nums", isToday ? "bg-brand text-bg" : "text-ink")}>{parsed.getDate()}</span>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-[64px_repeat(7,minmax(0,1fr))] border-b border-line bg-surface-2/25">
            <div className="flex items-center justify-center border-r border-line px-2 py-2 text-[10px] font-semibold uppercase tracking-wide text-faint">All day</div>
            {days.map((date) => (
              <div key={date} className="min-h-11 border-r border-line p-1 last:border-r-0">
                {allDay.filter((item) => date >= item.date && date <= occurrenceEndDate(item)).map((item) => {
                  const color = CATEGORY_COLORS[categories.find((category) => category.id === item.event.categoryId)?.colorKey ?? "sage"] ?? CATEGORY_COLORS.sage!;
                  return (
                    <Link
                      key={item.occurrenceId}
                      href={`/events/${item.event.id}?date=${date}`}
                      className="mb-1 block truncate rounded px-1.5 py-1 text-[10px] font-semibold"
                      style={{ backgroundColor: resolvedTheme === "dark" ? color.bgDark : color.bg, color: resolvedTheme === "dark" ? color.textDark : color.text }}
                      title={`${item.event.title} · ${STATUS_LABELS[item.event.status]}`}
                    >
                      {item.event.title}
                    </Link>
                  );
                })}
              </div>
            ))}
          </div>

          <div className="relative grid grid-cols-[64px_repeat(7,minmax(0,1fr))]" style={{ height: totalHeight + 24 }}>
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
              return (
                <div key={date} className={cn("relative border-r border-line last:border-r-0", date === now.date && "bg-brand-soft/20")}>
                  {Array.from({ length: endHour - startHour }, (_, index) => (
                    <div key={index} className="absolute inset-x-0 border-t border-line/70" style={{ top: index * hourHeight }} />
                  ))}
                  {date === now.date ? (
                    <div className="pointer-events-none absolute inset-x-0 z-10 border-t border-danger" style={{ top: (Number(now.time.slice(0, 2)) - startHour) * hourHeight + (Number(now.time.slice(3, 5)) / 60) * hourHeight }} />
                  ) : null}
                  {dayItems.map((item) => {
                    const placement = placements.get(item.occurrenceId) ?? { column: 0, columns: 1 };
                    const startMinutes = Number(item.event.startTime.slice(0, 2)) * 60 + Number(item.event.startTime.slice(3, 5));
                    const endMinutes = Math.max(startMinutes + 30, Number(item.event.endTime.slice(0, 2)) * 60 + Number(item.event.endTime.slice(3, 5)));
                    const color = CATEGORY_COLORS[categories.find((category) => category.id === item.event.categoryId)?.colorKey ?? "sage"] ?? CATEGORY_COLORS.sage!;
                    const width = 96 / placement.columns;
                    return (
                      <Link
                        key={item.occurrenceId}
                        href={`/events/${item.event.id}?date=${date}`}
                        className="absolute overflow-hidden rounded-md border-l-[3px] px-1.5 py-1 text-[10px] font-semibold leading-tight shadow-sm transition-transform hover:z-20 hover:scale-[1.01]"
                        style={{
                          top: ((startMinutes / 60) - startHour) * hourHeight + 1,
                          height: Math.max(24, ((endMinutes - startMinutes) / 60) * hourHeight - 2),
                          left: `calc(${2 + placement.column * width}% )`,
                          width: `calc(${width}% - 4px)`,
                          backgroundColor: resolvedTheme === "dark" ? color.bgDark : color.bg,
                          color: resolvedTheme === "dark" ? color.textDark : color.text,
                          borderLeftColor: resolvedTheme === "dark" ? color.textDark : color.text,
                        }}
                        title={`${item.event.title} · ${formatTime(item.event.startTime, settings.timeFormat)}–${formatTime(item.event.endTime, settings.timeFormat)} · ${STATUS_LABELS[item.event.status]}`}
                      >
                        <span className="block truncate">{item.event.title}</span>
                        <span className="block truncate opacity-75">{formatTime(item.event.startTime, settings.timeFormat)}</span>
                      </Link>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      </div>
      <div className="flex items-center justify-between border-t border-line px-4 py-3 text-xs text-muted">
        <span className="flex items-center gap-2"><CalendarDays size={14} aria-hidden="true" /> {timed.length} timed {timed.length === 1 ? "activity" : "activities"} this week</span>
        <button type="button" className="font-semibold text-brand-text hover:underline" onClick={() => onSelectDate(todayKey())}>Open today</button>
      </div>
    </div>
  );
}
