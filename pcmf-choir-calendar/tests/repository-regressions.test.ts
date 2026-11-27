import { beforeEach, describe, expect, it, vi } from "vitest";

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

import { EMPTY_RECURRENCE } from "@/lib/dates";
import { db } from "@/lib/offline/db";
import {
  createEvent,
  deleteEvent,
  eventToDraft,
  importLocalData,
  setEventStatus,
  updateEvent,
} from "@/lib/offline/repository";
import type { ChoirEvent, Recurrence, SyncOperation } from "@/types";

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

function event(overrides: Partial<ChoirEvent> = {}): ChoirEvent {
  return {
    id: "event-1", title: "Rehearsal", categoryId: "category-1", startDate: "2027-01-04",
    endDate: "2027-01-04", startTime: "09:00", endTime: "10:00", allDay: false, location: "",
    description: "", coordinator: "", status: "confirmed", recurrence: { ...EMPTY_RECURRENCE },
    seriesId: "series-1", isException: false, originalDate: null, excludedDates: [],
    assignedPeople: [], attachments: [], visibility: "published", internalNotes: "",
    createdAt: "2026-01-01T00:00:00Z", updatedAt: "2026-01-01T00:00:00Z", createdBy: "local",
    version: 1, remoteVersion: 1, syncState: "synced", deletedAt: null, ...overrides,
  };
}

function recurrence(overrides: Partial<Recurrence>): Recurrence {
  return { ...EMPTY_RECURRENCE, ...overrides };
}

describe("repository regressions", () => {
  beforeEach(() => {
    for (const store of Object.values(stores)) store.rows.clear();
    window.localStorage.clear();
  });

  it("tombstones every event in a series, including exceptions", async () => {
    const master = event({
      id: "master", recurrence: recurrence({ frequency: "weekly", interval: 1, weekdays: [1] }),
    });
    const exception = event({
      id: "exception", isException: true, originalDate: "2027-01-11", startDate: "2027-01-11",
      endDate: "2027-01-11", recurrence: recurrence({ frequency: "none" }),
    });
    await db.events.bulkPut([master, exception] as never);

    await deleteEvent("master", "all");

    expect([...stores.events.rows.values()].every((row) => Boolean(row.deletedAt))).toBe(true);
    const operations = [...stores.syncOperations.rows.values()] as unknown as SyncOperation[];
    expect(operations).toHaveLength(2);
    expect(operations.every((operation) => operation.op === "delete")).toBe(true);
  });

  it("tombstones sibling events when a non-recurring event belongs to a series", async () => {
    await db.events.bulkPut([
      event({ id: "one" }),
      event({ id: "two" }),
    ] as never);

    await deleteEvent("one", "all");

    expect(stores.events.rows.size).toBe(2);
    expect([...stores.events.rows.values()].every((row) => Boolean(row.deletedAt))).toBe(true);
  });

  it("honours the edited repeat-until date for future changes", async () => {
    const item = event({
      id: "counted", recurrence: recurrence({ frequency: "weekly", interval: 1, weekdays: [1], count: 5 }),
    });
    await db.events.put(item as never);
    const draft = eventToDraft(item);

    await updateEvent(item.id, {
      ...draft,
      recurrence: recurrence({ frequency: "weekly", interval: 1, weekdays: [1], endDate: "2027-06-30" }),
    }, "future", "2027-01-18");

    const continuation = [...stores.events.rows.values()]
      .find((row) => row.id !== item.id) as unknown as ChoirEvent;
    expect(continuation.recurrence.endDate).toBe("2027-06-30");
    expect(continuation.recurrence.count).toBeNull();
  });

  it("honours the edited occurrence count for future changes", async () => {
    const item = event({
      id: "counted", recurrence: recurrence({ frequency: "weekly", interval: 1, weekdays: [1], count: 5 }),
    });
    await db.events.put(item as never);
    const draft = eventToDraft(item);

    await updateEvent(item.id, {
      ...draft,
      recurrence: recurrence({ frequency: "weekly", interval: 1, weekdays: [1], count: 2 }),
    }, "future", "2027-01-18");

    const continuation = [...stores.events.rows.values()]
      .find((row) => row.id !== item.id) as unknown as ChoirEvent;
    expect(continuation.recurrence.count).toBe(2);
    expect(continuation.recurrence.endDate).toBeNull();
  });

  it("records a single audit entry when the status changes", async () => {
    await db.events.put(event() as never);

    await setEventStatus("event-1", "cancelled");

    expect([...stores.audit.rows.values()].map((row) => row.action)).toEqual(["save"]);
  });

  it("gives replacement operations a strictly later timestamp", async () => {
    const created = await createEvent(eventToDraft(event({ remoteVersion: null })));
    const first = [...stores.syncOperations.rows.values()][0] as unknown as SyncOperation;

    await updateEvent(created.id, eventToDraft(created));
    const second = [...stores.syncOperations.rows.values()][0] as unknown as SyncOperation;

    expect(Date.parse(second.createdAt)).toBeGreaterThan(Date.parse(first.createdAt));
  });

  it("restores tombstones as delete operations during import", async () => {
    const backup = {
      app: "pcmf-choir-calendar",
      version: 1,
      exportedAt: "2026-01-01T00:00:00Z",
      data: {
        events: [event({ id: "live", deletedAt: null }), event({ id: "gone", deletedAt: "2026-01-01T00:00:00Z" })],
        categories: [],
        followups: [],
        responsibilities: [],
        announcements: [],
        audit: [],
        settings: [],
        preferences: { settings: null, session: null },
      },
    };

    await importLocalData(JSON.stringify(backup));

    const operations = [...stores.syncOperations.rows.values()] as unknown as SyncOperation[];
    expect(operations.find((operation) => operation.entityId === "gone")?.op).toBe("delete");
    expect(operations.find((operation) => operation.entityId === "live")?.op).toBe("upsert");
  });

  it("drops attachments with unsafe links during import", async () => {
    const backup = {
      app: "pcmf-choir-calendar",
      version: 1,
      exportedAt: "2026-01-01T00:00:00Z",
      data: {
        events: [event({
          id: "with-attachments",
          attachments: [
            { id: "safe", name: "notes.txt", mimeType: "text/plain", size: 4, dataUrl: " data:text/plain,test " },
            { id: "unsafe", name: "bad.html", mimeType: "text/html", size: 10, dataUrl: "data:text/html,<script>alert(1)</script>" },
          ],
        })],
        categories: [],
        followups: [],
        responsibilities: [],
        announcements: [],
        audit: [],
        settings: [],
        preferences: { settings: null, session: null },
      },
    };

    await importLocalData(JSON.stringify(backup));

    const restored = stores.events.rows.get("with-attachments") as unknown as ChoirEvent;
    expect(restored.attachments.map((attachment) => attachment.id)).toEqual(["safe"]);
  });
});
