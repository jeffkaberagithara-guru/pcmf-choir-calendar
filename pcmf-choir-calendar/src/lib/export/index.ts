import type { ChoirEvent, EventCategory, EventOccurrence } from "@/types";
import { categoryColor } from "@/lib/categories";
import { addDaysToKey, occurrenceEndDate } from "@/lib/dates";

function download(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function csvCell(value: unknown): string {
  const text = String(value ?? "").replace(/\r?\n/g, " ");
  return `"${text.replace(/"/g, '""')}"`;
}

export function exportEventsCsv(
  occurrences: EventOccurrence[],
  categories: EventCategory[],
  filename = "pcmf-calendar.csv",
): void {
  const rows = [
    ["Date", "Title", "Category", "Status", "Start", "End", "All day", "Venue", "Coordinator", "Description"],
    ...occurrences.map(({ event, date }) => [
      date,
      event.title,
      categories.find((item) => item.id === event.categoryId)?.name ?? "Uncategorised",
      event.status,
      event.allDay ? "" : event.startTime,
      event.allDay ? "" : event.endTime,
      event.allDay ? "Yes" : "No",
      event.location,
      event.coordinator,
      event.description,
    ]),
  ];
  const csv = rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
  download(filename, `\uFEFF${csv}`, "text/csv;charset=utf-8");
}

export function icsStatus(status: ChoirEvent["status"]): "CONFIRMED" | "TENTATIVE" | "CANCELLED" {
  if (status === "confirmed") return "CONFIRMED";
  if (status === "cancelled") return "CANCELLED";
  return "TENTATIVE";
}

function escapeIcs(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

function icsDate(date: string, time?: string): string {
  const compact = date.replace(/-/g, "");
  return time ? `${compact}T${time.replace(":", "")}00` : `${compact}`;
}

export function exportEventsIcs(
  occurrences: EventOccurrence[],
  categories: EventCategory[],
  filename = "pcmf-calendar.ics",
): void {
  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//PCEA Kariobangi South PCMF Choir//Calendar//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "X-WR-CALNAME:PCMF Choir Calendar",
    "X-WR-TIMEZONE:Africa/Nairobi",
  ];
  for (const { event, date, occurrenceId } of occurrences) {
    const end = occurrenceEndDate({ event, date });
    const category = categories.find((item) => item.id === event.categoryId)?.name ?? "Choir";
    lines.push(
      "BEGIN:VEVENT",
      `UID:${occurrenceId}@pcmf-calendar.local`,
      `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").split(".")[0]}Z`,
      event.allDay
        ? `DTSTART;VALUE=DATE:${icsDate(date)}`
        : `DTSTART;TZID=Africa/Nairobi:${icsDate(date, event.startTime)}`,
      event.allDay
        ? `DTEND;VALUE=DATE:${icsDate(addDaysToKey(end, 1))}`
        : `DTEND;TZID=Africa/Nairobi:${icsDate(end, event.endTime)}`,
      `SUMMARY:${escapeIcs(event.title)}`,
      `DESCRIPTION:${escapeIcs([event.description, `Category: ${category}`, `Status: ${event.status}`].filter(Boolean).join(" — "))}`,
      `LOCATION:${escapeIcs(event.location)}`,
      `CATEGORIES:${escapeIcs(category)}`,
      `STATUS:${icsStatus(event.status)}`,
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  download(filename, lines.join("\r\n"), "text/calendar;charset=utf-8");
}

export function eventCategoryStyle(categoryId: string, categories: EventCategory[], dark: boolean) {
  const color = categoryColor(categoryId, categories);
  return {
    backgroundColor: dark ? color.bgDark : color.bg,
    color: dark ? color.textDark : color.text,
  };
}

export function exportBackup(json: string, filename = "pcmf-choir-backup.json"): void {
  download(filename, json, "application/json;charset=utf-8");
}

export function printPage(): void {
  if (typeof window !== "undefined") window.print();
}

export function eventSummary(event: ChoirEvent): string {
  return `${event.title} — ${event.status}`;
}
