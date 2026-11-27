"use client";

import Link from "next/link";
import { Ban, CircleDashed, Clock3 } from "lucide-react";
import type { EventCategory, EventOccurrence } from "@/types";
import { useApp } from "@/components/providers/app-provider";
import { categoryAccent, categoryName } from "@/lib/calendar-style";
import { formatTime, occurrenceSlotDate } from "@/lib/dates";
import { STATUS_LABELS } from "@/lib/permissions";
import { cn } from "@/lib/utils";

interface EventChipProps {
  occurrence: EventOccurrence;
  categories: EventCategory[];
  compact?: boolean;
  showTime?: boolean;
  className?: string;
}

export function EventChip({ occurrence, categories, compact, showTime = true, className }: EventChipProps) {
  const { resolvedTheme, settings } = useApp();
  const { event, date, occurrenceId } = occurrence;
  const accent = categoryAccent(event.categoryId, categories, resolvedTheme);
  const status = STATUS_LABELS[event.status];
  const time = event.allDay ? "All day" : formatTime(event.startTime, settings.timeFormat);
  const label = [event.title, categoryName(event.categoryId, categories), status, time].join(" · ");
  const statusIcon = event.status === "cancelled"
    ? <Ban size={11} aria-hidden="true" />
    : event.status === "postponed"
      ? <Clock3 size={11} aria-hidden="true" />
      : event.status === "draft" || event.status === "proposed"
        ? <CircleDashed size={11} aria-hidden="true" />
        : null;

  return (
    <Link
      href={`/events/${event.id}?date=${occurrenceSlotDate(occurrenceId, date)}`}
      title={label}
      style={{ borderLeftColor: accent }}
      className={cn(
        "flex min-w-0 items-center gap-1.5 rounded-md border-l-2 bg-surface-muted px-1.5 py-1 text-left text-[11px] font-medium leading-tight text-ink transition-colors hover:bg-accent-soft focus-visible:bg-accent-soft sm:text-xs",
        compact ? "max-w-full min-h-11" : "min-h-8",
        event.status === "cancelled" && "opacity-80",
        className,
      )}
    >
      {showTime && !event.allDay && !compact ? (
        <span className="shrink-0 font-semibold tabular-nums text-accent-text">{time}</span>
      ) : null}
      {statusIcon ? <span className="shrink-0 text-muted">{statusIcon}</span> : null}
      <span className={cn("min-w-0", compact ? "break-words" : "truncate", event.status === "cancelled" && "line-through")}>{event.title}</span>
      {event.status !== "confirmed" && !compact ? (
        <span className="shrink-0 text-[10px] font-semibold text-muted">{status}</span>
      ) : null}
      {event.status !== "confirmed" && compact ? <span className="sr-only">{status}</span> : null}
      <span className="sr-only">Occurrence {occurrenceId}</span>
    </Link>
  );
}
