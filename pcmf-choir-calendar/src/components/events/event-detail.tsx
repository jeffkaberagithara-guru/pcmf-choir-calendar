"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft, CalendarDays, ClipboardList, Clock3, Copy, Download, MapPin, Paperclip,
  Pencil, Trash2, UserRound, UsersRound,
} from "lucide-react";
import { useApp } from "@/components/providers/app-provider";
import {
  useAllCategories, useEvents, useFollowUps, useResponsibilities,
} from "@/hooks/use-choir-data";
import { Dialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Field, SelectInput } from "@/components/ui/field";
import { PageHeader } from "@/components/ui/page-header";
import { EventEditorDialog } from "@/components/events/event-editor-dialog";
import { safeAttachmentHref } from "@/lib/attachments";
import { categoryColor } from "@/lib/categories";
import {
  eventDateRange, expandOccurrences, formatDisplayDate, formatTime, isValidDateKey, occurrenceEndDate,
  occurrenceSlotDate,
} from "@/lib/dates";
import {
  deleteEvent, duplicateEvent, setEventStatus, type EditScope,
} from "@/lib/offline/repository";
import {
  EVENT_STATUSES, STATUS_CLASSES, STATUS_LABELS, TASK_STATUS_CLASSES, TASK_STATUS_LABELS,
} from "@/lib/permissions";
import { cn } from "@/lib/utils";
import type { EventStatus } from "@/types";

interface Props {
  id: string;
  occurrenceDate: string | null;
  backHref?: string;
}

export function EventDetail({ id, occurrenceDate, backHref = "/events" }: Props) {
  const router = useRouter();
  const { permissions, settings, session, toast } = useApp();
  const events = useEvents();
  const followUps = useFollowUps();
  const responsibilities = useResponsibilities();
  const categories = useAllCategories();
  const [editing, setEditing] = useState(false);
  const [statusOpen, setStatusOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [nextStatus, setNextStatus] = useState<EventStatus>("confirmed");
  const [statusScope, setStatusScope] = useState<EditScope>("all");
  const [deleteScope, setDeleteScope] = useState<EditScope>("all");
  const [busy, setBusy] = useState(false);

  const event = events.find((item) => item.id === id);
  const { validOccurrenceDate, slotDate } = useMemo(() => {
    if (!event || !occurrenceDate || !isValidDateKey(occurrenceDate)) {
      return { validOccurrenceDate: null, slotDate: event?.startDate ?? "" };
    }
    const matches = expandOccurrences([event], occurrenceDate, occurrenceDate, { includeMultiDayDates: true });
    const match = matches.find((item) => item.date === occurrenceDate);
    return {
      validOccurrenceDate: match ? occurrenceDate : null,
      slotDate: match ? occurrenceSlotDate(match.occurrenceId, occurrenceDate) : event.startDate,
    };
  }, [event, occurrenceDate]);

  if (!event) {
    return (
      <div className="panel">
        <EmptyState
          title="Event not found"
          description="This event may have been removed from this device, or the link may be outdated."
          action={<Link href={backHref} className="btn btn-primary btn-sm">Back to events</Link>}
        />
      </div>
    );
  }

  if (event.visibility === "private" && !permissions.canViewPrivate) {
    return (
      <div className="panel">
        <EmptyState
          title="Private event"
          description="This activity is only visible to organisers."
          action={<Link href="/calendar" className="btn btn-secondary btn-sm">Back to calendar</Link>}
        />
      </div>
    );
  }

  const category = categories.find((item) => item.id === event.categoryId);
  const color = categoryColor(event.categoryId, categories);
  const recurring = event.recurrence.frequency !== "none" && !event.isException;
  const canScope = recurring && Boolean(validOccurrenceDate);
  const relatedTasks = followUps.filter((task) => task.eventId === event.id);
  const relatedResponsibilities = responsibilities.filter((item) => item.eventId === event.id);
  const displayDate = validOccurrenceDate ?? event.startDate;
  const displayEndDate = occurrenceEndDate({ event, date: displayDate });

  const changeStatus = async () => {
    setBusy(true);
    try {
      await setEventStatus(event.id, nextStatus, canScope ? statusScope : "all", canScope && statusScope !== "all" ? slotDate : null, session?.displayName);
      toast("Status updated", "success");
      setStatusOpen(false);
    } catch {
      toast("The status could not be updated", "error");
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      await deleteEvent(event.id, canScope ? deleteScope : "all", canScope && deleteScope !== "all" ? slotDate : null, session?.displayName);
      toast("Event deleted", "success");
      router.push(backHref);
    } catch {
      toast("The event could not be deleted", "error");
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const created = await duplicateEvent(event.id, validOccurrenceDate ? slotDate : null, session?.displayName);
      if (created) {
        toast("Event duplicated", "success");
        router.push(`/events/${created.id}`);
      } else {
        toast("The event could not be duplicated", "error");
      }
    } catch {
      toast("The event could not be duplicated. Please try again.", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Link href={backHref} className="mb-5 inline-flex items-center gap-2 text-sm text-muted hover:text-accent-text">
        <ArrowLeft size={16} aria-hidden="true" /> All events
      </Link>

      <PageHeader
        eyebrow={category?.name ?? "Choir activity"}
        title={event.title}
        description={`${eventDateRange(event, settings.dateFormat)}${recurring ? " · Repeats" : ""}`}
        actions={permissions.canManageEvents ? (
          <>
            <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => void copy()} aria-label="Duplicate event"><Copy size={15} aria-hidden="true" /><span className="hidden sm:inline">Duplicate</span></button>
            <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => { setNextStatus(event.status); setStatusScope("all"); setStatusOpen(true); }}><CalendarDays size={15} aria-hidden="true" /> Status</button>
            <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => setEditing(true)}><Pencil size={15} aria-hidden="true" /> Edit</button>
            <button type="button" className="btn btn-danger" disabled={busy} onClick={() => { setDeleteScope("all"); setDeleteOpen(true); }} aria-label="Delete event"><Trash2 size={16} aria-hidden="true" /><span className="hidden sm:inline">Delete</span></button>
          </>
        ) : undefined}
      />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-5">
          <section className="panel overflow-hidden">
            <div className="h-1.5" style={{ backgroundColor: color.text }} aria-hidden="true" />
            <div className="p-5 sm:p-7">
              <div className="flex flex-wrap items-center gap-2">
                <span className={cn("chip", STATUS_CLASSES[event.status])}>{STATUS_LABELS[event.status]}</span>
                {event.visibility === "private" ? <span className="chip bg-surface-subtle text-muted">Private</span> : null}
                {event.isException ? <span className="chip bg-caution-soft text-caution-text">Series exception</span> : null}
              </div>
              <p className="mt-5 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.08em] text-muted">
                <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: color.text }} aria-hidden="true" />
                {category?.name ?? "Uncategorised"}
              </p>
              <dl className="mt-4 grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-line bg-surface-subtle p-3.5">
                  <dt className="eyebrow">Date</dt>
                  <dd className="mt-1.5 text-sm font-semibold text-ink">
                    {formatDisplayDate(displayDate, settings.dateFormat)}{displayEndDate > displayDate ? ` – ${formatDisplayDate(displayEndDate, settings.dateFormat)}` : ""}
                  </dd>
                </div>
                <div className="rounded-xl border border-line bg-surface-subtle p-3.5">
                  <dt className="eyebrow">Time</dt>
                  <dd className="mt-1.5 flex items-center gap-2 text-sm font-semibold text-ink">
                    <Clock3 size={15} aria-hidden="true" className="shrink-0 text-faint" />
                    {event.allDay ? "All day" : `${formatTime(event.startTime, settings.timeFormat)} – ${formatTime(event.endTime, settings.timeFormat)}`}
                  </dd>
                </div>
                <div className="rounded-xl border border-line bg-surface-subtle p-3.5">
                  <dt className="eyebrow">Venue</dt>
                  <dd className="mt-1.5 flex items-center gap-2 text-sm text-ink"><MapPin size={15} aria-hidden="true" className="shrink-0 text-faint" /> {event.location || "Not set"}</dd>
                </div>
                <div className="rounded-xl border border-line bg-surface-subtle p-3.5">
                  <dt className="eyebrow">Coordinator</dt>
                  <dd className="mt-1.5 flex items-center gap-2 text-sm text-ink"><UserRound size={15} aria-hidden="true" className="shrink-0 text-faint" /> {event.coordinator || "Not assigned"}</dd>
                </div>
              </dl>
              <div className="mt-7 border-t border-line pt-5">
                <p className="eyebrow">Description</p>
                <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-ink">
                  {event.description || "No description has been recorded for this activity."}
                </p>
              </div>
            </div>
          </section>

          {event.assignedPeople.length > 0 ? (
            <section className="panel p-5 sm:p-7">
              <p className="eyebrow">Assigned people</p>
              <ul className="mt-3 flex flex-wrap gap-2">
                {event.assignedPeople.map((person) => (
                  <li key={person} className="chip bg-surface-muted text-ink">
                    <UsersRound size={13} aria-hidden="true" className="text-faint" /> {person}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {event.attachments.length > 0 ? (
            <section className="panel p-5 sm:p-7">
              <p className="eyebrow">Attachments</p>
              <ul className="mt-3 space-y-2">
                {event.attachments.map((attachment) => {
                  const href = safeAttachmentHref(attachment.dataUrl || attachment.url);
                  return (
                    <li key={attachment.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-surface-subtle px-3 py-3">
                      <Paperclip size={16} aria-hidden="true" className="shrink-0 text-faint" />
                      <span className="min-w-0 flex-1 truncate text-sm text-ink">{attachment.name}</span>
                      <span className="text-xs text-faint">{Math.round(attachment.size / 1024)} KB</span>
                      {href ? (
                        <a className="btn btn-ghost btn-sm" href={href} download={attachment.name} target={href.startsWith("blob:") || href.startsWith("http") ? "_blank" : undefined} rel={href.startsWith("blob:") || href.startsWith("http") ? "noreferrer" : undefined}>
                          <Download size={15} aria-hidden="true" /> Open
                        </a>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            </section>
          ) : null}

          <section className="panel p-5 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="eyebrow">Follow-ups</p>
                <p className="mt-1 text-xs text-muted">Tasks connected to this activity.</p>
              </div>
              <Link href={`/follow-ups?event=${event.id}`} className="btn btn-secondary btn-sm">Open follow-ups</Link>
            </div>
            {relatedTasks.length === 0 ? (
              <p className="mt-4 rounded-xl border border-line bg-note p-4 text-sm text-muted">No follow-up tasks recorded yet.</p>
            ) : (
              <ul className="mt-4 space-y-2">
                {relatedTasks.map((task) => (
                  <li key={task.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-line px-3 py-3">
                    <Link href={`/follow-ups?event=${event.id}`} className="min-w-0 flex-1 text-sm font-medium text-ink hover:text-accent-text hover:underline">{task.title}</Link>
                    <span className="text-xs text-muted">{task.assignee || "Unassigned"}</span>
                    <span className={cn("chip", TASK_STATUS_CLASSES[task.status])}>{TASK_STATUS_LABELS[task.status]}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="panel p-5 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="eyebrow">Responsibilities</p>
                <p className="mt-1 text-xs text-muted">Standing duties linked to this activity.</p>
              </div>
              <Link href={`/responsibilities?event=${event.id}`} className="btn btn-secondary btn-sm">Open responsibilities</Link>
            </div>
            {relatedResponsibilities.length === 0 ? (
              <p className="mt-4 rounded-xl border border-line bg-note p-4 text-sm text-muted">No responsibilities recorded yet.</p>
            ) : (
              <ul className="mt-4 space-y-2">
                {relatedResponsibilities.map((responsibility) => (
                  <li key={responsibility.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-line px-3 py-3">
                    <ClipboardList size={16} aria-hidden="true" className="shrink-0 text-faint" />
                    <Link href={`/responsibilities?event=${event.id}`} className="min-w-0 flex-1 text-sm font-medium text-ink hover:text-accent-text hover:underline">{responsibility.title}</Link>
                    <span className="text-xs text-muted">{responsibility.person || "Unassigned"}</span>
                    <span className={cn("chip", TASK_STATUS_CLASSES[responsibility.status])}>{TASK_STATUS_LABELS[responsibility.status]}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <aside className="space-y-5">
          <section className="panel p-5">
            <p className="eyebrow">At a glance</p>
            <dl className="mt-4 space-y-3 text-xs">
              <div className="flex justify-between gap-3 border-b border-line pb-3"><dt className="text-muted">Category</dt><dd className="min-w-0 break-words text-right font-semibold text-ink">{category?.name ?? "Uncategorised"}</dd></div>
              <div className="flex justify-between gap-3 border-b border-line pb-3"><dt className="text-muted">Group</dt><dd className="min-w-0 break-words text-right font-semibold text-ink">{category?.group ?? "—"}</dd></div>
              <div className="flex justify-between gap-3 border-b border-line pb-3"><dt className="text-muted">Visibility</dt><dd className="min-w-0 break-words text-right font-semibold text-ink">{event.visibility === "private" ? "Organisers only" : "All members"}</dd></div>
              <div className="flex justify-between gap-3 border-b border-line pb-3"><dt className="text-muted">Last updated</dt><dd className="min-w-0 break-words text-right font-semibold text-ink">{formatDisplayDate(event.updatedAt.slice(0, 10), settings.dateFormat)}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted">Sync state</dt><dd className="min-w-0 break-words text-right font-semibold capitalize text-ink">{event.syncState}</dd></div>
            </dl>
          </section>

          {permissions.canViewPrivate && event.internalNotes ? (
            <section className="panel border border-line bg-note p-5">
              <p className="eyebrow text-caution-text">Internal notes</p>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-ink">{event.internalNotes}</p>
            </section>
          ) : null}
        </aside>
      </div>

      <EventEditorDialog event={event} occurrenceDate={validOccurrenceDate ? slotDate : null} open={editing} onClose={() => setEditing(false)} />

      <Dialog
        open={statusOpen}
        onClose={() => setStatusOpen(false)}
        title="Change status"
        description="Record the current stage of this activity."
        footer={
          <>
            <button type="button" className="btn btn-ghost" onClick={() => setStatusOpen(false)}>Cancel</button>
            <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void changeStatus()}>{busy ? "Updating…" : "Update status"}</button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="Status" htmlFor="detail-status">
            <SelectInput id="detail-status" value={nextStatus} onChange={(change) => setNextStatus(change.target.value as EventStatus)}>
              {EVENT_STATUSES.map((status) => <option key={status} value={status}>{STATUS_LABELS[status]}</option>)}
            </SelectInput>
          </Field>
          {canScope ? (
            <Field label="Apply to" htmlFor="detail-status-scope">
              <SelectInput id="detail-status-scope" value={statusScope} onChange={(change) => setStatusScope(change.target.value as EditScope)}>
                <option value="all">The whole series</option>
                <option value="future">This occurrence and following ones</option>
                <option value="this">Only this occurrence</option>
              </SelectInput>
            </Field>
          ) : null}
        </div>
      </Dialog>

      <Dialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="Delete event"
        description="This removes the activity from the calendar. The change is queued for synchronisation."
        footer={
          <>
            <button type="button" className="btn btn-ghost" onClick={() => setDeleteOpen(false)}>Cancel</button>
            <button type="button" className="btn btn-danger" disabled={busy} onClick={() => void remove()}>{busy ? "Deleting…" : "Delete event"}</button>
          </>
        }
      >
        {canScope ? (
          <Field label="Delete" htmlFor="detail-delete-scope">
            <SelectInput id="detail-delete-scope" value={deleteScope} onChange={(change) => setDeleteScope(change.target.value as EditScope)}>
              <option value="all">The whole series</option>
              <option value="future">This occurrence and following ones</option>
              <option value="this">Only this occurrence</option>
            </SelectInput>
          </Field>
        ) : (
          <p className="text-sm text-muted">This will remove “{event.title}” from the calendar.</p>
        )}
      </Dialog>
    </>
  );
}
