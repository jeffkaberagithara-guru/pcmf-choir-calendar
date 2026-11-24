import { CalendarWorkspace } from "@/components/calendar/calendar-workspace";

export const metadata = { title: "Daily Timeline" };

export default function DayPage() {
  return <CalendarWorkspace view="day" />;
}
