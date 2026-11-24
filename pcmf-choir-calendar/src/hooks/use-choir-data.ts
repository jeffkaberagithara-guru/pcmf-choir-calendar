"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/offline/db";

export function useCategories() {
  return useLiveQuery(async () => {
    const all = await db.categories.toArray();
    return all.filter((item) => !item.archived).sort((a, b) => a.order - b.order);
  }, [], [] as import("@/types").EventCategory[]);
}

export function useAllCategories() {
  return useLiveQuery(async () => {
    const all = await db.categories.toArray();
    return all.sort((a, b) => a.order - b.order);
  }, [], [] as import("@/types").EventCategory[]);
}

export function useEvents() {
  return useLiveQuery(async () => {
    const all = await db.events.toArray();
    return all.filter((event) => !event.deletedAt);
  }, [], [] as import("@/types").ChoirEvent[]);
}

export function useFollowUps() {
  return useLiveQuery(async () => {
    const all = await db.followups.toArray();
    return all.filter((item) => !item.deletedAt);
  }, [], [] as import("@/types").FollowUpTask[]);
}

export function useResponsibilities() {
  return useLiveQuery(async () => {
    const all = await db.responsibilities.toArray();
    return all.filter((item) => !item.deletedAt);
  }, [], [] as import("@/types").Responsibility[]);
}

export function useConflicts() {
  return useLiveQuery(() => db.conflicts.toArray(), [], [] as import("@/types").SyncConflict[]);
}

export function usePendingCount() {
  return useLiveQuery(() => db.syncOperations.count(), [], 0);
}
