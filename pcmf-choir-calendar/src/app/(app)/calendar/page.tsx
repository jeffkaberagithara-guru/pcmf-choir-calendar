import { CalendarWorkspace } from "@/components/calendar/calendar-workspace";

export const metadata = { title: "Calendar" };

export default function CalendarPage() {
  return <CalendarWorkspace view="month" />;
}
