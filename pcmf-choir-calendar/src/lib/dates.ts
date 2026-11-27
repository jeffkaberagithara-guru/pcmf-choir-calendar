import {
  addDays,
  addMonths,
  addYears,
  format,
  getDay,
  getDaysInMonth,
  isSameMonth,
  subDays,
} from "date-fns";
import type { ChoirEvent, EventOccurrence, Recurrence } from "@/types";

export const INITIAL_YEAR = 2027;
export const MIN_YEAR = 1900;
export const MAX_YEAR = 2200;
export const DISPLAY_TIMEZONE = "Africa/Nairobi";

export const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
] as const;

export const WEEKDAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

export function toDateKey(date: Date): string {
  return format(date, "yyyy-MM-dd");
}

export function fromDateKey(key: string): Date {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(year ?? 1970, (month ?? 1) - 1, day ?? 1);
}

export function todayKey(): string {
  return formatInNairobi("yyyy-MM-dd");
}

export function formatInNairobi(pattern: string): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: DISPLAY_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date());
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "00";
  const date = new Date(
    Number(get("year")),
    Number(get("month")) - 1,
    Number(get("day")),
    Number(get("hour")),
    Number(get("minute")),
    Number(get("second")),
  );
  return format(date, pattern);
}

export function isValidDateKey(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = fromDateKey(value);
  return toDateKey(date) === value;
}

export function differenceInCalendarDays(from: string | Date, to: string | Date): number {
  const first = typeof from === "string" ? fromDateKey(from) : from;
  const second = typeof to === "string" ? fromDateKey(to) : to;
  const firstUtc = Date.UTC(first.getFullYear(), first.getMonth(), first.getDate());
  const secondUtc = Date.UTC(second.getFullYear(), second.getMonth(), second.getDate());
  return Math.round((secondUtc - firstUtc) / 86_400_000);
}

export function lastDayOfMonthKey(year: number, month: number): string {
  return toDateKey(new Date(year, month + 1, 0));
}

export function clampYear(year: number): number {
  return Math.min(MAX_YEAR, Math.max(MIN_YEAR, Math.trunc(year)));
}

export function addDaysToKey(key: string, days: number): string {
  return toDateKey(addDays(fromDateKey(key), days));
}

export function addMonthsToKey(key: string, months: number): string {
  return toDateKey(addMonths(fromDateKey(key), months));
}

export function addYearsToKey(key: string, years: number): string {
  return toDateKey(addYears(fromDateKey(key), years));
}

export function startOfWeek(date: Date): Date {
  const mondayOffset = (getDay(date) + 6) % 7;
  return subDays(date, mondayOffset);
}

export function weekDays(date: Date): Date[] {
  const start = startOfWeek(date);
  return Array.from({ length: 7 }, (_, index) => addDays(start, index));
}

export interface CalendarCell {
  date: Date;
  key: string;
  inMonth: boolean;
  isToday: boolean;
}

export function monthGrid(year: number, month: number): CalendarCell[] {
  const first = new Date(year, month, 1);
  const gridStart = startOfWeek(first);
  const today = todayKey();
  return Array.from({ length: 42 }, (_, index) => {
    const date = addDays(gridStart, index);
    const key = toDateKey(date);
    return {
      date,
      key,
      inMonth: isSameMonth(date, first),
      isToday: key === today,
    };
  });
}

export function yearDates(year: number): string[] {
  const result: string[] = [];
  for (let month = 0; month < 12; month++) {
    const days = getDaysInMonth(new Date(year, month, 1));
    for (let day = 1; day <= days; day++) {
      result.push(toDateKey(new Date(year, month, day)));
    }
  }
  return result;
}

export function allEventsRange(events: ChoirEvent[], today: string): readonly [string, string] {
  const fallbackEnd = addYearsToKey(today, 5);
  const lowerBound = `${MIN_YEAR}-01-01`;
  const upperBound = `${MAX_YEAR}-12-31`;
  const first = events.reduce((min, event) => (event.startDate < min ? event.startDate : min), today);
  const last = events.reduce((max, event) => {
    const bound = eventHorizonEnd(event, fallbackEnd);
    return bound > max ? bound : max;
  }, fallbackEnd);
  const lower = first < lowerBound ? lowerBound : first;
  const upper = last > upperBound ? upperBound : last;
  return [lower <= upper ? lower : upper, upper];
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function quarterForMonth(month: number): 1 | 2 | 3 | 4 {
  return (Math.floor(month / 3) + 1) as 1 | 2 | 3 | 4;
}

export function quarterMonths(quarter: 1 | 2 | 3 | 4): number[] {
  return [0, 1, 2].map((offset) => (quarter - 1) * 3 + offset);
}

export function formatDisplayDate(
  key: string,
  formatName: string = "dd MMM yyyy",
): string {
  return format(fromDateKey(key), formatName);
}

export function formatTime(
  value: string,
  timeFormat: "24h" | "12h" = "24h",
): string {
  if (!value) return "";
  const [hours, minutes] = value.split(":").map(Number);
  if (hours === undefined || minutes === undefined) return value;
  if (timeFormat === "24h") return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
  const suffix = hours >= 12 ? "pm" : "am";
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${hour12}:${String(minutes).padStart(2, "0")} ${suffix}`;
}

export function eventDateRange(event: ChoirEvent, dateFormat = "dd MMM yyyy"): string {
  if (!event.endDate || event.endDate === event.startDate) {
    return formatDisplayDate(event.startDate, dateFormat);
  }
  return `${formatDisplayDate(event.startDate, "dd MMM")} – ${formatDisplayDate(event.endDate, dateFormat)}`;
}

export const EMPTY_RECURRENCE: Recurrence = {
  frequency: "none",
  interval: 1,
  weekdays: [],
  endDate: null,
  count: null,
};

function recurrenceInterval(rule: Recurrence): number {
  return Math.max(1, Math.trunc(rule.interval) || 1);
}

function maxScanDays(event: ChoirEvent, limit: number | null): number {
  if (limit === null) return 120_000;
  const interval = recurrenceInterval(event.recurrence);
  return Math.min(240_000, Math.max(2_000, limit * interval * 2 + 800));
}

function* recurrenceCandidateKeys(event: ChoirEvent, limit: number | null): Generator<string> {
  const rule = event.recurrence;
  const interval = recurrenceInterval(rule);
  const start = fromDateKey(event.startDate);
  const horizon = addDaysToKey(event.startDate, maxScanDays(event, limit) - 1);
  const end = rule.endDate && rule.endDate < horizon ? rule.endDate : horizon;
  if (event.startDate > end) return;

  switch (rule.frequency) {
    case "daily": {
      for (let index = 0; ; index++) {
        const key = toDateKey(addDays(start, index * interval));
        if (key > end) return;
        yield key;
      }
    }
    case "weekly":
    case "custom": {
      const monday = startOfWeek(start);
      const weekdays = rule.weekdays.length > 0 ? rule.weekdays : [start.getDay()];
      const offsets = Array.from(new Set(
        weekdays
          .filter((day) => Number.isInteger(day) && day >= 0 && day <= 6)
          .map((day) => (day + 6) % 7),
      )).sort((a, b) => a - b);
      if (offsets.length === 0) return;
      for (let week = 0; ; week++) {
        const weekStart = addDays(monday, week * interval * 7);
        if (toDateKey(weekStart) > end) return;
        for (const offset of offsets) {
          const key = toDateKey(addDays(weekStart, offset));
          if (key >= event.startDate && key <= end) yield key;
        }
      }
    }
    case "monthly": {
      const firstOfMonth = new Date(start.getFullYear(), start.getMonth(), 1);
      for (let index = 0; ; index++) {
        const month = addMonths(firstOfMonth, index * interval);
        const day = Math.min(start.getDate(), getDaysInMonth(month));
        const key = toDateKey(new Date(month.getFullYear(), month.getMonth(), day));
        if (key > end) return;
        if (key >= event.startDate) yield key;
      }
    }
    case "yearly": {
      for (let index = 0; ; index++) {
        const year = start.getFullYear() + index * interval;
        const month = new Date(year, start.getMonth(), 1);
        const day = Math.min(start.getDate(), getDaysInMonth(month));
        const key = toDateKey(new Date(year, start.getMonth(), day));
        if (key > end) return;
        if (key >= event.startDate) yield key;
      }
    }
    default:
      yield event.startDate;
  }
}

function* recurrenceSlotKeys(event: ChoirEvent, limit: number | null = null): Generator<string> {
  const count = event.recurrence.count;
  let candidates = 0;
  let emitted = 0;
  for (const key of recurrenceCandidateKeys(event, limit)) {
    if (count !== null && candidates >= count) return;
    candidates++;
    if (event.excludedDates?.includes(key)) continue;
    emitted++;
    yield key;
    if (limit !== null && emitted >= limit) return;
  }
}

export function occurrenceSlotDate(occurrenceId: string | null | undefined, fallback: string): string {
  if (!occurrenceId) return fallback;
  const at = occurrenceId.indexOf("@");
  if (at < 0) return fallback;
  const hash = occurrenceId.indexOf("#", at + 1);
  const slot = hash < 0 ? occurrenceId.slice(at + 1) : occurrenceId.slice(at + 1, hash);
  return isValidDateKey(slot) ? slot : fallback;
}

function spanOf(event: ChoirEvent): number {
  return Math.max(0, differenceInCalendarDays(event.startDate, event.endDate || event.startDate));
}

export function occurrenceEndDate(occurrence: Pick<EventOccurrence, "event" | "date">): string {
  return addDaysToKey(occurrence.date, spanOf(occurrence.event));
}

export function remainingOccurrenceCount(event: ChoirEvent, fromDate: string): number {
  if (event.recurrence.frequency === "none" || event.isException) return 0;
  let remaining = 0;
  for (const key of recurrenceSlotKeys(event, event.recurrence.count)) {
    if (key >= fromDate) remaining++;
  }
  return remaining;
}

export function eventHorizonEnd(event: ChoirEvent, fallbackEnd: string): string {
  let end = event.endDate || event.startDate;
  if (fallbackEnd > end) end = fallbackEnd;
  if (event.recurrence.frequency === "none" || event.isException) return end;
  if (event.recurrence.endDate && event.recurrence.endDate > end) end = event.recurrence.endDate;
  if (event.recurrence.count !== null) {
    let last = event.startDate;
    for (const key of recurrenceSlotKeys(event, event.recurrence.count)) last = key;
    const countedEnd = occurrenceEndDate({ event, date: last });
    if (countedEnd > end) end = countedEnd;
  }
  return end;
}

export interface ExpandOptions {
  includeMultiDayDates?: boolean;
}

export function expandOccurrences(
  events: ChoirEvent[],
  rangeStart: string,
  rangeEnd: string,
  options: ExpandOptions = {},
): EventOccurrence[] {
  if (rangeEnd < rangeStart) return [];
  const result: EventOccurrence[] = [];

  for (const event of events) {
    if (event.deletedAt) continue;
    const recurring = event.recurrence.frequency !== "none" && !event.isException;
    const slots: string[] = [];

    if (!recurring) {
      const end = event.endDate || event.startDate;
      if (event.startDate <= rangeEnd && end >= rangeStart) slots.push(event.startDate);
    } else {
      for (const key of recurrenceSlotKeys(event, event.recurrence.count)) {
        if (key > rangeEnd) break;
        if (key >= rangeStart) slots.push(key);
      }
    }

    const span = spanOf(event);
    for (const slot of slots) {
      const baseId = recurring ? `${event.id}@${slot}` : event.id;
      const days: string[] = [slot];
      if (options.includeMultiDayDates && span > 0) {
        days.length = 0;
        const from = slot > rangeStart ? slot : rangeStart;
        const to = addDaysToKey(slot, span) < rangeEnd ? addDaysToKey(slot, span) : rangeEnd;
        for (let key = from; key <= to; key = addDaysToKey(key, 1)) days.push(key);
      }
      for (const date of days) {
        result.push({
          event,
          date,
          occurrenceId: date === slot ? baseId : `${baseId}#${date}`,
          isRecurringInstance: recurring,
        });
      }
    }
  }

  return result.sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    const timeOrder = (a.event.startTime || "00:00").localeCompare(b.event.startTime || "00:00");
    return timeOrder !== 0 ? timeOrder : a.occurrenceId.localeCompare(b.occurrenceId);
  });
}

export function occurrenceConflicts(a: EventOccurrence, b: EventOccurrence): boolean {
  const aEnd = occurrenceEndDate(a);
  const bEnd = occurrenceEndDate(b);
  if (a.date > bEnd || b.date > aEnd) return false;

  if (a.event.allDay || b.event.allDay) {
    if (a.event.allDay && b.event.allDay) return true;
    const timed = a.event.allDay ? b : a;
    return spanOf(timed.event) > 0;
  }
  if (a.date !== b.date) return true;

  const aStart = a.date === a.event.startDate ? (a.event.startTime || "00:00") : "00:00";
  const aEndTime = aEnd === a.date ? (a.event.endTime || "23:59") : "23:59";
  const bStart = b.date === b.event.startDate ? (b.event.startTime || "00:00") : "00:00";
  const bEndTime = bEnd === b.date ? (b.event.endTime || "23:59") : "23:59";
  return aStart < bEndTime && bStart < aEndTime;
}
