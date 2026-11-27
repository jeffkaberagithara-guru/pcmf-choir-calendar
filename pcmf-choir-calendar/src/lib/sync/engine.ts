import { isSupabaseConfigured, getSupabase } from "@/lib/supabase/client";
import { db, type SettingRecord } from "@/lib/offline/db";
import { getDeviceId } from "@/lib/offline/repository";
import { newId } from "@/lib/utils";
import type {
  ChoirEvent,
  EventCategory,
  FollowUpTask,
  Responsibility,
  SyncConflict,
  SyncEntity,
  SyncOperation,
} from "@/types";

export type SyncStatus = "idle" | "syncing" | "offline" | "local-only" | "error" | "success";

export interface SyncStateSnapshot {
  status: SyncStatus;
  lastSyncAt: string | null;
  lastSuccessfulSyncAt: string | null;
  lastError: string | null;
  pendingCount: number;
  conflictCount: number;
  inProgress: boolean;
}

const STATE_KEY = "sync-state";
const PULL_PAGE_SIZE = 500;

const DEFAULT_STATE: SyncStateSnapshot = {
  status: "idle",
  lastSyncAt: null,
  lastSuccessfulSyncAt: null,
  lastError: null,
  pendingCount: 0,
  conflictCount: 0,
  inProgress: false,
};

export async function readSyncState(): Promise<SyncStateSnapshot> {
  const record = await db.settings.get(STATE_KEY);
  const pendingCount = await db.syncOperations.count();
  const conflicts = await db.conflicts.toArray();
  const conflictCount = conflicts.filter((item) => !item.resolvedAt).length;
  const stored = { ...DEFAULT_STATE, ...((record?.value as Partial<SyncStateSnapshot>) ?? {}) };
  const lastSyncTime = stored.lastSyncAt ? Date.parse(stored.lastSyncAt) : Number.NaN;
  const stale = stored.inProgress &&
    (!Number.isFinite(lastSyncTime) || Date.now() - lastSyncTime > 10 * 60 * 1000);
  if (!stale) return { ...stored, pendingCount, conflictCount };
  const reset: SyncStateSnapshot = {
    ...stored,
    inProgress: false,
    status: "error",
    lastError: stored.lastError ?? "A previous synchronisation was interrupted. It will retry on the next run.",
  };
  await db.settings.put({ key: STATE_KEY, value: reset });
  return { ...reset, pendingCount, conflictCount };
}

export async function writeSyncState(patch: Partial<SyncStateSnapshot>): Promise<SyncStateSnapshot> {
  const current = await readSyncState();
  const next = { ...current, ...patch };
  const record: SettingRecord = { key: STATE_KEY, value: next };
  await db.settings.put(record);
  return next;
}

type LocalRecord = ChoirEvent | FollowUpTask | Responsibility | EventCategory;

export function syncPrivateRole(role?: string): boolean {
  return role === "super_admin" || role === "calendar_admin" || role === "event_coordinator";
}

export function canSyncPrivateDetails(role?: string): boolean {
  if (role !== undefined) return syncPrivateRole(role);
  if (typeof window === "undefined") return true;
  try {
    const raw = window.localStorage.getItem("pcmf-session");
    if (!raw) return false;
    const storedRole = (JSON.parse(raw) as { role?: string }).role;
    return syncPrivateRole(storedRole);
  } catch {
    return false;
  }
}

export function shouldUseSharedSync(session: { mode?: string } | null): boolean {
  return session?.mode === "supabase";
}

function storedSyncSession(): { mode?: string } | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem("pcmf-session");
    return raw ? (JSON.parse(raw) as { mode?: string }) : null;
  } catch {
    return null;
  }
}

function toRemote(entity: SyncEntity, record: LocalRecord): Record<string, unknown> {
  const base = record as unknown as Record<string, unknown>;
  const common = {
    id: base.id,
    created_by: base.createdBy ?? "",
    created_at: base.createdAt ?? new Date().toISOString(),
    updated_at: base.updatedAt ?? new Date().toISOString(),
    deleted_at: base.deletedAt ?? null,
    version: base.version ?? 1,
  };
  switch (entity) {
    case "events": {
      const event = record as ChoirEvent;
      const mayReadPrivate = event.visibility === "private" || canSyncPrivateDetails();
      return {
        ...common,
        title: event.title,
        category_id: event.categoryId,
        start_date: event.startDate,
        end_date: event.endDate || event.startDate,
        start_time: event.allDay ? null : event.startTime || null,
        end_time: event.allDay ? null : event.endTime || null,
        all_day: event.allDay,
        location: event.location,
        description: event.description,
        coordinator: event.coordinator,
        status: event.status,
        recurrence: event.recurrence,
        series_id: event.seriesId,
        is_exception: event.isException,
        original_date: event.originalDate,
        excluded_dates: event.excludedDates,
        assigned_people: event.assignedPeople,
        visibility: event.visibility,
        internal_notes: mayReadPrivate ? event.internalNotes : "",
        attachments: event.attachments,
      };
    }
    case "followups": {
      const task = record as FollowUpTask;
      return {
        ...common, title: task.title, event_id: task.eventId, assignee: task.assignee,
        due_date: task.dueDate, priority: task.priority, status: task.status, notes: task.notes,
      };
    }
    case "responsibilities": {
      const task = record as Responsibility;
      return {
        ...common, title: task.title, person: task.person, event_id: task.eventId,
        description: task.description, due_date: task.dueDate, priority: task.priority,
        status: task.status, notes: task.notes,
      };
    }
    case "categories": {
      const category = record as EventCategory;
      return {
        id: category.id, name: category.name, group: category.group,
        color_key: category.colorKey, sort_order: category.order, archived: category.archived,
        version: category.version ?? 1,
      };
    }
  }
}

function fromRemote(entity: SyncEntity, row: Record<string, unknown>): LocalRecord {
  const get = (key: string) => row[key] ?? null;
  const str = (key: string) => String(get(key) ?? "");
  switch (entity) {
    case "events": {
      const event: ChoirEvent = {
        id: str("id"), title: str("title"), categoryId: str("category_id"),
        startDate: str("start_date"), endDate: str("end_date") || str("start_date"),
        startTime: str("start_time") || "09:00", endTime: str("end_time") || "10:00",
        allDay: Boolean(get("all_day")), location: str("location"), description: str("description"),
        coordinator: str("coordinator"), status: str("status") as ChoirEvent["status"],
        recurrence: (get("recurrence") as ChoirEvent["recurrence"]) ?? {
          frequency: "none", interval: 1, weekdays: [], endDate: null, count: null,
        },
        seriesId: get("series_id") ? str("series_id") : null,
        isException: Boolean(get("is_exception")),
        originalDate: get("original_date") ? str("original_date") : null,
        excludedDates: (get("excluded_dates") as string[]) ?? [],
        assignedPeople: (get("assigned_people") as string[]) ?? [],
        visibility: str("visibility") === "private" ? "private" : "published",
        internalNotes: str("internal_notes"),
        attachments: (get("attachments") as ChoirEvent["attachments"]) ?? [],
        createdAt: str("created_at"), updatedAt: str("updated_at"),
        createdBy: str("created_by") || "remote", version: Number(get("version") ?? 1),
        remoteVersion: Number(get("version") ?? 1), syncState: "synced",
        deletedAt: get("deleted_at") ? str("deleted_at") : null,
      };
      return event;
    }
    case "followups": {
      const task: FollowUpTask = {
        id: str("id"), title: str("title"), eventId: get("event_id") ? str("event_id") : null,
        assignee: str("assignee"), dueDate: get("due_date") ? str("due_date").slice(0, 10) : null,
        priority: str("priority") as FollowUpTask["priority"],
        status: str("status") as FollowUpTask["status"], notes: str("notes"),
        createdAt: str("created_at"), updatedAt: str("updated_at"),
        version: Number(get("version") ?? 1), remoteVersion: Number(get("version") ?? 1),
        syncState: "synced", deletedAt: get("deleted_at") ? str("deleted_at") : null,
      };
      return task;
    }
    case "responsibilities": {
      const task: Responsibility = {
        id: str("id"), title: str("title"), person: str("person"),
        eventId: get("event_id") ? str("event_id") : null, description: str("description"),
        dueDate: get("due_date") ? str("due_date").slice(0, 10) : null,
        priority: str("priority") as Responsibility["priority"],
        status: str("status") as Responsibility["status"], notes: str("notes"),
        createdAt: str("created_at"), updatedAt: str("updated_at"),
        version: Number(get("version") ?? 1), remoteVersion: Number(get("version") ?? 1),
        syncState: "synced", deletedAt: get("deleted_at") ? str("deleted_at") : null,
      };
      return task;
    }
    case "categories": {
      const category: EventCategory = {
        id: str("id"), name: str("name"), group: str("group"), colorKey: str("color_key"),
        order: Number(get("sort_order") ?? 0), archived: Boolean(get("archived")),
        version: Number(get("version") ?? 1), remoteVersion: Number(get("version") ?? 1),
        syncState: "synced",
      };
      return category;
    }
  }
}

function tableFor(entity: SyncEntity): string {
  switch (entity) {
    case "events": return "events";
    case "categories": return "event_categories";
    case "followups": return "follow_up_tasks";
    case "responsibilities": return "responsibilities";
  }
}

function selectTableFor(entity: SyncEntity): string {
  return entity === "events" ? "events_readable" : tableFor(entity);
}

function localTable(entity: SyncEntity) {
  switch (entity) {
    case "events": return db.events;
    case "categories": return db.categories;
    case "followups": return db.followups;
    case "responsibilities": return db.responsibilities;
  }
}

function conflictRemote(entity: SyncEntity, remote: unknown): LocalRecord {
  const row = remote as Record<string, unknown>;
  if (typeof row?.syncState === "string") return row as unknown as LocalRecord;
  return fromRemote(entity, row);
}

async function recordConflict(operation: SyncOperation, remote: unknown): Promise<SyncConflict> {
  const existing = await db.conflicts
    .where("entityId")
    .equals(operation.entityId)
    .filter((item) => item.entity === operation.entity && !item.resolvedAt)
    .first();
  if (existing) {
    const updated = { ...existing, remote, detectedAt: new Date().toISOString() };
    await db.conflicts.put(updated);
    return updated;
  }
  const conflict: SyncConflict = {
    id: newId(), entity: operation.entity, entityId: operation.entityId,
    local: operation.payload, remote, detectedAt: new Date().toISOString(),
    resolvedAt: null, resolution: null,
  };
  await db.conflicts.put(conflict);
  return conflict;
}

let syncMutex = false;
let rerunRequested = false;

export async function syncNow(): Promise<SyncStateSnapshot> {
  if (syncMutex) {
    rerunRequested = true;
    return readSyncState();
  }
  syncMutex = true;
  try {
    let snapshot: SyncStateSnapshot;
    do {
      rerunRequested = false;
      snapshot = await runSync();
    } while (rerunRequested);
    return snapshot;
  } finally {
    syncMutex = false;
    rerunRequested = false;
  }
}

async function runSync(): Promise<SyncStateSnapshot> {
  const state = await readSyncState();
  if (state.inProgress) {
    await writeSyncState({ inProgress: false, status: "idle", lastSyncAt: null });
  }
  await writeSyncState({ inProgress: true, status: "syncing", lastSyncAt: new Date().toISOString(), lastError: null });

  if (!shouldUseSharedSync(storedSyncSession())) {
    return writeSyncState({
      inProgress: false,
      status: "local-only",
      lastError: "Local device session. Changes stay on this device until you sign in to the shared calendar.",
    });
  }

  const supabase = getSupabase();

  if (!isSupabaseConfigured || !supabase) {
    return writeSyncState({
      inProgress: false,
      status: "local-only",
      lastError: "Supabase is not configured. Changes are stored safely on this device.",
    });
  }

  if (typeof navigator !== "undefined" && !navigator.onLine) {
    return writeSyncState({
      inProgress: false, status: "offline", lastError: "No internet connection. Changes remain on this device.",
    });
  }

  try {
    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError || !authData.user) {
      return writeSyncState({
        inProgress: false, status: "error", lastError: "Sign in before synchronising.",
      });
    }

    const operations = await db.syncOperations.orderBy("createdAt").toArray();
    let pushed = 0;
    let failed = 0;
    let skipped = 0;
    let privateSkipped = 0;
    for (const operation of operations) {
      const payload = operation.payload as LocalRecord;
      if (
        operation.entity === "events"
        && (payload as ChoirEvent).visibility === "private"
        && !canSyncPrivateDetails()
      ) {
        privateSkipped++;
        skipped++;
        continue;
      }
      const attempts = operation.attempts ?? 0;
      const retrySeconds = Math.min(5 * Math.pow(2, attempts), 3600);
      const retryAt = Date.parse(operation.createdAt) + retrySeconds * 1000;
      if (Number.isFinite(retryAt) && Date.now() < retryAt) {
        skipped++;
        continue;
      }
      try {
        const { data, error } = await supabase.rpc("sync_apply_mutation", {
          p_entity: tableFor(operation.entity),
          p_op: operation.op,
          p_payload: toRemote(operation.entity, payload),
          p_base_version: operation.baseVersion,
          p_device_id: operation.deviceId || getDeviceId(),
        });
        if (error) throw error;
        const result = data as { ok?: boolean; conflict?: boolean; remote?: unknown; version?: number };
        if (result?.conflict) {
          failed++;
          await recordConflict(operation, result.remote);
          await db.syncOperations.update(operation.id, {
            attempts: attempts + 1,
            lastError: "Remote record is newer than this device's copy.",
          });
          const table = localTable(operation.entity);
          const local = await table.get(operation.entityId);
          if (local) await table.update(operation.entityId, { syncState: "conflict" } as never);
          continue;
        }
        await db.syncOperations.delete(operation.id);
        const table = localTable(operation.entity);
        const local = await table.get(operation.entityId);
        const appliedVersion = result?.version
          ?? (local as { version?: number } | undefined)?.version
          ?? operation.baseVersion + 1;
        if (local) {
          await table.update(operation.entityId, {
            syncState: "synced",
            remoteVersion: appliedVersion,
          } as never);
        }
        const newerOperations = await db.syncOperations
          .where("entityId")
          .equals(operation.entityId)
          .filter((item) => item.entity === operation.entity && item.createdAt > operation.createdAt)
          .toArray();
        for (const queued of newerOperations) {
          await db.syncOperations.update(queued.id, { baseVersion: appliedVersion } as never);
        }
        pushed++;
      } catch (error) {
        failed++;
        await db.syncOperations.update(operation.id, {
          attempts: attempts + 1,
          lastError: error instanceof Error ? error.message : "Upload failed",
        });
      }
    }

    const since = (await readSyncState()).lastSuccessfulSyncAt ?? "1970-01-01T00:00:00Z";
    const pullWindowEnd = new Date(Date.now() - 2000).toISOString();
    const pendingByEntity: Map<string, SyncOperation[]> = new Map();
    for (const operation of await db.syncOperations.toArray()) {
      const key = `${operation.entity}:${operation.entityId}`;
      const operations = pendingByEntity.get(key);
      if (operations) operations.push(operation);
      else pendingByEntity.set(key, [operation]);
    }
    const pullErrors: string[] = [];
    for (const entity of ["events", "categories", "followups", "responsibilities"] as SyncEntity[]) {
      try {
        const table = localTable(entity);
        let from = 0;
        while (true) {
          const { data, error } = await supabase
            .from(selectTableFor(entity))
            .select("*")
            .gt("updated_at", since)
            .lt("updated_at", pullWindowEnd)
            .order("updated_at", { ascending: true })
            .range(from, from + PULL_PAGE_SIZE - 1);
          if (error) throw error;
          const rows = (data ?? []) as Record<string, unknown>[];
          for (const row of rows) {
            const remote = fromRemote(entity, row) as LocalRecord;
            const pending = pendingByEntity.get(`${entity}:${remote.id}`) ?? [];
            if (pending.length > 0) {
              const local = await table.get(remote.id) as { remoteVersion?: number | null } | undefined;
              const remoteVersion = Number((row as { version?: number }).version ?? remote.version ?? 0);
              if (local && remoteVersion > Number(local.remoteVersion ?? 0)) {
                await recordConflict(pending[0]!, remote);
              }
              continue;
            }
            await table.put(remote as never);
          }
          if (rows.length < PULL_PAGE_SIZE) break;
          from += PULL_PAGE_SIZE;
        }
      } catch (error) {
        pullErrors.push(`${entity}: ${error instanceof Error ? error.message : "pull failed"}`);
      }
    }

    const messages: string[] = [];
    if (failed > 0) messages.push(`${pushed} uploaded, ${failed} failed. Check pending changes and conflicts.`);
    if (pullErrors.length > 0) messages.push(`Could not pull ${pullErrors.join("; ")}.`);
    if (privateSkipped > 0) messages.push(`${privateSkipped} private event change(s) are waiting for an organiser account.`);
    if (skipped > privateSkipped) messages.push(`${skipped - privateSkipped} change(s) waiting for their next retry.`);
    const pullFailed = pullErrors.length > 0;
    return writeSyncState({
      inProgress: false,
      status: failed > 0 || pullFailed ? "error" : skipped > 0 ? "idle" : "success",
      lastError: messages.length > 0 ? messages.join(" ") : null,
      ...(!pullFailed ? { lastSuccessfulSyncAt: pullWindowEnd } : {}),
    });
  } catch (error) {
    return writeSyncState({
      inProgress: false,
      status: "error",
      lastError: error instanceof Error ? error.message : "Synchronisation failed",
    });
  }
}

export async function resolveConflict(id: string, resolution: "keep_local" | "keep_remote"): Promise<void> {
  const conflict = await db.conflicts.get(id);
  if (!conflict) return;
  const table = localTable(conflict.entity);
  const pending = await db.syncOperations
    .where("entityId")
    .equals(conflict.entityId)
    .filter((operation) => operation.entity === conflict.entity)
    .toArray();
  const detectedAt = Date.parse(conflict.detectedAt);
  const stale = pending.filter((operation) => {
    const createdAt = Date.parse(operation.createdAt);
    return Number.isFinite(createdAt) && Number.isFinite(detectedAt) && createdAt <= detectedAt;
  });
  for (const operation of stale) await db.syncOperations.delete(operation.id);
  if (resolution === "keep_remote") {
    const remote = conflictRemote(conflict.entity, conflict.remote);
    await table.put(remote as never);
  } else {
    const snapshot = conflict.local as LocalRecord | undefined;
    const current = await table.get(conflict.entityId) as LocalRecord | undefined;
    const local = current ?? (snapshot?.id === conflict.entityId ? snapshot : undefined);
    if (local) {
      const baseVersion = Number((conflict.remote as { version?: number })?.version ?? 0);
      const remaining = pending.filter((operation) => !stale.some((item) => item.id === operation.id));
      if (remaining.length > 0) {
        const target = remaining.sort((a, b) => a.createdAt.localeCompare(b.createdAt))[0]!;
        await db.syncOperations.update(target.id, { payload: local, baseVersion } as never);
      } else {
        await enqueueForced(conflict.entity, local, baseVersion);
      }
    }
  }
  await db.conflicts.update(id, { resolvedAt: new Date().toISOString(), resolution });
}

async function enqueueForced(entity: SyncEntity, record: LocalRecord, baseVersion: number): Promise<void> {
  await db.syncOperations.add({
    id: newId(), entity, entityId: record.id, op: "upsert", payload: record,
    baseVersion, deviceId: getDeviceId(), createdAt: new Date().toISOString(), attempts: 0, lastError: null,
  });
}
