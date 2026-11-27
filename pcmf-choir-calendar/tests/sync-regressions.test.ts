import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabase/client", () => ({
  isSupabaseConfigured: true,
  getSupabase: vi.fn(),
}));

vi.mock("@/lib/offline/db", () => {
  type Row = { id: string } & Record<string, unknown>;

  const chain = <T extends Row>(list: T[]) => ({
    first: async () => list[0],
    toArray: async () => list,
  });

  const createTable = () => {
    const rows = new Map<string, Row>();
    const matching = (field: string, value: unknown) =>
      [...rows.values()].filter((row) => row[field] === value);
    return {
      rows,
      get: async (id: string) => rows.get(id),
      put: async (row: Row) => { rows.set(row.id, row); return row.id; },
      add: async (row: Row) => { rows.set(row.id, row); return row.id; },
      update: async (id: string, patch: Partial<Row>) => {
        const row = rows.get(id);
        if (row) rows.set(id, { ...row, ...patch });
        return 1;
      },
      delete: async (id: string) => { rows.delete(id); },
      clear: async () => { rows.clear(); },
      count: async () => rows.size,
      toArray: async () => [...rows.values()],
      bulkPut: async (list: Row[]) => { for (const row of list) rows.set(row.id, row); },
      bulkAdd: async (list: Row[]) => { for (const row of list) rows.set(row.id, row); },
      orderBy: (field: string) => ({
        toArray: async () => [...rows.values()].sort((a, b) =>
          String(a[field] ?? "").localeCompare(String(b[field] ?? ""))),
      }),
      where: (field: string) => ({
        equals: (value: unknown) => ({
          ...chain(matching(field, value)),
          filter: (predicate: (row: Row) => boolean) => chain(matching(field, value).filter(predicate)),
        }),
      }),
    };
  };

  const createSettingsTable = () => {
    const rows = new Map<string, { key: string; value: unknown }>();
    return {
      rows,
      get: async (key: string) => rows.get(key),
      put: async (row: { key: string; value: unknown }) => { rows.set(row.key, row); return row.key; },
      bulkPut: async (list: { key: string; value: unknown }[]) => {
        for (const row of list) rows.set(row.key, row);
      },
      toArray: async () => [...rows.values()],
      clear: async () => { rows.clear(); },
    };
  };

  const stores = {
    events: createTable(),
    categories: createTable(),
    followups: createTable(),
    responsibilities: createTable(),
    announcements: createTable(),
    audit: createTable(),
    syncOperations: createTable(),
    conflicts: createTable(),
    settings: createSettingsTable(),
  };
  const db = {
    ...stores,
    __stores: stores,
    transaction: async (...args: unknown[]) => {
      const callback = args[args.length - 1];
      if (typeof callback === "function") await (callback as () => Promise<void>)();
    },
  };
  return { db };
});

import { getSupabase } from "@/lib/supabase/client";
import { db } from "@/lib/offline/db";
import { EMPTY_RECURRENCE } from "@/lib/dates";
import { resolveConflict, syncNow, syncPrivateRole } from "@/lib/sync/engine";
import type { ChoirEvent, SyncConflict, SyncOperation } from "@/types";

type RemoteRow = Record<string, unknown>;
type Store = { rows: Map<string, Record<string, unknown>> };

const stores = (db as unknown as {
  __stores: {
    events: Store;
    categories: Store;
    followups: Store;
    responsibilities: Store;
    announcements: Store;
    audit: Store;
    syncOperations: Store;
    conflicts: Store;
    settings: { rows: Map<string, { key: string; value: unknown }> };
  };
}).__stores;
const pullRows = new Map<string, RemoteRow[]>();
const rangeCalls: Array<{ table: string; from: number; to: number }> = [];
const ltValues: string[] = [];
const rpcCalls: Array<{ entity: string; op: string; payload: Record<string, unknown>; baseVersion: number }> = [];
let rpcResult: { ok?: boolean; conflict?: boolean; remote?: unknown; version?: number } = { ok: true, version: 1 };
let onRpc: (() => Promise<void>) | null = null;
let onRange: (() => Promise<void>) | null = null;

interface Query {
  select: (columns: string) => Query;
  gt: (field: string, value: string) => Query;
  lt: (field: string, value: string) => Query;
  order: (field: string, options: { ascending: boolean }) => Query;
  range: (from: number, to: number) => Promise<{ data: RemoteRow[]; error: null }>;
}

function setupSupabase(): void {
  vi.mocked(getSupabase).mockReturnValue({
    auth: { getUser: async () => ({ data: { user: { id: "user-1" } }, error: null }) },
    rpc: async (_name: string, args: {
      p_entity: string;
      p_op: string;
      p_payload: Record<string, unknown>;
      p_base_version: number;
    }) => {
      rpcCalls.push({
        entity: args.p_entity, op: args.p_op, payload: args.p_payload, baseVersion: args.p_base_version,
      });
      if (onRpc) await onRpc();
      return { data: rpcResult, error: null };
    },
    from: (table: string) => {
      const query: Query = {
        select: () => query,
        gt: () => query,
        lt: (_field, value) => { ltValues.push(value); return query; },
        order: () => query,
          range: async (from, to) => {
            rangeCalls.push({ table, from, to });
            if (onRange) await onRange();
            return { data: (pullRows.get(table) ?? []).slice(from, to + 1), error: null };
          },
      };
      return query;
    },
  } as never);
}

function localEvent(id: string, overrides: Partial<ChoirEvent> = {}): ChoirEvent {
  return {
    id, title: `Local ${id}`, categoryId: "category-1", startDate: "2027-01-04", endDate: "2027-01-04",
    startTime: "09:00", endTime: "10:00", allDay: false, location: "", description: "", coordinator: "",
    status: "confirmed", recurrence: { ...EMPTY_RECURRENCE }, seriesId: null, isException: false,
    originalDate: null, excludedDates: [], assignedPeople: [], attachments: [], visibility: "published",
    internalNotes: "", createdAt: "2026-01-01T00:00:00Z", updatedAt: "2026-01-01T00:00:00Z",
    createdBy: "local", version: 1, remoteVersion: null, syncState: "pending", deletedAt: null,
    ...overrides,
  };
}

function remoteEvent(id: string, version = 1): RemoteRow {
  return {
    id, title: `Remote ${id}`, category_id: "category-1", start_date: "2027-01-04",
    end_date: "2027-01-04", visibility: "published", internal_notes: "", version,
    updated_at: "2026-01-01T00:00:00Z", recurrence: {}, excluded_dates: [], assigned_people: [],
    attachments: [], created_at: "2026-01-01T00:00:00Z",
  };
}

function pendingOp(
  id: string,
  entityId: string,
  createdAt: string,
  overrides: Partial<SyncOperation> = {},
): SyncOperation {
  return {
    id, entity: "events", entityId, op: "upsert", payload: localEvent(entityId), baseVersion: 1,
    deviceId: "device-1", createdAt, attempts: 0, lastError: null, ...overrides,
  };
}

function conflict(
  id: string,
  entityId: string,
  detectedAt: string,
  remote: unknown,
  local: unknown,
): SyncConflict {
  return {
    id, entity: "events", entityId, local, remote, detectedAt, resolvedAt: null, resolution: null,
  };
}

function sharedSession(role = "super_admin"): void {
  window.localStorage.setItem("pcmf-session", JSON.stringify({ mode: "supabase", role }));
}

function syncState(): { lastSuccessfulSyncAt?: string } {
  return (stores.settings.rows.get("sync-state")?.value ?? {}) as { lastSuccessfulSyncAt?: string };
}

describe("sync pull", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    for (const store of Object.values(stores)) store.rows.clear();
    pullRows.clear();
    rangeCalls.length = 0;
    ltValues.length = 0;
    rpcCalls.length = 0;
    rpcResult = { ok: true, version: 1 };
    onRpc = null;
    onRange = null;
    window.localStorage.clear();
    setupSupabase();
  });

  it("paginates pulls and closes the window before the current time", async () => {
    sharedSession();
    pullRows.set("events_readable",
      Array.from({ length: 501 }, (_, index) => remoteEvent(`remote-${index}`)));

    const state = await syncNow();

    expect(state.status).toBe("success");
    expect(rangeCalls.filter((call) => call.table === "events_readable")).toEqual([
      { table: "events_readable", from: 0, to: 499 },
      { table: "events_readable", from: 500, to: 999 },
    ]);
    expect(stores.events.rows.size).toBe(501);
    expect(ltValues.length).toBeGreaterThan(0);
    expect(Date.parse(syncState().lastSuccessfulSyncAt!)).toBeLessThan(Date.now() - 1000);
  });

  it("advances the watermark when local operations are skipped", async () => {
    sharedSession();
    await db.syncOperations.add(
      pendingOp("skipped", "local-1", new Date(Date.now() + 60_000).toISOString()) as never,
    );
    const before = Date.now();

    const state = await syncNow();

    expect(state.status).toBe("idle");
    const watermark = Date.parse(syncState().lastSuccessfulSyncAt!);
    expect(watermark).toBeGreaterThanOrEqual(before - 5000);
    expect(watermark).toBeLessThanOrEqual(before - 1000);
  });

  it("does not record a conflict for a pending op when remote is not newer", async () => {
    sharedSession();
    await db.events.put(localEvent("event-1", { remoteVersion: 3 }) as never);
    await db.syncOperations.add(
      pendingOp("op-1", "event-1", new Date(Date.now() + 60_000).toISOString()) as never,
    );
    pullRows.set("events_readable", [remoteEvent("event-1", 3)]);

    await syncNow();

    expect(stores.conflicts.rows.size).toBe(0);
    expect(stores.syncOperations.rows.has("op-1")).toBe(true);
    expect(stores.events.rows.get("event-1")?.title).toBe("Local event-1");
  });

  it("records a conflict when remote is newer than the local version", async () => {
    sharedSession();
    await db.events.put(localEvent("event-1", { remoteVersion: 3 }) as never);
    await db.syncOperations.add(
      pendingOp("op-1", "event-1", new Date(Date.now() + 60_000).toISOString()) as never,
    );
    pullRows.set("events_readable", [remoteEvent("event-1", 4)]);

    await syncNow();

    expect(stores.conflicts.rows.size).toBe(1);
    expect(stores.syncOperations.rows.has("op-1")).toBe(true);
    expect(stores.events.rows.get("event-1")?.title).toBe("Local event-1");
  });

  it("refreshes a replacement operation's base version after a successful push", async () => {
    sharedSession();
    await db.syncOperations.add(pendingOp("op-1", "event-1", "2026-05-01T00:00:00Z") as never);
    onRpc = async () => {
      await db.syncOperations.add(
        pendingOp("op-2", "event-1", "2026-05-01T00:00:01Z") as never,
      );
    };
    rpcResult = { ok: true, version: 9 };

    await syncNow();

    expect(rpcCalls).toHaveLength(1);
    expect(stores.syncOperations.rows.has("op-1")).toBe(false);
    expect((stores.syncOperations.rows.get("op-2") as unknown as SyncOperation).baseVersion).toBe(9);
  });

  it("redacts internal notes without private permission and skips private events", async () => {
    sharedSession("choir_member");
    expect(syncPrivateRole("event_coordinator")).toBe(true);
    expect(syncPrivateRole("choir_member")).toBe(false);
    await db.syncOperations.add(pendingOp("published", "event-1", "2026-05-01T00:00:00Z", {
      payload: localEvent("event-1", { internalNotes: "secret" }),
    }) as never);
    await db.syncOperations.add(pendingOp("private", "event-2", "2026-05-01T00:00:00Z", {
      payload: localEvent("event-2", { visibility: "private", internalNotes: "secret" }),
    }) as never);

    await syncNow();

    expect(rpcCalls).toHaveLength(1);
    expect(rpcCalls[0]?.payload.internal_notes).toBe("");
  });

  it("runs one additional sync when a manual sync arrives during an active run", async () => {
    sharedSession();

    const first = syncNow();
    const second = syncNow();
    await Promise.all([first, second]);

    expect(rangeCalls.filter((call) => call.table === "events_readable")).toHaveLength(2);
  });

  it("keeps rerunning when a sync is requested during a later pass", async () => {
    sharedSession();
    let requests = 0;
    onRange = async () => {
      const eventPasses = rangeCalls.filter((call) => call.table === "events_readable").length;
      if (eventPasses <= 2 && requests < eventPasses) {
        requests += 1;
        void syncNow();
      }
    };

    await syncNow();

    expect(requests).toBe(2);
    expect(rangeCalls.filter((call) => call.table === "events_readable")).toHaveLength(3);
  });
});

describe("conflict resolution", () => {
  beforeEach(() => {
    for (const store of Object.values(stores)) store.rows.clear();
    window.localStorage.clear();
  });

  it("keeps the current local row and removes only operations known at detection", async () => {
    const detectedAt = "2026-06-01T12:00:00.000Z";
    await db.events.put(localEvent("event-1", { title: "Current", remoteVersion: 3 }) as never);
    await db.conflicts.put(conflict(
      "conflict-1", "event-1", detectedAt, remoteEvent("event-1", 7),
      localEvent("event-1", { title: "Snapshot" }),
    ) as never);
    await db.syncOperations.add(
      pendingOp("stale", "event-1", "2026-06-01T11:59:59.000Z") as never,
    );
    await db.syncOperations.add(
      pendingOp("fresh", "event-1", "2026-06-01T12:00:01.000Z") as never,
    );

    await resolveConflict("conflict-1", "keep_local");

    expect(stores.syncOperations.rows.has("stale")).toBe(false);
    expect(stores.syncOperations.rows.has("fresh")).toBe(true);
    const replacement = stores.syncOperations.rows.get("fresh") as unknown as SyncOperation;
    expect(replacement.baseVersion).toBe(7);
    expect((replacement.payload as unknown as ChoirEvent).title).toBe("Current");
    expect(stores.events.rows.get("event-1")?.title).toBe("Current");
    expect(stores.conflicts.rows.get("conflict-1")?.resolvedAt).toBeTruthy();
  });

  it("stores the remote row and leaves newer operations alone for keep_remote", async () => {
    const detectedAt = "2026-06-01T12:00:00.000Z";
    await db.events.put(localEvent("event-1", { title: "Current" }) as never);
    await db.conflicts.put(conflict(
      "conflict-1", "event-1", detectedAt, remoteEvent("event-1", 7), localEvent("event-1"),
    ) as never);
    await db.syncOperations.add(
      pendingOp("stale", "event-1", "2026-06-01T11:59:59.000Z") as never,
    );
    await db.syncOperations.add(
      pendingOp("fresh", "event-1", "2026-06-01T12:00:01.000Z") as never,
    );

    await resolveConflict("conflict-1", "keep_remote");

    expect(stores.events.rows.get("event-1")?.title).toBe("Remote event-1");
    expect(stores.syncOperations.rows.has("stale")).toBe(false);
    expect(stores.syncOperations.rows.has("fresh")).toBe(true);
    expect(stores.conflicts.rows.get("conflict-1")?.resolvedAt).toBeTruthy();
  });
});
