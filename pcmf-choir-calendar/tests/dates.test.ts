import { describe, expect, it } from "vitest";
import {
  EMPTY_RECURRENCE, addDaysToKey, allEventsRange, expandOccurrences, formatTime, fromDateKey,
  isValidDateKey, monthGrid, occurrenceConflicts, quarterMonths, startOfWeek,
  toDateKey, yearDates,
} from "@/lib/dates";
import type { ChoirEvent } from "@/types";

function event(overrides: Partial<ChoirEvent> = {}): ChoirEvent {
  return {
    id: "event-1",
    title: "Rehearsal",
    categoryId: "cat-rehearsal",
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

describe("date keys", () => {
  it("round-trips date keys without timezone shifts", () => {
    expect(toDateKey(fromDateKey("2027-12-31"))).toBe("2027-12-31");
    expect(addDaysToKey("2027-12-31", 1)).toBe("2028-01-01");
    expect(addDaysToKey("2027-01-01", -1)).toBe("2026-12-31");
  });

  it("rejects invalid calendar dates", () => {
    expect(isValidDateKey("2027-02-30")).toBe(false);
    expect(isValidDateKey("2027-02-28")).toBe(true);
    expect(isValidDateKey("27-02-28")).toBe(false);
  });

  it("uses Monday as the start of the week", () => {
    expect(toDateKey(startOfWeek(fromDateKey("2027-01-06")))).toBe("2027-01-04");
    expect(toDateKey(startOfWeek(fromDateKey("2027-01-03")))).toBe("2026-12-28");
  });

  it("always builds a six-week month grid", () => {
    const grid = monthGrid(2027, 1);
    expect(grid).toHaveLength(42);
    expect(grid[0]!.key).toBe("2027-02-01");
    expect(grid.filter((cell) => cell.inMonth)).toHaveLength(28);
  });

  it("maps quarters to their months", () => {
    expect(quarterMonths(1)).toEqual([0, 1, 2]);
    expect(quarterMonths(4)).toEqual([9, 10, 11]);
    expect(yearDates(2027)).toHaveLength(365);
  });

  it("includes past events in the all-years register range", () => {
    const past = event({ startDate: "2025-03-10", endDate: "2025-03-10" });
    expect(allEventsRange([past], "2027-01-01")[0]).toBe("2025-03-10");
  });

  it("formats times in both clocks", () => {
    expect(formatTime("09:05")).toBe("09:05");
    expect(formatTime("13:05", "12h")).toBe("1:05 pm");
    expect(formatTime("00:00", "12h")).toBe("12:00 am");
  });
});

describe("expandOccurrences", () => {
  it("includes multi-day events on each day of the range", () => {
    const multiDay = event({ startDate: "2027-01-04", endDate: "2027-01-06" });
    const result = expandOccurrences([multiDay], "2027-01-05", "2027-01-05");
    expect(result).toHaveLength(1);
    expect(result[0]!.date).toBe("2027-01-04");
  });

  it("skips tombstones and private overrides are left to the caller", () => {
    const result = expandOccurrences([event({ deletedAt: "2027-01-01T00:00:00Z" })], "2027-01-01", "2027-12-31");
    expect(result).toHaveLength(0);
  });

  it("expands weekly events with a count limit", () => {
    const weekly = event({
      recurrence: { frequency: "weekly", interval: 1, weekdays: [1], endDate: null, count: 3 },
    });
    const result = expandOccurrences([weekly], "2027-01-01", "2027-01-31");
    expect(result.map((item) => item.date)).toEqual([
      "2027-01-04", "2027-01-11", "2027-01-18",
    ]);
  });

  it("honours excluded dates and recurrence end dates", () => {
    const weekly = event({
      recurrence: { frequency: "weekly", interval: 1, weekdays: [1], endDate: "2027-01-18", count: null },
      excludedDates: ["2027-01-11"],
    });
    const result = expandOccurrences([weekly], "2027-01-01", "2027-01-31");
    expect(result.map((item) => item.date)).toEqual(["2027-01-04", "2027-01-18"]);
  });

  it("expands monthly events and ignores occurrences before the start date", () => {
    const monthly = event({
      startDate: "2027-01-15",
      recurrence: { frequency: "monthly", interval: 1, weekdays: [], endDate: null, count: null },
    });
    const result = expandOccurrences([monthly], "2026-12-01", "2027-04-30");
    expect(result.map((item) => item.date)).toEqual([
      "2027-01-15", "2027-02-15", "2027-03-15", "2027-04-15",
    ]);
  });

  it("separates recurring instances with stable occurrence IDs", () => {
    const weekly = event({
      recurrence: { frequency: "weekly", interval: 1, weekdays: [1], endDate: null, count: 2 },
    });
    const result = expandOccurrences([weekly], "2027-01-01", "2027-01-31");
    expect(result[0]!.occurrenceId).toBe("event-1@2027-01-04");
    expect(result[0]!.isRecurringInstance).toBe(true);
  });
});

describe("occurrenceConflicts", () => {
  it("detects overlapping timed occurrences on the same date", () => {
    const first = event({ startDate: "2027-01-04" });
    const second = event({
      id: "event-2", startDate: "2027-01-04", startTime: "09:30", endTime: "10:30",
    });
    expect(occurrenceConflicts(
      { event: first, date: first.startDate, occurrenceId: first.id, isRecurringInstance: false },
      { event: second, date: second.startDate, occurrenceId: second.id, isRecurringInstance: false },
    )).toBe(true);
  });

  it("ignores all-day events and adjacent or different-day timings", () => {
    const first = event({ startDate: "2027-01-04" });
    const adjacent = event({ id: "event-2", startDate: "2027-01-04", startTime: "10:00", endTime: "11:00" });
    const allDay = event({ id: "event-3", startDate: "2027-01-04", allDay: true });
    const nextDay = event({ id: "event-4", startDate: "2027-01-05" });
    const occurrence = (item: ChoirEvent, date = item.startDate) => ({
      event: item, date, occurrenceId: item.id, isRecurringInstance: false,
    });
    expect(occurrenceConflicts(occurrence(first), occurrence(adjacent))).toBe(false);
    expect(occurrenceConflicts(occurrence(first), occurrence(allDay))).toBe(false);
    expect(occurrenceConflicts(occurrence(first), occurrence(nextDay))).toBe(false);
  });
});
