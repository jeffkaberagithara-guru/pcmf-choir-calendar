"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  CalendarClock, ChevronDown, LayoutGrid, List, ListFilter, Pencil, Plus, Search, Trash2,
} from "lucide-react";
import { useApp } from "@/components/providers/app-provider";
import { useEvents, useFollowUps, useResponsibilities } from "@/hooks/use-choir-data";
import { Dialog, focusFirstInvalid } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Field, SelectInput, TextArea, TextInput } from "@/components/ui/field";
import { PageHeader } from "@/components/ui/page-header";
import { formatDisplayDate } from "@/lib/dates";
import {
  deleteEntity, saveFollowUp, saveResponsibility, setTaskStatus,
} from "@/lib/offline/repository";
import {
  PRIORITIES, PRIORITY_CLASSES, TASK_STATUSES, TASK_STATUS_CLASSES, TASK_STATUS_LABELS,
} from "@/lib/permissions";
import {
  followUpSchema, responsibilitySchema, fieldErrors,
} from "@/lib/validation";
import { cn } from "@/lib/utils";
import { visibleEvents } from "@/lib/visibility";
import type { Priority, TaskStatus } from "@/types";

interface Props {
  entity: "followups" | "responsibilities";
  eventFilter?: string | null;
}

interface FormState {
  title: string;
  eventId: string;
  person: string;
  description: string;
  dueDate: string;
  priority: Priority;
  status: TaskStatus;
  notes: string;
}

const emptyForm: FormState = {
  title: "", eventId: "", person: "", description: "", dueDate: "",
  priority: "medium", status: "pending", notes: "",
};

export function TaskManager({ entity, eventFilter }: Props) {
  const isFollowUp = entity === "followups";
  const { permissions, session, settings, toast } = useApp();
  const followUps = useFollowUps();
  const responsibilities = useResponsibilities();
  const allEvents = useEvents();
  const events = useMemo(
    () => visibleEvents(allEvents, permissions.canViewPrivate),
    [allEvents, permissions.canViewPrivate],
  );
  const visibleEventIds = useMemo(() => new Set(events.map((event) => event.id)), [events]);
  const tasks = useMemo(
    () => (isFollowUp ? followUps : responsibilities)
      .filter((task) => !task.eventId || visibleEventIds.has(task.eventId)),
    [isFollowUp, followUps, responsibilities, visibleEventIds],
  );
  const canManage = isFollowUp ? permissions.canManageFollowUps : permissions.canManageResponsibilities;

  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<TaskStatus | "all">("all");
  const [priority, setPriority] = useState<Priority | "all">("all");
  const [eventId, setEventId] = useState(eventFilter ?? "all");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [view, setView] = useState<"board" | "list">("board");
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState<{ id: string; title: string } | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const saveLock = useRef(false);
  const deleteLock = useRef(false);

  useEffect(() => {
    setEventId(eventFilter ?? "all");
  }, [eventFilter]);

  const activeFilterCount = (query.trim() ? 1 : 0)
    + (status !== "all" ? 1 : 0)
    + (priority !== "all" ? 1 : 0)
    + (eventId !== "all" ? 1 : 0);

  const clearFilters = () => {
    setQuery("");
    setStatus("all");
    setPriority("all");
    setEventId("all");
  };

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return tasks.filter((task) => {
      if (status !== "all" && task.status !== status) return false;
      if (priority !== "all" && task.priority !== priority) return false;
      if (eventId !== "all" && task.eventId !== eventId) return false;
      if (!needle) return true;
      return [task.title, task.notes, "assignee" in task ? task.assignee : "", "person" in task ? task.person : ""]
        .some((value) => value.toLowerCase().includes(needle));
    });
  }, [tasks, status, priority, eventId, query]);

  const openAdd = () => {
    setEditingId(null);
    setForm({ ...emptyForm, eventId: eventId === "all" ? "" : eventId });
    setErrors({});
    setFormOpen(true);
  };

  const openEdit = (task: (typeof tasks)[number]) => {
    setEditingId(task.id);
    setForm({
      title: task.title,
      eventId: task.eventId ?? "",
      person: "assignee" in task ? task.assignee : task.person,
      description: "description" in task ? task.description : "",
      dueDate: task.dueDate ?? "",
      priority: task.priority,
      status: task.status,
      notes: task.notes,
    });
    setErrors({});
    setFormOpen(true);
  };

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: "" }));
  };

  const save = async () => {
    if (busy || saveLock.current) return;
    saveLock.current = true;
    try {
      const values = {
        title: form.title,
        eventId: form.eventId || null,
        dueDate: form.dueDate || null,
        priority: form.priority,
        status: form.status,
        notes: form.notes,
      };
      const parsed = isFollowUp
        ? followUpSchema.safeParse({ ...values, assignee: form.person })
        : responsibilitySchema.safeParse({ ...values, person: form.person, description: form.description });
      if (!parsed.success) {
        setErrors(fieldErrors(parsed.error));
        window.setTimeout(() => focusFirstInvalid(document.querySelector<HTMLElement>("[data-dialog-panel]")), 0);
        return;
      }
      const data = parsed.data;
      setBusy(true);
      try {
        if (isFollowUp) {
          await saveFollowUp({
            title: data.title,
            eventId: data.eventId,
            assignee: "assignee" in data ? data.assignee : "",
            dueDate: data.dueDate,
            priority: data.priority as Priority,
            status: data.status as TaskStatus,
            notes: data.notes,
          }, editingId ?? undefined, session?.displayName);
        } else {
          await saveResponsibility({
            title: data.title,
            eventId: data.eventId,
            person: "person" in data && typeof data.person === "string" ? data.person : "",
            description: "description" in data && typeof data.description === "string" ? data.description : "",
            dueDate: data.dueDate,
            priority: data.priority as Priority,
            status: data.status as TaskStatus,
            notes: data.notes,
          }, editingId ?? undefined, session?.displayName);
        }
        toast(editingId ? "Task updated on this device" : "Task saved on this device", "success");
        setFormOpen(false);
      } catch {
        toast("The task could not be saved", "error");
      } finally {
        setBusy(false);
      }
    } finally {
      saveLock.current = false;
    }
  };

  const changeStatus = async (id: string, next: TaskStatus) => {
    try {
      await setTaskStatus(entity, id, next, session?.displayName);
      toast("Task status updated", "success");
    } catch {
      toast("The status could not be updated", "error");
    }
  };

  const remove = async (id: string) => {
    try {
      await deleteEntity(entity, id, session?.displayName);
      toast("Task deleted", "success");
    } catch {
      toast("The task could not be deleted", "error");
    }
  };

  const confirmDelete = async () => {
    if (!deleting || deleteLock.current) return;
    const id = deleting.id;
    deleteLock.current = true;
    setDeleteBusy(true);
    setDeleting(null);
    try {
      await remove(id);
    } finally {
      deleteLock.current = false;
      setDeleteBusy(false);
    }
  };

  const label = isFollowUp ? "Follow-ups" : "Responsibilities";
  const singular = isFollowUp ? "follow-up" : "responsibility";

  const taskMeta = (task: (typeof tasks)[number]) => {
    const owner = "assignee" in task ? task.assignee : task.person;
    const related = events.find((event) => event.id === task.eventId);
    const relatedHref = related ? `/events/${related.id}${related.startDate ? `?date=${related.startDate}` : ""}` : null;
    return { owner, related, relatedHref };
  };

  const statusSelect = (task: (typeof tasks)[number]) => (
    <SelectInput
      aria-label={`Status for ${task.title}`}
      className="h-11 min-h-11 w-auto min-w-36 py-1 text-xs"
      value={task.status}
      onChange={(change) => void changeStatus(task.id, change.target.value as TaskStatus)}
    >
      {TASK_STATUSES.map((value) => <option key={value} value={value}>{TASK_STATUS_LABELS[value]}</option>)}
    </SelectInput>
  );

  const actionButtons = (task: (typeof tasks)[number]) => (
    <>
      <button type="button" className="btn-icon" aria-label={`Edit ${task.title}`} onClick={() => openEdit(task)}><Pencil size={16} aria-hidden="true" /></button>
      <button type="button" className="btn-icon" aria-label={`Delete ${task.title}`} onClick={() => setDeleting({ id: task.id, title: task.title })}><Trash2 size={16} aria-hidden="true" /></button>
    </>
  );

  const renderTaskMeta = (task: (typeof tasks)[number]) => {
    const { owner, related, relatedHref } = taskMeta(task);
    return (
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
        <span>{isFollowUp ? "Assignee" : "Person"}: <span className="font-semibold text-ink">{owner || "Unassigned"}</span></span>
        <span>Due: <span className="font-semibold text-ink">{task.dueDate ? formatDisplayDate(task.dueDate, settings.dateFormat) : "No date"}</span></span>
        {relatedHref ? (
          <Link href={relatedHref} className="font-semibold text-accent-text hover:underline">{related?.title}</Link>
        ) : null}
      </div>
    );
  };

  const renderCard = (task: (typeof tasks)[number]) => (
    <article className="rounded-xl border border-line bg-surface p-4 shadow-panel">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h3 className="min-w-0 flex-1 text-sm font-semibold text-ink">{task.title}</h3>
        <span className={cn("chip", TASK_STATUS_CLASSES[task.status])}>{TASK_STATUS_LABELS[task.status]}</span>
      </div>
      <div className="mt-2">
        <span className={cn("chip", PRIORITY_CLASSES[task.priority])}>{task.priority}</span>
      </div>
      {"description" in task && task.description ? (
        <p className="mt-2 text-xs leading-relaxed text-muted">{task.description}</p>
      ) : null}
      {renderTaskMeta(task)}
      {task.notes ? <p className="mt-3 whitespace-pre-wrap rounded-lg border border-line bg-note p-2.5 text-xs text-muted">{task.notes}</p> : null}
      {canManage ? (
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-3">
          {statusSelect(task)}
          {actionButtons(task)}
        </div>
      ) : null}
    </article>
  );

  return (
    <>
      <PageHeader
        eyebrow="Serving together"
        title={label}
        description={isFollowUp
          ? "Actions that need to be carried forward after an activity. Assign owners, set due dates, and track progress."
          : "Standing roles and duties that keep the choir's programme running smoothly."}
        primaryAction={canManage ? (
          <button type="button" className="btn btn-primary" onClick={openAdd}><Plus size={16} aria-hidden="true" /> Add {singular}</button>
        ) : undefined}
      />

      <div className="mb-3 flex items-center justify-between gap-2 sm:hidden">
        <button
          type="button"
          className="btn btn-secondary min-h-11"
          aria-expanded={filtersOpen}
          aria-controls="task-filters"
          aria-label={`Filters${activeFilterCount > 0 ? `, ${activeFilterCount} active` : ""}`}
          onClick={() => setFiltersOpen((value) => !value)}
        >
          <ListFilter size={16} aria-hidden="true" /> Filters
          {activeFilterCount > 0 ? <span className="chip bg-accent-soft text-accent-text">{activeFilterCount}</span> : null}
          <ChevronDown size={16} aria-hidden="true" className={filtersOpen ? "rotate-180 transition-transform" : "transition-transform"} />
        </button>
        <p className="text-xs text-faint">{filtered.length} of {tasks.length}</p>
      </div>

      <div id="task-filters" className={cn("panel mb-4 grid gap-4 p-4 sm:grid-cols-2 lg:grid-cols-4", filtersOpen ? "grid" : "hidden sm:grid")}>
        <Field label="Search" htmlFor="task-search">
          <div className="relative">
            <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-3 top-3.5 text-faint" />
            <TextInput id="task-search" className="pl-9" value={query} onChange={(change) => setQuery(change.target.value)} placeholder="Search tasks…" />
          </div>
        </Field>
        <Field label="Status" htmlFor="task-status-filter">
          <SelectInput id="task-status-filter" value={status} onChange={(change) => setStatus(change.target.value as TaskStatus | "all")}>
            <option value="all">All statuses</option>
            {TASK_STATUSES.map((value) => <option key={value} value={value}>{TASK_STATUS_LABELS[value]}</option>)}
          </SelectInput>
        </Field>
        <Field label="Priority" htmlFor="task-priority-filter">
          <SelectInput id="task-priority-filter" value={priority} onChange={(change) => setPriority(change.target.value as Priority | "all")}>
            <option value="all">All priorities</option>
            {PRIORITIES.map((value) => <option key={value} value={value}>{value}</option>)}
          </SelectInput>
        </Field>
        <Field label="Event" htmlFor="task-event-filter">
          <SelectInput id="task-event-filter" value={eventId} onChange={(change) => setEventId(change.target.value)}>
            <option value="all">All events</option>
            {events.map((event) => <option key={event.id} value={event.id}>{event.title}</option>)}
          </SelectInput>
        </Field>
        {activeFilterCount > 0 ? (
          <button type="button" className="btn btn-ghost btn-sm justify-self-start lg:col-span-4" onClick={clearFilters}>Clear filters</button>
        ) : null}
      </div>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Task layout">
          <button
            type="button"
            aria-pressed={view === "board"}
            onClick={() => setView("board")}
            className={cn(
              "btn btn-sm min-h-11",
              view === "board" ? "bg-accent text-on-accent hover:bg-accent-hover" : "btn-secondary",
            )}
          >
            <LayoutGrid size={15} aria-hidden="true" /> Board
          </button>
          <button
            type="button"
            aria-pressed={view === "list"}
            onClick={() => setView("list")}
            className={cn(
              "btn btn-sm min-h-11",
              view === "list" ? "bg-accent text-on-accent hover:bg-accent-hover" : "btn-secondary",
            )}
          >
            <List size={15} aria-hidden="true" /> List
          </button>
        </div>
        <p className="text-xs text-muted">{filtered.length} of {tasks.length} shown</p>
      </div>

      {filtered.length === 0 ? (
        <div className="panel">
          <EmptyState
            title={tasks.length === 0 ? `No ${label.toLowerCase()} yet` : "No matching tasks"}
            description={tasks.length === 0
              ? `Authorised organisers can add the first ${singular} here.`
              : "Try clearing one of the filters."}
            icon={<CalendarClock size={21} aria-hidden="true" />}
            action={tasks.length === 0
              ? (canManage ? (
                <button type="button" className="btn btn-primary btn-sm" onClick={openAdd}><Plus size={15} aria-hidden="true" /> Add {singular}</button>
              ) : undefined)
              : (activeFilterCount > 0 ? (
                <button type="button" className="btn btn-secondary btn-sm" onClick={clearFilters}>Clear filters</button>
              ) : undefined)}
          />
        </div>
      ) : view === "board" ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {TASK_STATUSES.map((columnStatus) => {
            const column = filtered.filter((task) => task.status === columnStatus);
            return (
              <section key={columnStatus} aria-labelledby={`board-${columnStatus}`} className="rounded-2xl border border-line bg-surface-subtle p-3 sm:p-4">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h2 id={`board-${columnStatus}`} className="text-sm font-semibold text-ink">{TASK_STATUS_LABELS[columnStatus]}</h2>
                  <span className="chip bg-surface text-muted">{column.length}</span>
                </div>
                {column.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-line bg-note p-4 text-xs text-muted">Nothing here yet.</p>
                ) : (
                  <div className="space-y-3">{column.map((task) => <div key={task.id}>{renderCard(task)}</div>)}</div>
                )}
              </section>
            );
          })}
        </div>
      ) : (
        <ul className="space-y-3">
          {filtered.map((task) => (
            <li key={task.id} className="panel print-break flex flex-wrap items-start gap-4 p-4 sm:p-5">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-sm font-semibold text-ink">{task.title}</h2>
                  <span className={cn("chip", TASK_STATUS_CLASSES[task.status])}>{TASK_STATUS_LABELS[task.status]}</span>
                  <span className={cn("chip", PRIORITY_CLASSES[task.priority])}>{task.priority}</span>
                </div>
                {"description" in task && task.description ? (
                  <p className="mt-2 text-xs leading-relaxed text-muted">{task.description}</p>
                ) : null}
                {renderTaskMeta(task)}
                {task.notes ? <p className="mt-2 whitespace-pre-wrap rounded-lg border border-line bg-note p-2.5 text-xs text-muted">{task.notes}</p> : null}
              </div>
              {canManage ? (
                <div className="flex flex-wrap items-center gap-2">
                  {statusSelect(task)}
                  {actionButtons(task)}
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      )}

      <Dialog
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingId ? `Edit ${singular}` : `Add ${singular}`}
        description="Tasks are stored on this device and synced when a shared connection is available."
        size="lg"
        footer={
          <>
            <button type="button" className="btn btn-ghost" onClick={() => setFormOpen(false)}>Cancel</button>
            <button type="submit" form="task-form" className="btn btn-primary" disabled={busy}>{busy ? "Saving…" : "Save task"}</button>
          </>
        }
      >
        <form id="task-form" className="space-y-5" onSubmit={(event) => { event.preventDefault(); void save(); }} noValidate>
          <div className="space-y-4">
            <p className="eyebrow">The task</p>
            <Field label="Task title" htmlFor="task-title" error={errors.title} required>
              <TextInput id="task-title" value={form.title} onChange={(change) => set("title", change.target.value)} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={isFollowUp ? "Assignee" : "Person"} htmlFor="task-person">
                <TextInput id="task-person" value={form.person} onChange={(change) => set("person", change.target.value)} />
              </Field>
              <Field label="Related event" htmlFor="task-event">
                <SelectInput id="task-event" value={form.eventId} onChange={(change) => set("eventId", change.target.value)}>
                  <option value="">No related event</option>
                  {events.map((event) => <option key={event.id} value={event.id}>{event.title}</option>)}
                </SelectInput>
              </Field>
            </div>
            {!isFollowUp ? (
              <Field label="Description" htmlFor="task-description">
                <TextArea id="task-description" rows={2} value={form.description} onChange={(change) => set("description", change.target.value)} />
              </Field>
            ) : null}
          </div>
          <div className="space-y-4 border-t border-line pt-5">
            <p className="eyebrow">Schedule &amp; progress</p>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Due date" htmlFor="task-due">
                <TextInput id="task-due" type="date" value={form.dueDate} onChange={(change) => set("dueDate", change.target.value)} />
              </Field>
              <Field label="Priority" htmlFor="task-priority">
                <SelectInput id="task-priority" value={form.priority} onChange={(change) => set("priority", change.target.value as Priority)}>
                  {PRIORITIES.map((value) => <option key={value} value={value}>{value}</option>)}
                </SelectInput>
              </Field>
              <Field label="Status" htmlFor="task-form-status">
                <SelectInput id="task-form-status" value={form.status} onChange={(change) => set("status", change.target.value as TaskStatus)}>
                  {TASK_STATUSES.map((value) => <option key={value} value={value}>{TASK_STATUS_LABELS[value]}</option>)}
                </SelectInput>
              </Field>
            </div>
            <Field label="Notes" htmlFor="task-notes">
              <TextArea id="task-notes" rows={3} value={form.notes} onChange={(change) => set("notes", change.target.value)} />
            </Field>
          </div>
        </form>
      </Dialog>

      <Dialog
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title="Delete task"
        description={deleting ? `“${deleting.title}” will be removed from this device.` : undefined}
        footer={
          <>
            <button type="button" className="btn btn-ghost" disabled={deleteBusy} onClick={() => setDeleting(null)}>Cancel</button>
            <button type="button" className="btn btn-danger" disabled={deleteBusy} onClick={() => void confirmDelete()}>{deleteBusy ? "Deleting…" : "Delete task"}</button>
          </>
        }
      >
        <p className="text-sm leading-relaxed text-muted">This cannot be undone on this device. If a shared connection is available, the deletion is queued for sync.</p>
      </Dialog>
    </>
  );
}
