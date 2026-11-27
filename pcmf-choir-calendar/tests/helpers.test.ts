import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { sanitizeSettings } from "@/components/providers/app-provider";
import { dialogFocusTarget } from "@/components/ui/dialog";
import { Field, isLabelableControl, TextInput } from "@/components/ui/field";
import { safeAttachmentHref } from "@/lib/attachments";
import { expandOccurrences } from "@/lib/dates";
import { canonicalEndDate, canonicalOccurrences, icsStatus } from "@/lib/export";
import { scopedDeleteChange } from "@/lib/offline/recurrence-mutations";
import { shouldUseSharedSync } from "@/lib/sync/engine";
import { visibleEvents } from "@/lib/visibility";
import type { ChoirEvent, EventOccurrence } from "@/types";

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
    expect(safeAttachmentHref("data:text/html,<script>alert(1)</script>")).toBeNull();
    expect(safeAttachmentHref("data:image/svg+xml;base64,AAAA")).toBeNull();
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

describe("settings sanitisation", () => {
  it("keeps the fixed Monday and Nairobi defaults", () => {
    const settings = sanitizeSettings({ weekStart: 0, timezone: "UTC", initialYear: 2027 });
    expect(settings.weekStart).toBe(1);
    expect(settings.timezone).toBe("Africa/Nairobi");
  });
});

describe("calendar export occurrences", () => {
  const occurrence = (occurrenceId: string, date: string): EventOccurrence => ({
    event: {} as ChoirEvent,
    date,
    occurrenceId,
    isRecurringInstance: false,
  });

  it("collapses clipped multi-day rows into the canonical occurrence", () => {
    const canonical = occurrence("event-1", "2027-01-04");
    const clipped = occurrence("event-1#2027-01-05", "2027-01-05");
    expect(canonicalOccurrences([clipped, canonical]).map((item) => item.occurrenceId)).toEqual(["event-1"]);
  });

  it("keeps a multi-day event whose start is before the export range", () => {
    const first = occurrence("event-2#2027-01-05", "2027-01-05");
    const second = occurrence("event-2#2027-01-06", "2027-01-06");
    const canonical = canonicalOccurrences([first, second]);
    expect(canonical.map((item) => item.occurrenceId)).toEqual(["event-2"]);
    expect(canonical[0]?.date).toBe("2027-01-05");
  });

  it("clamps the end date of a clipped multi-day occurrence", () => {
    const event = {
      startDate: "2027-01-03",
      endDate: "2027-01-06",
    } as ChoirEvent;
    const canonical = canonicalOccurrences([{
      ...occurrence("event-2#2027-01-05", "2027-01-05"),
      event,
    }])[0];
    expect(canonicalEndDate(canonical!)).toBe("2027-01-06");
  });

  it("uses the original slot for clipped recurring occurrences", () => {
    const event = {
      startDate: "2027-01-03",
      endDate: "2027-01-05",
      recurrence: { frequency: "weekly", interval: 1, weekdays: [], endDate: null, count: null },
    } as unknown as ChoirEvent;
    const canonical = canonicalOccurrences([{
      ...occurrence("event-4@2027-01-03#2027-01-04", "2027-01-04"),
      event,
    }])[0];
    expect(canonicalEndDate(canonical!)).toBe("2027-01-05");
  });

  it("does not clamp recurring occurrences to the first event date", () => {
    const event = {
      startDate: "2027-01-04",
      endDate: "2027-01-04",
      recurrence: { frequency: "weekly", interval: 1, weekdays: [], endDate: null, count: null },
    } as unknown as ChoirEvent;
    const later = { ...occurrence("event-3@2027-01-11", "2027-01-11"), event };
    expect(canonicalEndDate(later)).toBe("2027-01-11");
  });

  it("deduplicates repeated canonical occurrences", () => {
    const canonical = occurrence("event-1", "2027-01-04");
    expect(canonicalOccurrences([canonical, canonical])).toHaveLength(1);
  });
});

describe("shared sync schema", () => {
  it("exposes a masked event view instead of the base event table", () => {
    const schema = readFileSync(resolve(process.cwd(), "supabase/schema.sql"), "utf8");
    expect(schema).toContain("create view public.events_readable");
    expect(schema).toContain("revoke select on public.events from authenticated");
    expect(schema).toContain("grant select on public.events_readable to authenticated");
    expect(schema).toContain("else '' end as internal_notes");
  });
});

describe("shared sync eligibility", () => {
  it("does not require Supabase auth for a local session", () => {
    expect(shouldUseSharedSync({ mode: "local" })).toBe(false);
  });

  it("requires Supabase auth for a shared session", () => {
    expect(shouldUseSharedSync({ mode: "supabase" })).toBe(true);
  });
});

const FieldComponent = Field as unknown as (props: {
  label: string;
  htmlFor?: string;
  hint?: string;
}) => ReactElement;

describe("dialog and field accessibility helpers", () => {
  it("prefers an explicit autofocus target over the close button", () => {
    const panel = document.createElement("div");
    const title = document.createElement("input");
    title.dataset.autofocus = "true";
    const close = document.createElement("button");
    panel.append(title, close);
    expect(dialogFocusTarget(panel, close)).toBe(title);
  });

  it("treats div groups as non-labelable controls", () => {
    expect(isLabelableControl("div")).toBe(false);
    expect(isLabelableControl("span")).toBe(false);
    expect(isLabelableControl("input")).toBe(true);
    expect(isLabelableControl(TextInput)).toBe(true);
  });

  it("keeps a wrapped input associated with its field label", () => {
    const html = renderToStaticMarkup(
      createElement(
        FieldComponent,
        { label: "Search", htmlFor: "search", hint: "Find it" },
        createElement("div", null, createElement(TextInput, { id: "search" })),
      ),
    );
    expect(html).toContain('for="search"');
    expect(html).toContain('id="search"');
    expect(html).toContain('aria-describedby="search-message"');
  });

  it("labels a checkbox group without a for attribute", () => {
    const html = renderToStaticMarkup(
      createElement(
        FieldComponent,
        { label: "Repeat on" },
        createElement("div", null, [
          createElement("input", { key: "mon", type: "checkbox" }),
          createElement("input", { key: "tue", type: "checkbox" }),
        ]),
      ),
    );
    expect(html).toContain('role="group"');
    expect(html).not.toMatch(/<label[^>]*\bfor=/);
  });
});
