"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { ChevronDown, Paperclip, Save, Trash2 } from "lucide-react";
import { useApp } from "@/components/providers/app-provider";
import { useAllCategories } from "@/hooks/use-choir-data";
import { Dialog, focusFirstInvalid } from "@/components/ui/dialog";
import { Field, SelectInput, TextArea, TextInput } from "@/components/ui/field";
import { addDaysToKey, differenceInCalendarDays } from "@/lib/dates";
import { EVENT_STATUSES, STATUS_LABELS } from "@/lib/permissions";
import { updateEvent, type EditScope } from "@/lib/offline/repository";
import { newId } from "@/lib/utils";
import { eventSchema, fieldErrors, validateAttachment } from "@/lib/validation";
import type { Attachment, ChoirEvent, RecurrenceFrequency } from "@/types";

interface FormState {
  title: string;
  categoryId: string;
  startDate: string;
  endDate: string;
  startTime: string;
  endTime: string;
  allDay: boolean;
  location: string;
  coordinator: string;
  description: string;
  status: string;
  visibility: "published" | "private";
  people: string;
  internalNotes: string;
  frequency: RecurrenceFrequency;
  interval: string;
  weekdays: number[];
  recurrenceEndDate: string;
  recurrenceCount: string;
  attachments: Attachment[];
}

interface Props {
  event: ChoirEvent;
  occurrenceDate: string | null;
  open: boolean;
  onClose: () => void;
  onSaved?: () => void;
}

const DETAIL_ERROR_KEYS = [
  "frequency", "interval", "weekdays", "recurrenceEndDate",
  "recurrenceCount", "visibility", "internalNotes",
];

function toForm(event: ChoirEvent, occurrenceDate: string | null): FormState {
  const recurring = event.recurrence.frequency !== "none" && !event.isException;
  const date = recurring && occurrenceDate ? occurrenceDate : event.startDate;
  const span = Math.max(0, differenceInCalendarDays(event.startDate, event.endDate || event.startDate));
  return {
    title: event.title,
    categoryId: event.categoryId,
    startDate: date,
    endDate: addDaysToKey(date, span),
    startTime: event.startTime,
    endTime: event.endTime,
    allDay: event.allDay,
    location: event.location,
    coordinator: event.coordinator,
    description: event.description,
    status: event.status,
    visibility: event.visibility,
    people: event.assignedPeople.join(", "),
    internalNotes: event.internalNotes,
    frequency: event.recurrence.frequency,
    interval: String(event.recurrence.interval || 1),
    weekdays: event.recurrence.weekdays,
    recurrenceEndDate: event.recurrence.endDate ?? "",
    recurrenceCount: event.recurrence.count ? String(event.recurrence.count) : "",
    attachments: event.attachments.map((attachment) => ({ ...attachment })),
  };
}

export function EventEditorDialog({ event, occurrenceDate, open, onClose, onSaved }: Props) {
  const { session, toast, permissions } = useApp();
  const categories = useAllCategories();
  const recurring = event.recurrence.frequency !== "none" && !event.isException;
  const canScope = recurring && Boolean(occurrenceDate);
  const [form, setForm] = useState<FormState>(() => toForm(event, occurrenceDate));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [scope, setScope] = useState<EditScope>("all");
  const [busy, setBusy] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [attachmentError, setAttachmentError] = useState("");
  const submitLock = useRef(false);
  const eventRef = useRef(event);
  eventRef.current = event;

  const recurrenceDisabled = canScope && scope === "this";
  const futureScope = canScope && scope === "future";
  const originalCountText = event.recurrence.count ? String(event.recurrence.count) : "";
  const countUnchangedForFuture = futureScope && (form.recurrenceCount || "") === originalCountText;

  useEffect(() => {
    if (!open) return;
    setForm(toForm(eventRef.current, occurrenceDate));
    setErrors({});
    setAttachmentError("");
    setDetailsOpen(false);
    setScope("all");
  }, [open, event.id, occurrenceDate, canScope]);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: "" }));
  };

  const handleFiles = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.currentTarget.files ?? []);
    event.currentTarget.value = "";
    if (files.length === 0) return;
    setAttachmentError("");
    const additions: Attachment[] = [];
    for (const file of files) {
      const error = validateAttachment(file);
      if (error) {
        setAttachmentError(error);
        continue;
      }
      try {
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result ?? ""));
          reader.onerror = () => reject(reader.error ?? new Error("Could not read file"));
          reader.readAsDataURL(file);
        });
        additions.push({
          id: newId(), name: file.name, mimeType: file.type,
          size: file.size, dataUrl,
        });
      } catch {
        setAttachmentError(`Could not read ${file.name}. Please try again.`);
      }
    }
    setForm((current) => ({ ...current, attachments: [...current.attachments, ...additions] }));
  };

  const save = async () => {
    if (submitLock.current) return;
    const parsed = eventSchema.safeParse(form);
    if (!parsed.success) {
      const nextErrors = fieldErrors(parsed.error);
      setErrors(nextErrors);
      if (DETAIL_ERROR_KEYS.some((key) => nextErrors[key])) setDetailsOpen(true);
      window.setTimeout(() => focusFirstInvalid(document.querySelector<HTMLElement>("[data-dialog-panel]")), 0);
      return;
    }
    const span = Math.max(0, differenceInCalendarDays(event.startDate, event.endDate || event.startDate));
    const unchangedOccurrenceDates = Boolean(
      canScope
      && occurrenceDate
      && form.startDate === occurrenceDate
      && form.endDate === addDaysToKey(occurrenceDate, span),
    );
    const keepSeriesDates = canScope && scope === "all" && unchangedOccurrenceDates;
    submitLock.current = true;
    setBusy(true);
    try {
      await updateEvent(
        event.id,
        {
          title: parsed.data.title,
          categoryId: parsed.data.categoryId,
          startDate: keepSeriesDates ? event.startDate : parsed.data.startDate,
          endDate: keepSeriesDates ? (event.endDate || event.startDate) : parsed.data.endDate,
          startTime: parsed.data.allDay ? "00:00" : parsed.data.startTime,
          endTime: parsed.data.allDay ? "23:59" : parsed.data.endTime,
          allDay: parsed.data.allDay,
          location: parsed.data.location,
          description: parsed.data.description,
          coordinator: parsed.data.coordinator,
          status: parsed.data.status as ChoirEvent["status"],
          visibility: (!permissions.canViewPrivate && parsed.data.visibility === "private"
            ? "published"
            : parsed.data.visibility) as ChoirEvent["visibility"],
          recurrence: {
            frequency: form.frequency,
            interval: Math.max(1, Number(form.interval) || 1),
            weekdays: form.weekdays,
            endDate: form.recurrenceEndDate || null,
                      count: countUnchangedForFuture ? null : form.recurrenceCount ? Math.max(1, Number(form.recurrenceCount)) : null,
          },
          assignedPeople: form.people.split(",").map((value) => value.trim()).filter(Boolean),
          attachments: form.attachments,
          internalNotes: permissions.canViewPrivate ? form.internalNotes : "",
        },
        canScope ? scope : "all",
        canScope ? occurrenceDate : null,
        session?.displayName,
      );
      toast(`“${parsed.data.title}” updated on this device`, "success");
      onSaved?.();
      onClose();
    } catch {
      toast("The event could not be updated. Please try again.", "error");
    } finally {
      submitLock.current = false;
      setBusy(false);
    }
  };

  const dayNames = [
    { value: 1, label: "Mon" }, { value: 2, label: "Tue" }, { value: 3, label: "Wed" },
    { value: 4, label: "Thu" }, { value: 5, label: "Fri" }, { value: 6, label: "Sat" }, { value: 0, label: "Sun" },
  ];

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Edit event"
      description="Changes are saved on this device first, then queued for synchronisation."
      size="lg"
      footer={
        <>
          <span className="mr-auto text-xs text-muted" role="status" aria-live="polite">
            {busy ? "Saving on this device…" : "Saved here, then synced when available."}
          </span>
          <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void save()}>
            <Save size={16} aria-hidden="true" /> {busy ? "Saving…" : "Save changes"}
          </button>
        </>
      }
    >
      <form className="space-y-6" onSubmit={(submitEvent) => { submitEvent.preventDefault(); void save(); }} noValidate>
        <div className="space-y-4">
          <p className="eyebrow">The essentials</p>
          <Field label="Event title" htmlFor="edit-title" error={errors.title} required>
            <TextInput id="edit-title" data-autofocus value={form.title} onChange={(change) => set("title", change.target.value)} aria-invalid={Boolean(errors.title)} />
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Category" htmlFor="edit-category" error={errors.categoryId} required>
              <SelectInput id="edit-category" value={form.categoryId} onChange={(change) => set("categoryId", change.target.value)} aria-invalid={Boolean(errors.categoryId)}>
                <option value="">Choose a category</option>
                {categories.map((category) => <option key={category.id} value={category.id}>{category.group} — {category.name}</option>)}
              </SelectInput>
            </Field>
            <Field label="Status" htmlFor="edit-status" error={errors.status}>
              <SelectInput id="edit-status" value={form.status} onChange={(change) => set("status", change.target.value)}>
                {EVENT_STATUSES.map((status) => <option key={status} value={status}>{STATUS_LABELS[status]}</option>)}
              </SelectInput>
            </Field>
          </div>
        </div>

        <div className="space-y-4 border-t border-line pt-5">
          <p className="eyebrow">When &amp; where</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Date" htmlFor="edit-date" error={errors.startDate} required>
              <TextInput id="edit-date" type="date" value={form.startDate} onChange={(change) => {
                set("startDate", change.target.value);
                set("endDate", change.target.value);
              }} aria-invalid={Boolean(errors.startDate)} />
            </Field>
            <Field label="End date" htmlFor="edit-end-date" error={errors.endDate}>
              <TextInput id="edit-end-date" type="date" min={form.startDate} value={form.endDate} onChange={(change) => set("endDate", change.target.value)} aria-invalid={Boolean(errors.endDate)} />
            </Field>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Start time" htmlFor="edit-start" error={errors.startTime}>
              <TextInput id="edit-start" type="time" disabled={form.allDay} value={form.startTime} onChange={(change) => set("startTime", change.target.value)} aria-invalid={Boolean(errors.startTime)} />
            </Field>
            <Field label="End time" htmlFor="edit-end" error={errors.endTime}>
              <TextInput id="edit-end" type="time" disabled={form.allDay} value={form.endTime} onChange={(change) => set("endTime", change.target.value)} aria-invalid={Boolean(errors.endTime)} />
            </Field>
          </div>

          <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-line bg-surface-subtle px-3 py-2.5 text-sm text-ink transition-colors hover:bg-surface-muted">
            <input type="checkbox" checked={form.allDay} onChange={(change) => set("allDay", change.target.checked)} className="h-4 w-4 shrink-0 accent-accent" />
            All-day activity
          </label>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Venue" htmlFor="edit-location" error={errors.location}>
              <TextInput id="edit-location" value={form.location} onChange={(change) => set("location", change.target.value)} />
            </Field>
            <Field label="Coordinator" htmlFor="edit-coordinator" error={errors.coordinator}>
              <TextInput id="edit-coordinator" value={form.coordinator} onChange={(change) => set("coordinator", change.target.value)} />
            </Field>
          </div>

          <Field label="Description" htmlFor="edit-description" error={errors.description}>
            <TextArea id="edit-description" rows={3} value={form.description} onChange={(change) => set("description", change.target.value)} />
          </Field>
        </div>

        {canScope ? (
          <div className="rounded-xl border border-line bg-surface-subtle p-4">
            <Field label="Apply changes to" htmlFor="edit-scope">
              <SelectInput id="edit-scope" value={scope} onChange={(change) => setScope(change.target.value as EditScope)}>
                <option value="all">The whole series</option>
                <option value="future">This occurrence and following ones</option>
                <option value="this">Only this occurrence</option>
              </SelectInput>
            </Field>
            <p className="mt-2 text-xs text-muted">Recurrence settings apply to the whole series unless you choose a single occurrence.</p>
          </div>
        ) : recurring ? (
          <p className="rounded-xl border border-line bg-note p-3 text-xs text-muted">Recurrence changes apply to the whole series.</p>
        ) : null}

        <div className="overflow-hidden rounded-xl border border-line">
          <button
            type="button"
            className="flex min-h-11 w-full items-center justify-between gap-3 bg-surface-subtle px-4 py-3 text-left text-sm font-semibold text-ink transition-colors hover:bg-surface-muted"
            aria-expanded={detailsOpen}
            aria-controls="event-edit-details"
            onClick={() => setDetailsOpen((value) => !value)}
          >
            <span>Additional details</span>
            <ChevronDown size={17} aria-hidden="true" className={detailsOpen ? "rotate-180 transition-transform" : "transition-transform"} />
          </button>
          {detailsOpen ? (
            <div id="event-edit-details" className="space-y-5 border-t border-line p-4 sm:p-5">
              <div className="space-y-4">
                <p className="eyebrow">Repeat</p>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Repeat frequency" htmlFor="edit-frequency" error={errors.frequency}>
                    <SelectInput id="edit-frequency" value={form.frequency} disabled={recurrenceDisabled} onChange={(change) => set("frequency", change.target.value as RecurrenceFrequency)}>
                      <option value="none">Does not repeat</option>
                      <option value="daily">Daily</option>
                      <option value="weekly">Weekly</option>
                      <option value="monthly">Monthly</option>
                      <option value="yearly">Yearly</option>
                      <option value="custom">Custom days</option>
                    </SelectInput>
                  </Field>
                  <Field label="Repeat interval" htmlFor="edit-interval" error={errors.interval}>
                    <TextInput id="edit-interval" type="number" min={1} max={365} value={form.interval} disabled={recurrenceDisabled || form.frequency === "none"} onChange={(change) => set("interval", change.target.value)} aria-invalid={Boolean(errors.interval)} />
                  </Field>
                </div>
                {(form.frequency === "weekly" || form.frequency === "custom") ? (
                  <Field label="Repeat on" error={errors.weekdays}>
                    <div className="flex flex-wrap gap-2">
                      {dayNames.map((day) => (
                        <label key={day.value} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-line bg-surface-subtle px-3 text-xs font-semibold text-ink transition-colors hover:bg-surface-muted">
                          <input
                            type="checkbox"
                            checked={form.weekdays.includes(day.value)}
                            disabled={recurrenceDisabled}
                            onChange={(change) => set("weekdays", change.target.checked ? [...form.weekdays, day.value] : form.weekdays.filter((value) => value !== day.value))}
                            className="h-4 w-4 shrink-0 accent-accent"
                          />
                          {day.label}
                        </label>
                      ))}
                    </div>
                  </Field>
                ) : null}
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Repeat until" htmlFor="edit-recurrence-end" error={errors.recurrenceEndDate} hint="Leave blank for no end date.">
                    <TextInput id="edit-recurrence-end" type="date" value={form.recurrenceEndDate} disabled={recurrenceDisabled} onChange={(change) => set("recurrenceEndDate", change.target.value)} aria-invalid={Boolean(errors.recurrenceEndDate)} />
                  </Field>
                  <Field label={futureScope ? "Occurrences from here" : "Number of occurrences"} htmlFor="edit-recurrence-count" error={errors.recurrenceCount} hint={futureScope ? "Leave as-is to keep the remaining occurrences." : "Leave blank for no limit."}>
                    <TextInput id="edit-recurrence-count" type="number" min={1} max={500} value={form.recurrenceCount} disabled={recurrenceDisabled} onChange={(change) => set("recurrenceCount", change.target.value)} aria-invalid={Boolean(errors.recurrenceCount)} />
                  </Field>
                </div>
              </div>

              <div className="border-t border-line pt-5">
                <p className="eyebrow mb-3">People &amp; access</p>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Assigned people" htmlFor="edit-people" hint="Separate names with commas.">
                    <TextInput id="edit-people" value={form.people} onChange={(change) => set("people", change.target.value)} />
                  </Field>
                  <Field label="Visibility" htmlFor="edit-visibility" error={errors.visibility}>
                    <SelectInput id="edit-visibility" value={form.visibility} onChange={(change) => set("visibility", change.target.value as "published" | "private")}>
                      <option value="published">Published to choir members</option>
                      {permissions.canViewPrivate ? <option value="private">Private — organisers only</option> : null}
                    </SelectInput>
                  </Field>
                </div>
                {permissions.canViewPrivate ? (
                  <div className="mt-4">
                    <Field label="Internal notes (organisers only)" htmlFor="edit-notes">
                      <TextArea id="edit-notes" rows={2} value={form.internalNotes} onChange={(change) => set("internalNotes", change.target.value)} />
                    </Field>
                  </div>
                ) : null}
              </div>

              <div className="border-t border-line pt-5">
                <p className="field-label">Attachments (max 2 MB each)</p>
                <label className="flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-line-strong bg-note px-3 py-2.5 text-sm font-medium text-muted transition-colors hover:border-accent hover:text-ink focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[var(--focus)]">
                  <Paperclip size={16} aria-hidden="true" /> Choose files
                  <input type="file" multiple className="sr-only" onChange={(change) => void handleFiles(change)} />
                </label>
                {attachmentError ? <p className="mt-1.5 text-xs font-medium text-critical" role="alert">{attachmentError}</p> : null}
                {form.attachments.length > 0 ? (
                  <ul className="mt-3 space-y-2">
                    {form.attachments.map((attachment) => (
                      <li key={attachment.id} className="flex items-center gap-2 rounded-lg border border-line bg-surface px-3 py-2 text-xs">
                        <span className="min-w-0 flex-1 truncate text-ink">{attachment.name}</span>
                        <span className="text-faint">{Math.round(attachment.size / 1024)} KB</span>
                        <button type="button" className="btn-icon h-11 w-11" aria-label={`Remove ${attachment.name}`} onClick={() => set("attachments", form.attachments.filter((item) => item.id !== attachment.id))}>
                          <Trash2 size={14} aria-hidden="true" />
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            </div>
          ) : null}
        </div>

        <button type="submit" className="sr-only" tabIndex={-1} aria-hidden="true">Save changes</button>
      </form>
    </Dialog>
  );
}
