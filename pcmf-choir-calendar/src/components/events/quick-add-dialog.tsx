"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { ChevronDown, Paperclip, Plus, Save, Trash2 } from "lucide-react";
import { useApp } from "@/components/providers/app-provider";
import { useCategories } from "@/hooks/use-choir-data";
import { Dialog, focusFirstInvalid } from "@/components/ui/dialog";
import { Field, SelectInput, TextArea, TextInput } from "@/components/ui/field";
import { EVENT_STATUSES, STATUS_LABELS } from "@/lib/permissions";
import { todayKey } from "@/lib/dates";
import { createEvent } from "@/lib/offline/repository";
import { newId } from "@/lib/utils";
import { eventSchema, fieldErrors, validateAttachment } from "@/lib/validation";
import type { Attachment, RecurrenceFrequency } from "@/types";

interface FormState {
  title: string;
  categoryId: string;
  startDate: string;
  endDate: string;
  startTime: string;
  endTime: string;
  allDay: boolean;
  location: string;
  description: string;
  coordinator: string;
  status: string;
  visibility: "published" | "private";
  frequency: RecurrenceFrequency;
  interval: string;
  weekdays: number[];
  recurrenceEndDate: string;
  recurrenceCount: string;
  people: string;
  internalNotes: string;
  attachments: Attachment[];
}

const DETAIL_ERROR_KEYS = [
  "frequency", "interval", "weekdays", "recurrenceEndDate",
  "recurrenceCount", "visibility", "internalNotes",
];

function initialForm(date: string, categoryId: string, isMember: boolean): FormState {
  return {
    title: "", categoryId, startDate: date, endDate: date,
    startTime: "09:00", endTime: "10:00", allDay: false,
    location: "", description: "", coordinator: "",
    status: isMember ? "draft" : "proposed", visibility: "published",
    frequency: "none", interval: "1", weekdays: [], recurrenceEndDate: "", recurrenceCount: "",
    people: "", internalNotes: "", attachments: [],
  };
}

export function QuickAddDialog() {
  const { quickAdd, closeQuickAdd, openQuickAdd, permissions, toast, session } = useApp();
  const categories = useCategories();
  const [form, setForm] = useState<FormState>(() => initialForm(todayKey(), "", false));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const submitLock = useRef(false);
  const [attachmentError, setAttachmentError] = useState("");
  const categoriesRef = useRef(categories);
  categoriesRef.current = categories;
  const canManageRef = useRef(permissions.canManageEvents);
  canManageRef.current = permissions.canManageEvents;

  useEffect(() => {
    if (!quickAdd.open) return;
    setForm(initialForm(quickAdd.date ?? todayKey(), categoriesRef.current[0]?.id ?? "", !canManageRef.current));
    setErrors({});
    setAttachmentError("");
    setDetailsOpen(false);
  }, [quickAdd.open, quickAdd.date]);

  useEffect(() => {
    if (!permissions.canManageEvents) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (quickAdd.open || event.metaKey || event.ctrlKey || event.altKey) return;
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) return;
      const target = event.target as HTMLElement;
      if (["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) || target.isContentEditable) return;
      if (event.key.toLowerCase() === "n") {
        event.preventDefault();
        openQuickAdd();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [permissions.canManageEvents, quickAdd.open, openQuickAdd]);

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

  const submit = async (asDraft: boolean) => {
    if (submitLock.current) return;
    const status = asDraft ? "draft" : form.status;
    const parsed = eventSchema.safeParse({ ...form, status });
    if (!parsed.success) {
      const nextErrors = fieldErrors(parsed.error);
      setErrors(nextErrors);
      if (DETAIL_ERROR_KEYS.some((key) => nextErrors[key])) setDetailsOpen(true);
      window.setTimeout(() => focusFirstInvalid(document.querySelector<HTMLElement>("[data-dialog-panel]")), 0);
      return;
    }
    submitLock.current = true;
    setSubmitting(true);
    try {
      const recurrence = {
        frequency: form.frequency,
        interval: Math.max(1, Number(form.interval) || 1),
        weekdays: form.weekdays,
        endDate: form.recurrenceEndDate || null,
        count: form.recurrenceCount ? Math.max(1, Number(form.recurrenceCount)) : null,
      };
      await createEvent(
        {
          title: parsed.data.title,
          categoryId: parsed.data.categoryId,
          startDate: parsed.data.startDate,
          endDate: parsed.data.endDate,
          startTime: parsed.data.allDay ? "00:00" : parsed.data.startTime,
          endTime: parsed.data.allDay ? "23:59" : parsed.data.endTime,
          allDay: parsed.data.allDay,
          location: parsed.data.location,
          description: parsed.data.description,
          coordinator: parsed.data.coordinator,
          status: parsed.data.status as import("@/types").EventStatus,
          recurrence,
          visibility: (!permissions.canViewPrivate && parsed.data.visibility === "private"
            ? "published"
            : parsed.data.visibility) as "published" | "private",
          assignedPeople: form.people.split(",").map((item) => item.trim()).filter(Boolean),
          attachments: form.attachments,
          internalNotes: permissions.canViewPrivate ? form.internalNotes : "",
        },
        session?.displayName,
      );
      toast(asDraft ? `“${parsed.data.title}” saved as a draft` : `“${parsed.data.title}” saved on this device`, "success");
      closeQuickAdd();
    } catch {
      toast("The event could not be saved. Please try again.", "error");
    } finally {
      submitLock.current = false;
      setSubmitting(false);
    }
  };

  const dayNames = [
    { value: 1, label: "Mon" }, { value: 2, label: "Tue" }, { value: 3, label: "Wed" },
    { value: 4, label: "Thu" }, { value: 5, label: "Fri" }, { value: 6, label: "Sat" }, { value: 0, label: "Sun" },
  ];

  return (
    <Dialog
      open={quickAdd.open}
      onClose={closeQuickAdd}
      title="Add an event"
      description="Record a choir activity. It is saved on this device first, then synced when a connection is available."
      size="lg"
      footer={
        <>
          <span className="mr-auto text-xs text-muted" role="status" aria-live="polite">
            {submitting ? "Saving on this device…" : "Saved here, then synced when available."}
          </span>
          <button type="button" className="btn btn-ghost" onClick={closeQuickAdd}>Cancel</button>
          <button type="button" className="btn btn-secondary" disabled={submitting} onClick={() => void submit(true)}>
            <Save size={16} aria-hidden="true" /> Save draft
          </button>
          <button type="button" className="btn btn-primary" disabled={submitting} onClick={() => void submit(false)}>
            <Plus size={16} aria-hidden="true" /> {submitting ? "Saving…" : "Save event"}
          </button>
        </>
      }
    >
      <form className="space-y-6" onSubmit={(event) => { event.preventDefault(); void submit(false); }} noValidate>
        <div className="space-y-4">
          <p className="eyebrow">The essentials</p>
          <Field label="Event title" htmlFor="event-title" error={errors.title} required>
            <TextInput id="event-title" data-autofocus value={form.title} onChange={(event) => set("title", event.target.value)} placeholder="e.g. Choir rehearsal" aria-invalid={Boolean(errors.title)} />
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Category" htmlFor="event-category" error={errors.categoryId} required>
              <SelectInput id="event-category" value={form.categoryId} onChange={(event) => set("categoryId", event.target.value)} aria-invalid={Boolean(errors.categoryId)}>
                <option value="">Choose a category</option>
                {categories.map((category) => <option key={category.id} value={category.id}>{category.group} — {category.name}</option>)}
              </SelectInput>
            </Field>
            <Field label="Status" htmlFor="event-status" error={errors.status}>
              <SelectInput id="event-status" value={form.status} onChange={(event) => set("status", event.target.value)}>
                {EVENT_STATUSES.map((status) => <option key={status} value={status}>{STATUS_LABELS[status]}</option>)}
              </SelectInput>
            </Field>
          </div>
        </div>

        <div className="space-y-4 border-t border-line pt-5">
          <p className="eyebrow">When &amp; where</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Date" htmlFor="event-date" error={errors.startDate} required>
              <TextInput id="event-date" type="date" value={form.startDate} onChange={(event) => { set("startDate", event.target.value); set("endDate", event.target.value); }} aria-invalid={Boolean(errors.startDate)} />
            </Field>
            <Field label="End date (for multi-day events)" htmlFor="event-end-date" error={errors.endDate}>
              <TextInput id="event-end-date" type="date" min={form.startDate} value={form.endDate} onChange={(event) => set("endDate", event.target.value)} aria-invalid={Boolean(errors.endDate)} />
            </Field>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Start time" htmlFor="event-start" error={errors.startTime}>
              <TextInput id="event-start" type="time" disabled={form.allDay} value={form.startTime} onChange={(event) => set("startTime", event.target.value)} aria-invalid={Boolean(errors.startTime)} />
            </Field>
            <Field label="End time" htmlFor="event-end" error={errors.endTime}>
              <TextInput id="event-end" type="time" disabled={form.allDay} value={form.endTime} onChange={(event) => set("endTime", event.target.value)} aria-invalid={Boolean(errors.endTime)} />
            </Field>
          </div>

          <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-line bg-surface-subtle px-3 py-2.5 text-sm text-ink transition-colors hover:bg-surface-muted">
            <input type="checkbox" checked={form.allDay} onChange={(event) => set("allDay", event.target.checked)} className="h-4 w-4 shrink-0 accent-accent" />
            All-day activity
          </label>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Venue" htmlFor="event-location" error={errors.location}>
              <TextInput id="event-location" value={form.location} onChange={(event) => set("location", event.target.value)} placeholder="Optional" />
            </Field>
            <Field label="Coordinator" htmlFor="event-coordinator" error={errors.coordinator}>
              <TextInput id="event-coordinator" value={form.coordinator} onChange={(event) => set("coordinator", event.target.value)} placeholder="Enter a name when known" />
            </Field>
          </div>

          <Field label="Short description" htmlFor="event-description" error={errors.description}>
            <TextArea id="event-description" rows={3} value={form.description} onChange={(event) => set("description", event.target.value)} placeholder="What should choir members know about this activity?" />
          </Field>
        </div>

        <div className="overflow-hidden rounded-xl border border-line">
          <button
            type="button"
            className="flex min-h-11 w-full items-center justify-between gap-3 bg-surface-subtle px-4 py-3 text-left text-sm font-semibold text-ink transition-colors hover:bg-surface-muted"
            aria-expanded={detailsOpen}
            aria-controls="event-add-details"
            onClick={() => setDetailsOpen((value) => !value)}
          >
            <span>Additional details</span>
            <ChevronDown size={17} aria-hidden="true" className={detailsOpen ? "rotate-180 transition-transform" : "transition-transform"} />
          </button>
          {detailsOpen ? (
            <div id="event-add-details" className="space-y-5 border-t border-line p-4 sm:p-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Repeat" htmlFor="event-frequency" error={errors.frequency}>
                  <SelectInput id="event-frequency" value={form.frequency} onChange={(event) => set("frequency", event.target.value as RecurrenceFrequency)}>
                    <option value="none">Does not repeat</option>
                    <option value="daily">Daily</option>
                    <option value="weekly">Weekly</option>
                    <option value="monthly">Monthly</option>
                    <option value="yearly">Yearly</option>
                    <option value="custom">Custom days</option>
                  </SelectInput>
                </Field>
                <Field label="Every (interval)" htmlFor="event-interval" error={errors.interval}>
                  <TextInput id="event-interval" type="number" min={1} max={365} value={form.interval} onChange={(event) => set("interval", event.target.value)} disabled={form.frequency === "none"} aria-invalid={Boolean(errors.interval)} />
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
                          onChange={(event) => set("weekdays", event.target.checked ? [...form.weekdays, day.value] : form.weekdays.filter((value) => value !== day.value))}
                          className="h-4 w-4 shrink-0 accent-accent"
                        />
                        {day.label}
                      </label>
                    ))}
                  </div>
                </Field>
              ) : null}

              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Repeat until" htmlFor="event-recurrence-end" error={errors.recurrenceEndDate} hint="Leave blank for no end date.">
                  <TextInput id="event-recurrence-end" type="date" value={form.recurrenceEndDate} onChange={(event) => set("recurrenceEndDate", event.target.value)} aria-invalid={Boolean(errors.recurrenceEndDate)} />
                </Field>
                <Field label="Number of occurrences" htmlFor="event-recurrence-count" error={errors.recurrenceCount} hint="Leave blank for no limit.">
                  <TextInput id="event-recurrence-count" type="number" min={1} max={500} value={form.recurrenceCount} onChange={(event) => set("recurrenceCount", event.target.value)} aria-invalid={Boolean(errors.recurrenceCount)} />
                </Field>
              </div>

              <div className="border-t border-line pt-5">
                <p className="eyebrow mb-3">People &amp; access</p>
                <div className="space-y-4">
                  <Field label="Assigned people" htmlFor="event-people" hint="Separate names with commas. Only add names when officially assigned.">
                    <TextInput id="event-people" value={form.people} onChange={(event) => set("people", event.target.value)} placeholder="Optional" />
                  </Field>

                  <Field label="Visibility" htmlFor="event-visibility">
                    <SelectInput id="event-visibility" value={form.visibility} onChange={(event) => set("visibility", event.target.value as "published" | "private")}>
                      <option value="published">Published to choir members</option>
                      {permissions.canViewPrivate ? <option value="private">Private — organisers only</option> : null}
                    </SelectInput>
                  </Field>

                  {permissions.canViewPrivate ? (
                    <Field label="Internal notes (organisers only)" htmlFor="event-notes">
                      <TextArea id="event-notes" rows={2} value={form.internalNotes} onChange={(event) => set("internalNotes", event.target.value)} />
                    </Field>
                  ) : null}
                </div>
              </div>

              <div className="border-t border-line pt-5">
                <p className="field-label">Attachments (max 2 MB each)</p>
                <label className="flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-line-strong bg-note px-3 py-2.5 text-sm font-medium text-muted transition-colors hover:border-accent hover:text-ink focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[var(--focus)]">
                  <Paperclip size={16} aria-hidden="true" /> Choose files
                  <input type="file" multiple className="sr-only" onChange={(event) => void handleFiles(event)} />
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

        <button type="submit" className="sr-only" tabIndex={-1} aria-hidden="true">Save event</button>
      </form>
    </Dialog>
  );
}
