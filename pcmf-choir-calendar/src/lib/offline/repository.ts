import { safeAttachmentHref } from "@/lib/attachments";
import { addDaysToKey, differenceInCalendarDays, isValidDateKey, remainingOccurrenceCount } from "@/lib/dates";
import { DEFAULT_CATEGORIES } from "@/lib/categories";
import { db, type SettingRecord } from "@/lib/offline/db";
import { scopedDeleteChange } from "@/lib/offline/recurrence-mutations";
import { newId } from "@/lib/utils";
import type {
  Announcement,
  AuditEntry,
  ChoirEvent,
  EventCategory,
  EventStatus,
  FollowUpTask,
  Priority,
  Recurrence,
  Responsibility,
  SyncEntity,
  SyncState,
  TaskStatus,
} from "@/types";

export type EditScope = "this" | "future" | "all";

export type EventDraft = Pick<
  ChoirEvent,
  | "title" | "categoryId" | "startDate" | "endDate" | "startTime" | "endTime"
  | "allDay" | "location" | "description" | "coordinator" | "status" | "recurrence"
  | "visibility" | "assignedPeople" | "attachments" | "internalNotes"
>;

export type TaskDraft = {
  title: string;
  eventId: string | null;
  assignee: string;
  dueDate: string | null;
  priority: Priority;
  status: TaskStatus;
  notes: string;
};

export type ResponsibilityDraft = Omit<TaskDraft, "assignee"> & {
  person: string;
  description: string;
};

export interface LocalPreferences {
  settings: Record<string, unknown> | null;
  session: Record<string, unknown> | null;
}

const DEVICE_ID_KEY = "pcmf-device-id";
const SESSION_KEY = "pcmf-session";
const SETTINGS_KEY = "pcmf-settings";
const SYNC_STATE_KEY = "sync-state";
const SYSTEM_ACTOR = "This device";

export function getDeviceId(): string {
  if (typeof window === "undefined") return "server";
  let id = window.localStorage.getItem(DEVICE_ID_KEY);
  if (!id) {
    id = newId();
    window.localStorage.setItem(DEVICE_ID_KEY, id);
  }
  return id;
}

function readPreference(key: string): Record<string, unknown> | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== "object" || Array.isArray(value)) return null;
    return value as Record<string, unknown>;
  } catch {
    return null;
  }
}

export function getLocalPreferences(): LocalPreferences {
  return {
    settings: readPreference(SETTINGS_KEY),
    session: readPreference(SESSION_KEY),
  };
}

export function setLocalPreferences(preferences: LocalPreferences): void {
  if (typeof window === "undefined") return;
  try {
    for (const [key, value] of [[SETTINGS_KEY, preferences.settings], [SESSION_KEY, preferences.session]] as const) {
      if (value && typeof value === "object" && !Array.isArray(value)) {
        window.localStorage.setItem(key, JSON.stringify(value));
      } else {
        window.localStorage.removeItem(key);
      }
    }
  } catch {
    return;
  }
}

function now(): string {
  return new Date().toISOString();
}

function currentCreatedBy(): string {
  if (typeof window === "undefined") return "local";
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    if (!raw) return "local";
    const session = JSON.parse(raw) as { userId?: string; email?: string; displayName?: string };
    return session.userId || session.email || session.displayName || "local";
  } catch {
    return "local";
  }
}

async function enqueue(
  entity: SyncEntity,
  entityId: string,
  op: "upsert" | "delete",
  payload: unknown,
  baseVersion: number,
): Promise<void> {
  const queued = await db.syncOperations
    .where("entityId")
    .equals(entityId)
    .filter((item) => item.entity === entity)
    .first();
  const queuedTime = queued ? Date.parse(queued.createdAt) : Number.NaN;
  const createdAt = Number.isFinite(queuedTime)
    ? new Date(Math.max(Date.now(), queuedTime + 1)).toISOString()
    : now();
  if (queued) {
    await db.syncOperations.delete(queued.id);
    baseVersion = queued.baseVersion;
  }
  await db.syncOperations.add({
    id: newId(),
    entity,
    entityId,
    op,
    payload,
    baseVersion,
    deviceId: getDeviceId(),
    createdAt,
    attempts: 0,
    lastError: null,
  });
  if (typeof navigator !== "undefined" && navigator.onLine && "serviceWorker" in navigator) {
    void navigator.serviceWorker.ready
      .then((registration) => {
        const withSync = registration as ServiceWorkerRegistration & {
          sync?: { register: (tag: string) => Promise<void> };
        };
        return withSync.sync?.register("pcmf-sync");
      })
      .catch(() => undefined);
  }
}

async function audit(action: string, entity: string, entityId: string, actor = SYSTEM_ACTOR): Promise<void> {
  const entry: AuditEntry = { id: newId(), action, entity, entityId, actor, at: now() };
  await db.audit.add(entry);
}

export async function initializeLocalData(): Promise<void> {
  const count = await db.categories.count();
  if (count === 0) {
    await db.categories.bulkAdd(
        DEFAULT_CATEGORIES.map((category) => ({
          ...category,
          version: 1,
          remoteVersion: null,
          syncState: "synced" as const,
        })),
    );
  }
}

export function baseEvent(draft: EventDraft): ChoirEvent {
  const timestamp = now();
  return {
    ...draft,
    id: newId(),
    seriesId: newId(),
    isException: false,
    originalDate: null,
    excludedDates: [],
    createdAt: timestamp,
    updatedAt: timestamp,
    createdBy: currentCreatedBy(),
    version: 1,
    remoteVersion: null,
    syncState: "pending",
    deletedAt: null,
  };
}

function nextVersion<T extends { version: number; updatedAt: string; syncState: SyncState }>(record: T): T {
  return { ...record, version: record.version + 1, updatedAt: now(), syncState: "pending" as const };
}

async function commitEvent(event: ChoirEvent, actor?: string): Promise<void> {
  await db.transaction("rw", db.events, db.syncOperations, db.audit, async () => {
    await db.events.put(event);
    await enqueue("events", event.id, "upsert", event, event.remoteVersion ?? 0);
    await audit("save", "event", event.id, actor);
  });
}

export async function createEvent(draft: EventDraft, actor?: string): Promise<ChoirEvent> {
  const event = baseEvent(draft);
  await commitEvent(event, actor);
  return event;
}

function withDraft(event: ChoirEvent, draft: EventDraft): ChoirEvent {
  return {
    ...event,
    ...draft,
    seriesId: event.seriesId,
    excludedDates: event.excludedDates,
    originalDate: event.originalDate,
    isException: event.isException,
  };
}

export async function updateEvent(
  id: string,
  draft: EventDraft,
  scope: EditScope = "all",
  occurrenceDate: string | null = null,
  actor?: string,
): Promise<void> {
  const event = await db.events.get(id);
  if (!event) throw new Error("Event not found");
  const recurring = event.recurrence.frequency !== "none" && !event.isException;

  if (!recurring || scope === "all" || !occurrenceDate) {
    await commitEvent(nextVersion(withDraft(event, draft)), actor);
    return;
  }

  if (scope === "this") {
    await db.transaction("rw", db.events, db.syncOperations, db.audit, async () => {
      const master = nextVersion({
        ...event,
        excludedDates: Array.from(new Set([...event.excludedDates, occurrenceDate])).sort(),
      });
      await db.events.put(master);
      await enqueue("events", master.id, "upsert", master, master.remoteVersion ?? 0);

      const span = Math.max(0, differenceInCalendarDays(event.startDate, event.endDate || event.startDate));
      const exception = nextVersion({
        ...baseEvent(draft),
        seriesId: event.seriesId,
        isException: true,
        originalDate: occurrenceDate,
        startDate: occurrenceDate,
        endDate: addDaysToKey(occurrenceDate, span),
        excludedDates: [],
      });
      await db.events.put(exception);
      await enqueue("events", exception.id, "upsert", exception, 0);
      await audit("edit-occurrence", "event", event.id, actor);
    });
    return;
  }

  const previousDay = addDaysToKey(occurrenceDate, -1);
  const remaining = event.recurrence.count !== null
    ? Math.max(1, remainingOccurrenceCount(event, occurrenceDate))
    : null;
  await db.transaction("rw", db.events, db.syncOperations, db.audit, async () => {
    const masterEnd = event.recurrence.endDate && event.recurrence.endDate < previousDay
      ? event.recurrence.endDate
      : previousDay;
    const master = nextVersion({
      ...event,
      recurrence: { ...event.recurrence, endDate: masterEnd, count: null },
    });
    await db.events.put(master);
    await enqueue("events", master.id, "upsert", master, master.remoteVersion ?? 0);

    const span = Math.max(0, differenceInCalendarDays(event.startDate, event.endDate || event.startDate));
    const recurrence: Recurrence = {
      ...draft.recurrence,
      endDate: draft.recurrence.frequency === "none" ? null : draft.recurrence.endDate,
      count: draft.recurrence.frequency === "none" ? null
        : (draft.recurrence.count ?? (draft.recurrence.endDate ? null : remaining)),
    };
    const continuation = nextVersion({
      ...baseEvent(draft),
      seriesId: newId(),
      startDate: occurrenceDate,
      endDate: addDaysToKey(occurrenceDate, span),
      recurrence,
      isException: false,
      originalDate: null,
      excludedDates: event.excludedDates.filter((date) => date >= occurrenceDate),
    });
    await db.events.put(continuation);
    await enqueue("events", continuation.id, "upsert", continuation, 0);
    await audit("edit-future", "event", event.id, actor);
  });
}

export async function setEventStatus(
  id: string,
  status: EventStatus,
  scope: EditScope = "all",
  occurrenceDate: string | null = null,
  actor?: string,
): Promise<void> {
  const event = await db.events.get(id);
  if (!event) throw new Error("Event not found");
  const scopedThis = scope === "this" && Boolean(occurrenceDate);
  const start = scopedThis && occurrenceDate ? occurrenceDate : event.startDate;
  const span = Math.max(0, differenceInCalendarDays(event.startDate, event.endDate || event.startDate));
  const draft: EventDraft = {
    title: event.title,
    categoryId: event.categoryId,
    startDate: start,
    endDate: addDaysToKey(start, span),
    startTime: event.startTime,
    endTime: event.endTime,
    allDay: event.allDay,
    location: event.location,
    description: event.description,
    coordinator: event.coordinator,
    status,
    recurrence: event.recurrence,
    visibility: event.visibility,
    assignedPeople: event.assignedPeople,
    attachments: event.attachments,
    internalNotes: event.internalNotes,
  };
  await updateEvent(id, draft, scope, occurrenceDate, actor);
}

export async function duplicateEvent(
  id: string,
  occurrenceDate: string | null = null,
  actor?: string,
): Promise<ChoirEvent | null> {
  const event = await db.events.get(id);
  if (!event) return null;
  const span = Math.max(0, differenceInCalendarDays(event.startDate, event.endDate || event.startDate));
  const start = occurrenceDate && isValidDateKey(occurrenceDate) ? occurrenceDate : event.startDate;
  const copy = nextVersion({
    ...event,
    id: newId(),
    title: `${event.title} (copy)`,
    startDate: start,
    endDate: addDaysToKey(start, span),
    seriesId: newId(),
    isException: false,
    originalDate: null,
    excludedDates: [],
    recurrence: { ...event.recurrence, frequency: "none" as const },
    attachments: event.attachments.map((attachment) => ({ ...attachment })),
    createdAt: now(),
    remoteVersion: null,
    syncState: "pending",
  });
  await commitEvent(copy, actor);
  return copy;
}

export async function deleteEvent(
  id: string,
  scope: EditScope = "all",
  occurrenceDate: string | null = null,
  actor?: string,
): Promise<void> {
  const event = await db.events.get(id);
  if (!event) throw new Error("Event not found");
  const recurring = event.recurrence.frequency !== "none" && !event.isException;
  const scoped = recurring ? scopedDeleteChange(event, scope, occurrenceDate) : null;
  if (scoped) {
    const action = scope === "this" ? "delete-occurrence" : "delete-future";
    const master = nextVersion(scoped);
    await db.transaction("rw", db.events, db.syncOperations, db.audit, async () => {
      await db.events.put(master);
      await enqueue("events", master.id, "upsert", master, master.remoteVersion ?? 0);
      await audit(action, "event", event.id, actor);
    });
    return;
  }
  const series = event.seriesId
    ? await db.events.where("seriesId").equals(event.seriesId).toArray()
    : [];
  const targets = series.length > 0 ? series : [event];
  await db.transaction("rw", db.events, db.syncOperations, db.audit, async () => {
    for (const target of targets) {
      const tombstone = nextVersion({ ...target, deletedAt: now() });
      await db.events.put(tombstone);
      await enqueue("events", tombstone.id, "delete", tombstone, tombstone.remoteVersion ?? 0);
      await audit("delete", "event", tombstone.id, actor);
    }
  });
}

export function eventToDraft(event: ChoirEvent): EventDraft {
  return {
    title: event.title,
    categoryId: event.categoryId,
    startDate: event.startDate,
    endDate: event.endDate || event.startDate,
    startTime: event.startTime,
    endTime: event.endTime,
    allDay: event.allDay,
    location: event.location,
    description: event.description,
    coordinator: event.coordinator,
    status: event.status,
    recurrence: event.recurrence,
    visibility: event.visibility,
    assignedPeople: event.assignedPeople,
    attachments: event.attachments,
    internalNotes: event.internalNotes,
  };
}

function taskBase<T extends object>(fields: T) {
  const timestamp = now();
  return {
    ...fields,
    id: newId(),
    createdAt: timestamp,
    updatedAt: timestamp,
    version: 1,
    remoteVersion: null,
    syncState: "pending" as const,
    deletedAt: null,
  };
}

export async function saveFollowUp(draft: TaskDraft, id?: string, actor?: string): Promise<FollowUpTask> {
  const existing = id ? await db.followups.get(id) : undefined;
  const record: FollowUpTask = existing
    ? nextVersion({ ...existing, ...draft })
    : taskBase(draft);
  await db.transaction("rw", db.followups, db.syncOperations, db.audit, async () => {
    await db.followups.put(record);
    await enqueue("followups", record.id, "upsert", record, record.remoteVersion ?? 0);
    await audit(existing ? "edit" : "create", "follow-up", record.id, actor);
  });
  return record;
}

export async function saveResponsibility(
  draft: ResponsibilityDraft,
  id?: string,
  actor?: string,
): Promise<Responsibility> {
  const existing = id ? await db.responsibilities.get(id) : undefined;
  const record: Responsibility = existing
    ? nextVersion({ ...existing, ...draft })
    : taskBase(draft);
  await db.transaction("rw", db.responsibilities, db.syncOperations, db.audit, async () => {
    await db.responsibilities.put(record);
    await enqueue("responsibilities", record.id, "upsert", record, record.remoteVersion ?? 0);
    await audit(existing ? "edit" : "create", "responsibility", record.id, actor);
  });
  return record;
}

export async function setTaskStatus(
  entity: "followups" | "responsibilities",
  id: string,
  status: TaskStatus,
  actor?: string,
): Promise<void> {
  if (entity === "followups") {
    const task = await db.followups.get(id);
    if (!task) return;
    await saveFollowUp(
      {
        title: task.title, eventId: task.eventId, assignee: task.assignee,
        dueDate: task.dueDate, priority: task.priority, status, notes: task.notes,
      },
      id,
      actor,
    );
    return;
  }
  const task = await db.responsibilities.get(id);
  if (!task) return;
  await saveResponsibility(
      {
        title: task.title, eventId: task.eventId,
        dueDate: task.dueDate, priority: task.priority, status, notes: task.notes,
        person: task.person, description: task.description,
      },
    id,
    actor,
  );
}

export async function deleteEntity(
  entity: "events" | "followups" | "responsibilities",
  id: string,
  actor?: string,
): Promise<void> {
  const timestamp = now();
  if (entity === "events") return deleteEvent(id, "all", null, actor);
  if (entity === "followups") {
    const task = await db.followups.get(id);
    if (!task) return;
    const tombstone = nextVersion({ ...task, deletedAt: timestamp });
    await db.transaction("rw", db.followups, db.syncOperations, db.audit, async () => {
      await db.followups.put(tombstone);
      await enqueue("followups", id, "delete", tombstone, tombstone.remoteVersion ?? 0);
      await audit("delete", "follow-up", id, actor);
    });
    return;
  }
  const task = await db.responsibilities.get(id);
  if (!task) return;
  const tombstone = nextVersion({ ...task, deletedAt: timestamp });
  await db.transaction("rw", db.responsibilities, db.syncOperations, db.audit, async () => {
    await db.responsibilities.put(tombstone);
    await enqueue("responsibilities", id, "delete", tombstone, tombstone.remoteVersion ?? 0);
    await audit("delete", "responsibility", id, actor);
  });
}

export async function saveCategory(category: EventCategory, actor?: string): Promise<void> {
  const saved: EventCategory = category.remoteVersion === null
    ? { ...category, version: 1, syncState: "pending" }
    : { ...category, version: category.version + 1, syncState: "pending" };
  await db.transaction("rw", db.categories, db.syncOperations, db.audit, async () => {
    await db.categories.put(saved);
    await enqueue("categories", saved.id, "upsert", saved, category.remoteVersion ?? 0);
    await audit("save", "category", saved.id, actor);
  });
}

export async function deleteCategory(id: string, actor?: string): Promise<void> {
  const category = await db.categories.get(id);
  if (!category) return;
  const archived = { ...category, archived: true };
  await saveCategory(archived, actor);
}

export interface BackupPayload {
  app: "pcmf-choir-calendar";
  version: 1;
  exportedAt: string;
  data: {
    events: ChoirEvent[];
    categories: EventCategory[];
    followups: FollowUpTask[];
    responsibilities: Responsibility[];
    announcements: Announcement[];
    audit: AuditEntry[];
    settings: unknown[];
    preferences: LocalPreferences;
  };
}

export async function exportLocalData(): Promise<string> {
  const [events, categories, followups, responsibilities, announcements, audit, settings] = await Promise.all([
    db.events.toArray(),
    db.categories.toArray(),
    db.followups.toArray(),
    db.responsibilities.toArray(),
    db.announcements.toArray(),
    db.audit.toArray(),
    db.settings.toArray(),
  ]);
  const payload: BackupPayload = {
    app: "pcmf-choir-calendar",
    version: 1,
    exportedAt: now(),
    data: { events, categories, followups, responsibilities, announcements, audit, settings, preferences: getLocalPreferences() },
  };
  return JSON.stringify(payload, null, 2);
}

function validPreference(value: unknown): value is Record<string, unknown> | null {
  return value === null || (typeof value === "object" && !Array.isArray(value));
}

export async function importLocalData(json: string): Promise<void> {
  let parsed: BackupPayload;
  try {
    parsed = JSON.parse(json) as BackupPayload;
  } catch {
    throw new Error("This file is not a PCMF Choir backup");
  }
  const collections = ["events", "categories", "followups", "responsibilities", "announcements", "audit", "settings"] as const;
  if (parsed?.app !== "pcmf-choir-calendar" || !parsed.data ||
      collections.some((key) => !Array.isArray(parsed.data[key]))) {
    throw new Error("This file is not a PCMF Choir backup");
  }
  const rawPreferences = (parsed.data as { preferences?: unknown }).preferences;
  if (rawPreferences !== undefined && (typeof rawPreferences !== "object" || rawPreferences === null || Array.isArray(rawPreferences))) {
    throw new Error("This file is not a PCMF Choir backup");
  }
  const preferences = (rawPreferences ?? {}) as Partial<LocalPreferences>;
  if (!validPreference(preferences.settings) || !validPreference(preferences.session)) {
    throw new Error("This file is not a PCMF Choir backup");
  }
  const normalizedPreferences: LocalPreferences = {
    settings: preferences.settings ?? null,
    session: preferences.session ?? null,
  };

  const restore = <T extends { id: string; remoteVersion: number | null; syncState: SyncState }>(
    records: T[],
  ): T[] => records.map((record) => ({
    ...record,
    syncState: record.syncState === "conflict" ? "conflict" : "pending",
    remoteVersion: record.remoteVersion ?? null,
  }));

  const events = restore(parsed.data.events).map((event) => ({
    ...event,
    attachments: (event.attachments ?? []).filter((attachment) => {
      const href = attachment.dataUrl ?? attachment.url;
      return Boolean(href && safeAttachmentHref(href) === href.trim());
    }),
  }));
  const categories = restore(parsed.data.categories);
  const followups = restore(parsed.data.followups);
  const responsibilities = restore(parsed.data.responsibilities);

  await db.transaction(
    "rw",
    [db.events, db.categories, db.followups, db.responsibilities, db.announcements, db.audit, db.settings, db.syncOperations, db.conflicts],
    async () => {
      await db.syncOperations.clear();
      await db.conflicts.clear();
      await db.events.clear();
      await db.categories.clear();
      await db.followups.clear();
      await db.responsibilities.clear();
      await db.announcements.clear();
      await db.audit.clear();
      await db.settings.clear();
      await db.events.bulkPut(events);
      await db.categories.bulkPut(categories);
      await db.followups.bulkPut(followups);
      await db.responsibilities.bulkPut(responsibilities);
      await db.announcements.bulkPut(parsed.data.announcements);
      await db.audit.bulkPut(parsed.data.audit);
      await db.settings.bulkPut(parsed.data.settings as SettingRecord[]);
      const opFor = (record: { deletedAt?: string | null }): "upsert" | "delete" =>
        record.deletedAt ? "delete" : "upsert";
      for (const event of events) await enqueue("events", event.id, opFor(event), event, event.remoteVersion ?? 0);
      for (const category of categories) await enqueue("categories", category.id, "upsert", category, category.remoteVersion ?? 0);
      for (const followup of followups) await enqueue("followups", followup.id, opFor(followup), followup, followup.remoteVersion ?? 0);
      for (const responsibility of responsibilities) await enqueue("responsibilities", responsibility.id, opFor(responsibility), responsibility, responsibility.remoteVersion ?? 0);
      await db.settings.put({
        key: SYNC_STATE_KEY,
        value: { status: "local-only", inProgress: false, lastError: null },
      });
    },
  );
  setLocalPreferences(normalizedPreferences);
}

export async function clearPendingOperations(): Promise<void> {
  await db.syncOperations.clear();
}

export function emptyRecurrence(): Recurrence {
  return { frequency: "none", interval: 1, weekdays: [], endDate: null, count: null };
}
