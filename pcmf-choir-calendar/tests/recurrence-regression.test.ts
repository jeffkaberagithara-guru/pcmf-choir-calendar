import { addDays, format } from "date-fns";
import { describe, expect, it } from "vitest";
import {
  EMPTY_RECURRENCE,
  eventHorizonEnd,
  expandOccurrences,
  fromDateKey,
  occurrenceSlotDate,
  remainingOccurrenceCount,
  toDateKey,
} from "@/lib/dates";
import type { ChoirEvent, Recurrence } from "@/types";

function event(overrides: Partial<ChoirEvent> = {}): ChoirEvent {
  return {
    id: "event-1",
    title: "Rehearsal",
    categoryId: "category-1",
    startDate: "2027-01-04",
    endDate: "2027-01-04",
    startTime: "09:00",
    endTime: "10:00",
    allDay: false,
    location: "",
    description: "",
    coordinator: "",
    status: "confirmed",
    recurrence: { ...EMPTY_RECURRENCE },
    seriesId: "series-1",
    isException: false,
    originalDate: null,
    excludedDates: [],
    assignedPeople: [],
    attachments: [],
    visibility: "published",
    internalNotes: "",
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    createdBy: "local",
    version: 1,
    remoteVersion: null,
    syncState: "pending",
    deletedAt: null,
    ...overrides,
  };
}

function recurrence(overrides: Partial<Recurrence>): Recurrence {
  return { ...EMPTY_RECURRENCE, ...overrides };
}

function legacyMatches(item: ChoirEvent, date: Date): boolean {
  const key = toDateKey(date);
  const start = fromDateKey(item.startDate);
  const rule = item.recurrence;
  if (key < item.startDate) return false;
  if (rule.endDate && key > rule.endDate) return false;
  const interval = Math.max(1, Math.trunc(rule.interval) || 1);
  switch (rule.frequency) {
    case "daily": {
      const first = fromDateKey(item.startDate);
      const days = Math.round((Date.UTC(date.getFullYear(), date.getMonth(), date.getDate())
        - Date.UTC(first.getFullYear(), first.getMonth(), first.getDate())) / 86_400_000);
      return days % interval === 0;
    }
    case "weekly":
    case "custom": {
      const a = addDays(start, -((start.getDay() + 6) % 7));
      const b = addDays(date, -((date.getDay() + 6) % 7));
      const distance = Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate())
        - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 86_400_000) / 7;
      if (!Number.isInteger(distance) || distance < 0 || distance % interval !== 0) return false;
      const weekdays = rule.weekdays.length > 0 ? rule.weekdays : [start.getDay()];
      return weekdays.includes(date.getDay());
    }
    case "monthly": {
      const index = (date.getFullYear() - start.getFullYear()) * 12 + date.getMonth() - start.getMonth();
      if (index < 0 || index % interval !== 0) return false;
      const lastDay = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
      return date.getDate() === Math.min(start.getDate(), lastDay);
    }
    case "yearly": {
      const years = date.getFullYear() - start.getFullYear();
      if (years < 0 || years % interval !== 0) return false;
      const lastDay = new Date(date.getFullYear(), start.getMonth() + 1, 0).getDate();
      return date.getMonth() === start.getMonth() && date.getDate() === Math.min(start.getDate(), lastDay);
    }
    default:
      return key === item.startDate;
  }
}

function legacySlots(item: ChoirEvent): string[] {
  const result: string[] = [];
  const maxScan = item.recurrence.count === null
    ? 120_000
    : Math.min(
      240_000,
      Math.max(2_000, item.recurrence.count * Math.max(1, item.recurrence.interval) * 2 + 800),
    );
  let cursor = fromDateKey(item.startDate);
  for (let scanned = 0; scanned < maxScan; scanned++) {
    const key = toDateKey(cursor);
    if (item.recurrence.endDate && key > item.recurrence.endDate) break;
    if (legacyMatches(item, cursor) && !item.excludedDates.includes(key)) {
      result.push(key);
      if (item.recurrence.count !== null && result.length >= item.recurrence.count) break;
    }
    cursor = addDays(cursor, 1);
  }
  return result;
}

describe("occurrenceSlotDate", () => {
  it("maps a clipped recurring occurrence back to its slot date", () => {
    expect(occurrenceSlotDate("event-1@2027-01-04#2027-01-06", "2027-01-10")).toBe("2027-01-04");
    expect(occurrenceSlotDate("event-1@2027-01-04", "2027-01-10")).toBe("2027-01-04");
  });

  it("falls back for non-recurring ids and invalid slot dates", () => {
    expect(occurrenceSlotDate("event-1#2027-01-06", "2027-01-10")).toBe("2027-01-10");
    expect(occurrenceSlotDate("event-1@2027-02-30", "2027-01-10")).toBe("2027-01-10");
    expect(occurrenceSlotDate(null, "2027-01-10")).toBe("2027-01-10");
    expect(occurrenceSlotDate(undefined, "2027-01-10")).toBe("2027-01-10");
  });
});

describe("count based recurrence", () => {
  it("does not add a new occurrence when an early slot is excluded", () => {
    const item = event({
      recurrence: recurrence({ frequency: "weekly", interval: 1, weekdays: [1], count: 3 }),
      excludedDates: ["2027-01-11"],
    });
    const dates = expandOccurrences([item], "2027-01-01", "2027-02-28").map((value) => value.date);
    expect(dates).toEqual(["2027-01-04", "2027-01-18"]);
    expect(remainingOccurrenceCount(item, "2027-01-01")).toBe(2);
    expect(remainingOccurrenceCount(item, "2027-01-18")).toBe(1);
    expect(eventHorizonEnd(item, "2027-01-01")).toBe("2027-01-18");
  });

  it("counts only the first N candidate slots when several are excluded", () => {
    const item = event({
      startDate: "2027-01-01",
      endDate: "2027-01-01",
      recurrence: recurrence({ frequency: "daily", interval: 1, count: 4 }),
      excludedDates: ["2027-01-02", "2027-01-03"],
    });
    expect(expandOccurrences([item], "2027-01-01", "2027-02-28").map((value) => value.date))
      .toEqual(["2027-01-01", "2027-01-04"]);
  });
});

describe("interval based slot generation", () => {
  const cases: Array<{ name: string; item: ChoirEvent }> = [
    {
      name: "daily interval 3",
      item: event({
        startDate: "2027-01-01",
        endDate: "2027-01-01",
        recurrence: recurrence({ frequency: "daily", interval: 3, endDate: "2027-03-31" }),
      }),
    },
    {
      name: "weekly with multiple weekdays",
      item: event({
        startDate: "2027-01-04",
        recurrence: recurrence({ frequency: "weekly", interval: 2, weekdays: [0, 2, 4], endDate: "2027-04-30" }),
      }),
    },
    {
      name: "custom weekdays",
      item: event({
        startDate: "2027-01-04",
        recurrence: recurrence({ frequency: "custom", interval: 1, weekdays: [1, 5], endDate: "2027-03-31" }),
      }),
    },
    {
      name: "monthly month-end clamp",
      item: event({
        startDate: "2027-01-31",
        recurrence: recurrence({ frequency: "monthly", interval: 2, endDate: "2028-06-30" }),
      }),
    },
    {
      name: "yearly leap day",
      item: event({
        startDate: "2024-02-29",
        recurrence: recurrence({ frequency: "yearly", interval: 1, endDate: "2032-12-31" }),
      }),
    },
  ];

  it.each(cases)("keeps the legacy slot sequence for $name", ({ item }) => {
    const actual = expandOccurrences([item], "2020-01-01", "2040-12-31").map((value) => value.date);
    expect(actual).toEqual(legacySlots(item));
    expect(actual.every((key) => format(fromDateKey(key), "yyyy-MM-dd") === key)).toBe(true);
  });

  it("keeps the legacy sequence for a counted series without exclusions", () => {
    const item = event({
      startDate: "2027-01-31",
      recurrence: recurrence({ frequency: "monthly", interval: 1, count: 6 }),
    });
    expect(expandOccurrences([item], "2027-01-01", "2028-12-31").map((value) => value.date))
      .toEqual(legacySlots(item));
  });
});
