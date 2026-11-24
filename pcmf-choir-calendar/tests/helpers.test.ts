import { describe, expect, it } from "vitest";
import { safeAttachmentHref } from "@/lib/attachments";
import { expandOccurrences } from "@/lib/dates";
import { icsStatus } from "@/lib/export";
import { scopedDeleteChange } from "@/lib/offline/recurrence-mutations";
import { visibleEvents } from "@/lib/visibility";
import type { ChoirEvent } from "@/types";

describe("visibility", () => {
  const events = [
    { id: "a", visibility: "published" as const },
    { id: "b", visibility: "private" as const },
  ];

  it("hides private events from ordinary members", () => {
    expect(visibleEvents(events, false).map((event) => event.id)).toEqual(["a"]);
  });

  it("keeps private events for organisers", () => {
    expect(visibleEvents(events, true).map((event) => event.id)).toEqual(["a", "b"]);
  });
});

describe("attachment links", () => {
  it("allows safe schemes", () => {
    expect(safeAttachmentHref("https://example.com/file.pdf")).toBe("https://example.com/file.pdf");
    expect(safeAttachmentHref("data:application/pdf;base64,AAAA")).toContain("base64");
  });

  it("rejects dangerous or empty links", () => {
    expect(safeAttachmentHref("javascript:alert(1)")).toBeNull();
    expect(safeAttachmentHref(undefined)).toBeNull();
  });
});

describe("calendar export status", () => {
  it("maps choir statuses to valid iCalendar values", () => {
    expect(icsStatus("confirmed")).toBe("CONFIRMED");
    expect(icsStatus("cancelled")).toBe("CANCELLED");
    expect(icsStatus("draft")).toBe("TENTATIVE");
    expect(icsStatus("postponed")).toBe("TENTATIVE");
  });
});

describe("scoped recurrence delete", () => {
  const event = {
    id: "e1",
    title: "Choir practice",
    excludedDates: ["2027-02-01"],
    recurrence: { frequency: "weekly", interval: 1, weekdays: [1], endDate: null, count: null },
  } as ChoirEvent;

  it("excludes only the selected occurrence", () => {
    const changed = scopedDeleteChange(event, "this", "2027-02-08");
    expect(changed?.excludedDates).toEqual(["2027-02-01", "2027-02-08"]);
    expect(changed?.recurrence.endDate).toBeNull();
  });

  it("ends the series before the selected occurrence", () => {
    const changed = scopedDeleteChange(event, "future", "2027-02-08");
    expect(changed?.recurrence.endDate).toBe("2027-02-07");
    expect(changed?.recurrence.count).toBeNull();
    expect(changed?.excludedDates).toEqual(["2027-02-01"]);
  });

  it("returns no scoped change for whole-series deletes", () => {
    expect(scopedDeleteChange(event, "all", "2027-02-08")).toBeNull();
  });

  it("keeps later occurrences when the first one is excluded", () => {
    const first = "2027-01-04";
    const changed = scopedDeleteChange(
      { ...event, startDate: first, endDate: first },
      "this",
      first,
    );
    const dates = expandOccurrences([changed!], "2027-01-01", "2027-02-01").map((item) => item.date);
    expect(dates).not.toContain(first);
    expect(dates.slice(0, 2)).toEqual(["2027-01-11", "2027-01-18"]);
  });
});
