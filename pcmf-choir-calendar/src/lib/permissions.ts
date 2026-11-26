import type { EventStatus, PermissionSet, Priority, Role, TaskStatus } from "@/types";

export const EVENT_STATUSES: EventStatus[] = [
  "draft", "proposed", "confirmed", "postponed", "cancelled", "completed",
];

export const TASK_STATUSES: TaskStatus[] = ["pending", "in_progress", "completed", "cancelled"];
export const PRIORITIES: Priority[] = ["low", "medium", "high"];

export const STATUS_LABELS: Record<EventStatus, string> = {
  draft: "Draft",
  proposed: "Proposed",
  confirmed: "Confirmed",
  postponed: "Postponed",
  cancelled: "Cancelled",
  completed: "Completed",
};

export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  pending: "Pending",
  in_progress: "In Progress",
  completed: "Completed",
  cancelled: "Cancelled",
};

export const STATUS_CLASSES: Record<EventStatus, string> = {
  draft: "bg-surface-subtle text-muted",
  proposed: "bg-caution-soft text-caution-text",
  confirmed: "bg-accent-soft text-accent-text",
  postponed: "bg-caution-soft text-caution-text",
  cancelled: "bg-critical-soft text-critical",
  completed: "bg-positive-soft text-positive",
};

export const TASK_STATUS_CLASSES: Record<TaskStatus, string> = {
  pending: "bg-surface-subtle text-muted",
  in_progress: "bg-caution-soft text-caution-text",
  completed: "bg-positive-soft text-positive",
  cancelled: "bg-critical-soft text-critical",
};

export const PRIORITY_CLASSES: Record<Priority, string> = {
  low: "bg-surface-subtle text-muted",
  medium: "bg-accent-soft text-accent-text",
  high: "bg-critical-soft text-critical",
};

export const ROLE_LABELS: Record<Role, string> = {
  super_admin: "Super Admin",
  calendar_admin: "Calendar Admin",
  event_coordinator: "Event Coordinator",
  choir_member: "Choir Member",
};

export function permissionsFor(role: Role): PermissionSet {
  const admin = role === "super_admin";
  const calendarAdmin = admin || role === "calendar_admin";
  const coordinator = calendarAdmin || role === "event_coordinator";
  return {
    canManageEvents: calendarAdmin,
    canManageCategories: admin || calendarAdmin,
    canManageFollowUps: coordinator,
    canManageResponsibilities: calendarAdmin,
    canManageSettings: admin,
    canViewAudit: admin,
    canViewPrivate: coordinator || calendarAdmin,
    canManageAccounts: admin,
  };
}
