import Dexie, { type Table } from "dexie";
import type {
  Announcement,
  AuditEntry,
  ChoirEvent,
  EventCategory,
  FollowUpTask,
  Responsibility,
  SyncConflict,
  SyncOperation,
} from "@/types";

export interface SettingRecord {
  key: string;
  value: unknown;
}

export class ChoirDatabase extends Dexie {
  events!: Table<ChoirEvent, string>;
  categories!: Table<EventCategory, string>;
  followups!: Table<FollowUpTask, string>;
  responsibilities!: Table<Responsibility, string>;
  announcements!: Table<Announcement, string>;
  audit!: Table<AuditEntry, string>;
  syncOperations!: Table<SyncOperation, string>;
  conflicts!: Table<SyncConflict, string>;
  settings!: Table<SettingRecord, string>;

  constructor() {
    super("pcmf-choir-calendar");
    this.version(1).stores({
      events: "id, startDate, categoryId, status, syncState, seriesId, deletedAt, updatedAt",
      categories: "id, order, archived, syncState",
      followups: "id, status, dueDate, eventId, syncState, deletedAt",
      responsibilities: "id, person, status, eventId, syncState, deletedAt",
      announcements: "id, publishedAt, syncState",
      audit: "id, at",
      syncOperations: "id, entity, entityId, createdAt",
      conflicts: "id, entityId, detectedAt, resolvedAt",
      settings: "key",
    });
  }
}

export const db = new ChoirDatabase();

export function isOfflineStorageAvailable(): boolean {
  return typeof indexedDB !== "undefined";
}
