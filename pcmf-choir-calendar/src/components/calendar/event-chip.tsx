"use client";

import Link from "next/link";
import { Ban, CircleDashed, Clock3 } from "lucide-react";
import type { EventCategory, EventOccurrence } from "@/types";
import { useApp } from "@/components/providers/app-provider";
import { CATEGORY_COLORS } from "@/lib/categories";
import { formatTime } from "@/lib/dates";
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
  const color = CATEGORY_COLORS[categories.find((item) => item.id === event.categoryId)?.colorKey ?? "sage"] ?? CATEGORY_COLORS.sage!;
  const background = resolvedTheme === "dark" ? color.bgDark : color.bg;
  const foreground = resolvedTheme === "dark" ? color.textDark : color.text;
  const statusIcon = event.status === "cancelled"
    ? <Ban size={11} aria-label={STATUS_LABELS[event.status]} />
    : event.status === "postponed"
      ? <Clock3 size={11} aria-label={STATUS_LABELS[event.status]} />
      : event.status === "draft" || event.status === "proposed"
        ? <CircleDashed size={11} aria-label={STATUS_LABELS[event.status]} />
        : null;

  return (
    <Link
      href={`/events/${event.id}?date=${date}`}
      title={`${event.title} · ${STATUS_LABELS[event.status]}${showTime && !event.allDay ? ` · ${formatTime(event.startTime, settings.timeFormat)}` : ""}`}
      style={{ backgroundColor: background, color: foreground }}
      className={cn(
        "flex min-w-0 items-center gap-1 rounded-[5px] px-1.5 py-1 text-left text-[11px] font-semibold leading-tight transition-[filter] hover:brightness-95",
        compact ? "truncate" : "min-h-6",
        event.status === "cancelled" && "line-through opacity-70",
        className,
      )}
    >
      {showTime && !event.allDay && !compact ? (
        <span className="shrink-0 font-bold tabular-nums opacity-75">{formatTime(event.startTime, settings.timeFormat)}</span>
      ) : null}
      {statusIcon ? <span className="shrink-0 opacity-80" aria-hidden="true">{statusIcon}</span> : null}
      <span className={cn("min-w-0 truncate", compact && "block")}>{event.title}</span>
      <span className="sr-only">Occurrence {occurrenceId}</span>
    </Link>
  );
}
