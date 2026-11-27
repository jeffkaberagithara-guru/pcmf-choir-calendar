"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { PrintCalendar, type PrintMode } from "@/components/calendar/print-calendar";
import { isValidDateKey, MAX_YEAR, MIN_YEAR } from "@/lib/dates";

const MODES: PrintMode[] = ["month", "week", "day", "quarter", "year", "agenda"];

function bounded(value: string | undefined, fallback: number | undefined, min: number, max: number): number | undefined {
  if (value === undefined || value.trim() === "") return fallback;
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, Math.trunc(parsed)));
}

function PrintContent() {
  const params = useSearchParams();
  const modeValue = params.get("mode") ?? undefined;
  const mode: PrintMode = MODES.includes(modeValue as PrintMode) ? modeValue as PrintMode : "month";
  const date = params.get("date") ?? undefined;
  return (
    <PrintCalendar
      mode={mode}
      year={bounded(params.get("year") ?? undefined, undefined, MIN_YEAR, MAX_YEAR)}
      month={bounded(params.get("month") ?? undefined, 0, 0, 11)}
      date={date && isValidDateKey(date) ? date : undefined}
    />
  );
}

export default function PrintPage() {
  return (
    <>
      <title>Print calendar · PCMF Choir</title>
      <Suspense fallback={null}>
        <PrintContent />
      </Suspense>
    </>
  );
}
