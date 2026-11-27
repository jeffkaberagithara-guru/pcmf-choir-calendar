import { describe, expect, it } from "vitest";
import {
  ALLOWED_ATTACHMENT_TYPES, MAX_ATTACHMENT_BYTES, categorySchema,
  eventSchema, fieldErrors, followUpSchema, validateAttachment,
} from "@/lib/validation";

const validEvent = {
  title: "Choir rehearsal",
  categoryId: "cat-rehearsal",
  startDate: "2027-01-04",
  endDate: "2027-01-04",
  startTime: "09:00",
  endTime: "10:00",
  allDay: false,
  location: "Church hall",
  description: "",
  coordinator: "",
  status: "confirmed",
  visibility: "published",
};

describe("eventSchema", () => {
  it("accepts a valid event", () => {
    expect(eventSchema.safeParse(validEvent).success).toBe(true);
  });

  it("rejects an end date before the start date", () => {
    const result = eventSchema.safeParse({ ...validEvent, endDate: "2027-01-03" });
    expect(result.success).toBe(false);
    if (!result.success) expect(fieldErrors(result.error).endDate).toBeDefined();
  });

  it("requires a later end time for timed events", () => {
    const result = eventSchema.safeParse({ ...validEvent, endTime: "09:00" });
    expect(result.success).toBe(false);
    if (!result.success) expect(fieldErrors(result.error).endTime).toBeDefined();
  });

  it("allows all-day events with equal times", () => {
    expect(eventSchema.safeParse({ ...validEvent, allDay: true, endTime: "09:00" }).success).toBe(true);
  });

  it("allows a recurring event with no end date and no occurrence count", () => {
    const result = eventSchema.safeParse({
      ...validEvent,
      recurrence: { frequency: "weekly", interval: 1, weekdays: [1], endDate: null, count: null },
    });
    expect(result.success).toBe(true);
  });

  it("rejects an end date and occurrence count together", () => {
    const result = eventSchema.safeParse({
      ...validEvent,
      recurrence: { frequency: "weekly", interval: 1, weekdays: [1], endDate: "2027-12-31", count: 4 },
    });
    expect(result.success).toBe(false);
  });

  it("rejects malformed dates and short titles", () => {
    const result = eventSchema.safeParse({ ...validEvent, startDate: "04/01/2027", title: "A" });
    expect(result.success).toBe(false);
    if (!result.success) {
      const errors = fieldErrors(result.error);
      expect(errors.startDate).toBe("Choose a valid date");
      expect(errors.title).toBeDefined();
    }
  });
});

describe("task and category schemas", () => {
  it("requires a task title", () => {
    const result = followUpSchema.safeParse({
      title: " ", eventId: null, assignee: "", dueDate: null,
      priority: "high", status: "pending", notes: "",
    });
    expect(result.success).toBe(false);
  });

  it("validates category fields", () => {
    expect(categorySchema.safeParse({ name: "Retreat", group: "Organisational", colorKey: "sage" }).success).toBe(true);
    expect(categorySchema.safeParse({ name: "R", group: "Organisational", colorKey: "sage" }).success).toBe(false);
  });
});

describe("validateAttachment", () => {
  it("accepts allowed document types within the size limit", () => {
    const file = new File(["pdf"], "bulletin.pdf", { type: ALLOWED_ATTACHMENT_TYPES[0] });
    expect(validateAttachment(file)).toBeNull();
  });

  it("rejects oversized files", () => {
    const buffer = new Uint8Array(MAX_ATTACHMENT_BYTES + 1);
    const file = new File([buffer], "large.pdf", { type: "application/pdf" });
    expect(validateAttachment(file)).toMatch(/2 MB/);
  });

  it("rejects unsupported types", () => {
    const file = new File(["script"], "virus.exe", { type: "application/x-msdownload" });
    expect(validateAttachment(file)).toMatch(/PDF, image/);
  });
});
