import { EventDetail } from "@/components/events/event-detail";
import { isValidDateKey } from "@/lib/dates";

export const metadata = { title: "Event details" };

interface PageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ date?: string }>;
}

export default async function EventPage({ params, searchParams }: PageProps) {
  const { id } = await params;
  const { date } = await searchParams;
  return <EventDetail id={id} occurrenceDate={date && isValidDateKey(date) ? date : null} />;
}
