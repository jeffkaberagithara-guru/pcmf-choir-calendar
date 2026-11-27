import { EventDetail } from "@/components/events/event-detail";
import { isValidDateKey } from "@/lib/dates";

export const metadata = { title: "Event details" };

interface PageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function EventPage({ params, searchParams }: PageProps) {
  const { id } = await params;
  const query = await searchParams;
  const date = typeof query.date === "string" && isValidDateKey(query.date) ? query.date : null;
  const backParams = new URLSearchParams();
  for (const [key, source] of [
    ["q", "q"], ["status", "status"], ["category", "category"],
    ["year", "year"], ["period", "period"],
  ] as const) {
    const value = query[source];
    if (typeof value === "string" && value) backParams.set(key, value);
  }
  const encoded = backParams.toString();
  const backHref = encoded ? `/events?${encoded}` : "/events";
  return <EventDetail id={id} occurrenceDate={date} backHref={backHref} />;
}
