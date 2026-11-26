import { CalendarWorkspace } from "@/components/calendar/calendar-workspace";

export const metadata = { title: "Agenda" };

export default function AgendaPage() {
  return <CalendarWorkspace view="agenda" />;
}
