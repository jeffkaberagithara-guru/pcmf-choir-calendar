"use client";

import Link from "next/link";
import { Plus } from "lucide-react";
import type { EventCategory, EventOccurrence } from "@/types";
import { useApp } from "@/components/providers/app-provider";
import { EmptyState } from "@/components/ui/empty-state";
import { buildAgendaGroups, type AgendaGroup } from "@/lib/agenda";
import { categoryAccent, categoryName, STATUS_TONES } from "@/lib/calendar-style";
import { formatDisplayDate, formatTime, occurrenceSlotDate } from "@/lib/dates";
import { STATUS_LABELS } from "@/lib/permissions";
import { cn } from "@/lib/utils";

interface AgendaViewProps {
  anchor: string;
  occurrences: EventOccurrence[];
  categories: EventCategory[];
}

export function AgendaView({ anchor, occurrences, categories }: AgendaViewProps) {
  const { permissions, openQuickAdd, resolvedTheme, settings } = useApp();
  const groups: AgendaGroup[] = buildAgendaGroups(anchor);

  const assigned = new Map<string, EventOccurrence[]>(groups.map((group) => [group.key, []]));
  for (const item of occurrences) {
    const group = groups.find((candidate) => item.date >= candidate.from && item.date <= candidate.to);
    if (group) assigned.get(group.key)!.push(item);
  }
  const bucketed = groups.map((group) => ({ ...group, items: assigned.get(group.key) ?? [] }));
  const isEmpty = occurrences.length === 0;

  return (
    <div className="space-y-5">
      <div className="panel bg-surface px-4 py-4 sm:px-5">
        <p className="eyebrow text-caution-text">Agenda</p>
        <p className="mt-1 text-sm text-muted">
          From <time dateTime={anchor} className="font-semibold text-ink">{formatDisplayDate(anchor, settings.dateFormat)}</time> · next 12 months
        </p>
      </div>

      {!isEmpty && bucketed.map((group) => (
        <section key={group.key} aria-labelledby={`agenda-${group.key}`} className="panel overflow-hidden bg-surface">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-surface-subtle px-4 py-3">
            <h2 id={`agenda-${group.key}`} className="editorial-title text-lg text-ink">{group.label}</h2>
            <p className="text-xs text-muted">{group.hint} · {group.items.length} {group.items.length === 1 ? "event" : "events"}</p>
          </div>
          {group.items.length === 0 ? (
            <p className="px-4 py-5 text-sm text-faint">Nothing scheduled in this period.</p>
          ) : (
            <ul className="divide-y divide-line">
              {group.items.map((item) => (
                <li key={item.occurrenceId} className="grid gap-2 px-4 py-3 sm:grid-cols-[92px_minmax(0,1fr)_auto] sm:items-center sm:gap-4">
                  <div className="flex items-baseline gap-2 sm:block">
                    <span className="text-xs font-semibold tabular-nums text-accent-text">
                      {item.event.allDay ? "All day" : formatTime(item.event.startTime, settings.timeFormat)}
                    </span>
                    <span className="text-[11px] text-faint sm:mt-0.5 sm:block">{formatDisplayDate(item.date, "EEE d MMM")}</span>
                  </div>
                  <div className="min-w-0">
                    <Link href={`/events/${item.event.id}?date=${occurrenceSlotDate(item.occurrenceId, item.date)}`} className="break-words text-sm font-semibold text-ink hover:text-accent-text">{item.event.title}</Link>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2 w-2 rounded-full" style={{ backgroundColor: categoryAccent(item.event.categoryId, categories, resolvedTheme) }} aria-hidden="true" />
                        {categoryName(item.event.categoryId, categories)}
                      </span>
                      {item.event.location ? <span>{item.event.location}</span> : null}
                      {item.event.coordinator ? <span>{item.event.coordinator}</span> : null}
                    </p>
                  </div>
                  <span className={cn("chip justify-self-start", STATUS_TONES[item.event.status])}>{STATUS_LABELS[item.event.status]}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}

      {isEmpty ? (
        <div className="panel bg-surface">
          <EmptyState
            title="No upcoming activities"
            description="Nothing is scheduled from this date onward. Authorised organisers can add the next choir activity."
            action={permissions.canManageEvents ? <button type="button" className="btn btn-primary btn-sm" onClick={() => openQuickAdd(anchor)}><Plus size={15} aria-hidden="true" /> Add Event</button> : undefined}
          />
        </div>
      ) : null}
    </div>
  );
}
