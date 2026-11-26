import { PrintCalendar, type PrintMode } from "@/components/calendar/print-calendar";
import { isValidDateKey, MAX_YEAR, MIN_YEAR } from "@/lib/dates";

export const metadata = { title: "Print calendar" };

interface PageProps {
  searchParams: Promise<{ mode?: string; year?: string; month?: string; date?: string }>;
}

function bounded(value: string | undefined, fallback: number | undefined, min: number, max: number): number | undefined {
  if (value === undefined || value.trim() === "") return fallback;
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, Math.trunc(parsed)));
}

const MODES: PrintMode[] = ["month", "week", "day", "quarter", "year", "agenda"];

export default async function PrintPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const mode: PrintMode = MODES.includes(params.mode as PrintMode) ? params.mode as PrintMode : "month";
  const date = params.date && isValidDateKey(params.date) ? params.date : undefined;
  return (
    <PrintCalendar
      mode={mode}
      year={bounded(params.year, undefined, MIN_YEAR, MAX_YEAR)}
      month={bounded(params.month, 0, 0, 11)}
      date={date}
    />
  );
}
