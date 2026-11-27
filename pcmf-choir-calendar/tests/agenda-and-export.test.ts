import { describe, expect, it } from "vitest";
import { buildAgendaGroups } from "@/lib/agenda";
import { addDaysToKey } from "@/lib/dates";
import { canonicalEndDate, canonicalOccurrences, csvCell } from "@/lib/export";
import type { EventOccurrence } from "@/types";

describe("buildAgendaGroups", () => {
  const anchors = ["2027-01-31", "2027-04-30", "2027-07-31", "2027-12-31", "2027-01-01"];

  it.each(anchors)("creates valid, contiguous, non-overlapping groups from %s", (anchor) => {
    const groups = buildAgendaGroups(anchor);
    expect(groups.length).toBeGreaterThan(0);
    expect(groups[0]!.from).toBe(anchor);
    expect(groups[groups.length - 1]!.to).toBe("9999-12-31");
    groups.forEach((group, index) => {
      expect(group.from <= group.to).toBe(true);
      expect(group.hint.length).toBeGreaterThan(0);
      if (index > 0) {
        expect(group.from).toBe(addDaysToKey(groups[index - 1]!.to, 1));
      }
    });
  });

  it("skips inverted week and month buckets at a month-end Sunday", () => {
    const keys = buildAgendaGroups("2027-01-31").map((group) => group.key);
    expect(keys).toContain("today");
    expect(keys).toContain("tomorrow");
    expect(keys).not.toContain("week");
    expect(keys).toContain("nextWeek");
    expect(keys).not.toContain("month");
    expect(keys).toContain("upcoming");
  });
});

describe("csvCell", () => {
  it("neutralises spreadsheet formula prefixes", () => {
    expect(csvCell("=HYPERLINK(\"x\")")).toBe("\"'=HYPERLINK(\"\"x\"\")\"");
    expect(csvCell("+SUM(A1:A2)")).toBe("\"'+SUM(A1:A2)\"");
    expect(csvCell("-1")).toBe("\"'-1\"");
    expect(csvCell("@现在")).toBe("\"'@现在\"");
  });

  it("preserves normal values and quotes", () => {
    expect(csvCell("Sunday service")).toBe("\"Sunday service\"");
    expect(csvCell("A \"quoted\" title")).toBe("\"A \"\"quoted\"\" title\"");
  });
});

describe("canonical occurrences", () => {
  it("collapses clipped multi-day slots and keeps the full span", () => {
    const event = {
      startDate: "2027-01-04",
      endDate: "2027-01-06",
      startTime: "09:00",
      endTime: "10:00",
      allDay: false,
    } as EventOccurrence["event"];
    const base: EventOccurrence = {
      event,
      date: "2027-01-04",
      occurrenceId: "event-1@2027-01-04",
      isRecurringInstance: false,
    };
    const clipped: EventOccurrence = {
      ...base,
      date: "2027-01-05",
      occurrenceId: "event-1@2027-01-04#2027-01-05",
    };

    expect(canonicalOccurrences([clipped, base])).toEqual([base]);
    expect(canonicalEndDate(base)).toBe("2027-01-06");
  });
});
