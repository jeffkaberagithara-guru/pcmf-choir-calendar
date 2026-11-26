import { CalendarWorkspace } from "@/components/calendar/calendar-workspace";

export const metadata = { title: "Annual Calendar" };

export default function YearPage() {
  return <CalendarWorkspace view="year" />;
}
