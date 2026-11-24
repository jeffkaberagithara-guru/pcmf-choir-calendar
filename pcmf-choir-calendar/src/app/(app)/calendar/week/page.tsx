import { CalendarWorkspace } from "@/components/calendar/calendar-workspace";

export const metadata = { title: "Weekly Timetable" };

export default function WeekPage() {
  return <CalendarWorkspace view="week" />;
}
