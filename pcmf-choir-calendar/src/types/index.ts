export type Role = "super_admin" | "calendar_admin" | "event_coordinator" | "choir_member";

export type EventStatus =
  | "draft"
  | "proposed"
  | "confirmed"
  | "postponed"
  | "cancelled"
  | "completed";

export type TaskStatus = "pending" | "in_progress" | "completed" | "cancelled";
export type Priority = "low" | "medium" | "high";
export type SyncState = "synced" | "pending" | "conflict" | "local";
export type RecurrenceFrequency = "none" | "daily" | "weekly" | "monthly" | "yearly" | "custom";

export interface Recurrence {
  frequency: RecurrenceFrequency;
  interval: number;
  weekdays: number[];
  endDate: string | null;
  count: number | null;
}

export interface Attachment {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  dataUrl?: string;
  url?: string;
}

export interface ChoirEvent {
  id: string;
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
  status: EventStatus;
  recurrence: Recurrence;
  seriesId: string | null;
  isException: boolean;
  originalDate: string | null;
  excludedDates: string[];
  assignedPeople: string[];
  attachments: Attachment[];
  visibility: "published" | "private";
  internalNotes: string;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
  version: number;
  remoteVersion: number | null;
  syncState: SyncState;
  deletedAt: string | null;
}

export interface EventCategory {
  id: string;
  name: string;
  group: string;
  colorKey: string;
  order: number;
  archived: boolean;
  version: number;
  remoteVersion: number | null;
  syncState: SyncState;
}

export interface FollowUpTask {
  id: string;
  title: string;
  eventId: string | null;
  assignee: string;
  dueDate: string | null;
  priority: Priority;
  status: TaskStatus;
  notes: string;
  createdAt: string;
  updatedAt: string;
  version: number;
  remoteVersion: number | null;
  syncState: SyncState;
  deletedAt: string | null;
}

export interface Responsibility {
  id: string;
  title: string;
  person: string;
  eventId: string | null;
  description: string;
  dueDate: string | null;
  priority: Priority;
  status: TaskStatus;
  notes: string;
  createdAt: string;
  updatedAt: string;
  version: number;
  remoteVersion: number | null;
  syncState: SyncState;
  deletedAt: string | null;
}

export interface Announcement {
  id: string;
  title: string;
  body: string;
  publishedAt: string;
  syncState: SyncState;
}

export interface AuditEntry {
  id: string;
  action: string;
  entity: string;
  entityId: string;
  actor: string;
  at: string;
}

export type SyncEntity = "events" | "categories" | "followups" | "responsibilities";

export interface SyncOperation {
  id: string;
  entity: SyncEntity;
  entityId: string;
  op: "upsert" | "delete";
  payload: unknown;
  baseVersion: number;
  deviceId: string;
  createdAt: string;
  attempts: number;
  lastError: string | null;
}

export interface SyncConflict {
  id: string;
  entity: SyncEntity;
  entityId: string;
  local: unknown;
  remote: unknown;
  detectedAt: string;
  resolvedAt: string | null;
  resolution: "keep_local" | "keep_remote" | null;
}

export interface LocalSession {
  role: Role;
  displayName: string;
  email: string;
  userId?: string;
  mode: "local" | "supabase";
  permissionSnapshotAt: string;
}

export interface AppSettings {
  themeMode: "light" | "dark" | "system";
  initialYear: number;
  dateFormat: "dd MMM yyyy" | "MMM d, yyyy" | "yyyy-MM-dd";
  timeFormat: "24h" | "12h";
  weekStart: 0 | 1;
  timezone: "Africa/Nairobi" | "UTC" | "Europe/London";
}

export interface EventOccurrence {
  event: ChoirEvent;
  date: string;
  occurrenceId: string;
  isRecurringInstance: boolean;
}

export interface PermissionSet {
  canManageEvents: boolean;
  canManageCategories: boolean;
  canManageFollowUps: boolean;
  canManageResponsibilities: boolean;
  canManageSettings: boolean;
  canViewAudit: boolean;
  canViewPrivate: boolean;
  canManageAccounts: boolean;
}
