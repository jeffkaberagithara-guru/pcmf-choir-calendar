import { z } from "zod";
import { isValidDateKey } from "@/lib/dates";
import { EVENT_STATUSES, PRIORITIES, TASK_STATUSES } from "@/lib/permissions";

export const RECURRENCE_FREQUENCIES = [
  "none", "daily", "weekly", "monthly", "yearly", "custom",
] as const;
export const MAX_RECURRENCE_INTERVAL = 365;
export const MAX_RECURRENCE_COUNT = 500;
export const MAX_RECURRENCE_YEAR = 2200;

const dateKey = z.string().refine((value) => isValidDateKey(value), "Choose a valid date");
const timeValue = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use a valid time");
const numericValue = z.union([z.number(), z.string()]);

type RecurrenceInput = {
  frequency?: string;
  interval?: number | string | null;
  weekdays?: number[] | null;
  endDate?: string | null;
  count?: number | string | null;
};

function recurrenceInput(data: Record<string, unknown>): RecurrenceInput {
  const rule = (data.recurrence ?? {}) as RecurrenceInput;
  const scalar = (value: unknown): number | string | null | undefined =>
    typeof value === "number" || typeof value === "string" ? value : undefined;
  return {
    frequency: typeof data.frequency === "string" ? data.frequency : rule.frequency,
    interval: scalar(data.interval) ?? rule.interval ?? null,
    weekdays: Array.isArray(data.weekdays) ? data.weekdays : rule.weekdays ?? null,
    endDate: typeof data.recurrenceEndDate === "string" ? data.recurrenceEndDate : rule.endDate ?? null,
    count: scalar(data.recurrenceCount) ?? rule.count ?? null,
  };
}

function numeric(value: number | string | null | undefined): number {
  if (typeof value === "number") return value;
  if (typeof value === "string" && value.trim() !== "") return Number(value);
  return Number.NaN;
}

export const eventSchema = z
  .object({
    title: z.string().trim().min(2, "Enter a title of at least 2 characters").max(120, "Keep the title under 120 characters"),
    categoryId: z.string().min(1, "Choose a category"),
    startDate: dateKey,
    endDate: dateKey,
    startTime: timeValue,
    endTime: timeValue,
    allDay: z.boolean(),
    location: z.string().trim().max(160, "Keep the venue under 160 characters"),
    description: z.string().trim().max(4000, "Keep the description under 4,000 characters"),
    coordinator: z.string().trim().max(120, "Keep the coordinator under 120 characters"),
    status: z.enum(EVENT_STATUSES as [string, ...string[]]),
    visibility: z.enum(["published", "private"]),
    frequency: z.enum(RECURRENCE_FREQUENCIES).optional(),
    interval: numericValue.optional(),
    weekdays: z.array(z.number().int().min(0).max(6)).optional(),
    recurrenceEndDate: z.string().nullable().optional(),
    recurrenceCount: numericValue.nullable().optional(),
    recurrence: z.unknown().optional(),
  })
  .refine((data) => data.endDate >= data.startDate, {
    message: "End date cannot be before the start date",
    path: ["endDate"],
  })
  .refine((data) => data.allDay || data.endTime > data.startTime, {
    message: "End time must be after the start time",
    path: ["endTime"],
  })
  .superRefine((data, context) => {
    const rule = recurrenceInput(data as Record<string, unknown>);
    const frequency = rule.frequency ?? "none";
    if (frequency === "none") return;

    const interval = numeric(rule.interval);
    if (!Number.isInteger(interval) || interval < 1 || interval > MAX_RECURRENCE_INTERVAL) {
      context.addIssue({
        code: "custom",
        path: ["interval"],
        message: `Interval must be between 1 and ${MAX_RECURRENCE_INTERVAL}`,
      });
    }

    if ((frequency === "weekly" || frequency === "custom") && !(rule.weekdays ?? []).length) {
      context.addIssue({
        code: "custom",
        path: ["weekdays"],
        message: "Choose at least one day to repeat on",
      });
    }

    const endDate = typeof rule.endDate === "string" && rule.endDate.trim() ? rule.endDate : null;
    if (endDate) {
      if (!isValidDateKey(endDate)) {
        context.addIssue({ code: "custom", path: ["recurrenceEndDate"], message: "Choose a valid date" });
      } else if (endDate < data.startDate) {
        context.addIssue({
          code: "custom",
          path: ["recurrenceEndDate"],
          message: "Repeat until cannot be before the start date",
        });
      } else if (Number(endDate.slice(0, 4)) > MAX_RECURRENCE_YEAR) {
        context.addIssue({
          code: "custom",
          path: ["recurrenceEndDate"],
          message: `Repeat until cannot be later than ${MAX_RECURRENCE_YEAR}`,
        });
      }
    }

    const count = numeric(rule.count);
    if (!Number.isNaN(count) && (!Number.isInteger(count) || count < 1 || count > MAX_RECURRENCE_COUNT)) {
      context.addIssue({
        code: "custom",
        path: ["recurrenceCount"],
        message: `Choose between 1 and ${MAX_RECURRENCE_COUNT} occurrences`,
      });
    }

    const hasEndDate = Boolean(endDate);
    const hasCount = !Number.isNaN(count);
    if (hasEndDate && hasCount) {
      context.addIssue({
        code: "custom",
        path: ["recurrenceEndDate"],
        message: "Choose an end date or a number of occurrences, not both",
      });
    }
  });

export const followUpSchema = z.object({
  title: z.string().trim().min(2, "Enter a task title").max(160),
  eventId: z.string().nullable(),
  assignee: z.string().trim().max(120),
  dueDate: z.string().nullable(),
  priority: z.enum(PRIORITIES as [string, ...string[]]),
  status: z.enum(TASK_STATUSES as [string, ...string[]]),
  notes: z.string().trim().max(4000),
});

export const responsibilitySchema = followUpSchema.extend({
  person: z.string().trim().max(120),
  description: z.string().trim().max(2000),
});

export const categorySchema = z.object({
  name: z.string().trim().min(2, "Enter a category name").max(60),
  group: z.string().trim().min(2, "Enter a group name").max(60),
  colorKey: z.string().min(1, "Choose a colour"),
});

export function fieldErrors(error: z.ZodError): Record<string, string> {
  const result: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    if (!result[key]) result[key] = issue.message;
  }
  return result;
}

export const MAX_ATTACHMENT_BYTES = 2 * 1024 * 1024;
export const ALLOWED_ATTACHMENT_TYPES = [
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
  "text/plain",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
] as const;

export function validateAttachment(file: File): string | null {
  if (file.size > MAX_ATTACHMENT_BYTES) return "Attachments must be 2 MB or smaller";
  if (!ALLOWED_ATTACHMENT_TYPES.includes(file.type as (typeof ALLOWED_ATTACHMENT_TYPES)[number])) {
    return "Use a PDF, image, text or Office document";
  }
  return null;
}
