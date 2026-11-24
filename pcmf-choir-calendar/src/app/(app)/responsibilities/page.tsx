import { TaskManager } from "@/components/tasks/task-manager";

export const metadata = { title: "Responsibilities" };

interface PageProps {
  searchParams: Promise<{ event?: string }>;
}

export default async function ResponsibilitiesPage({ searchParams }: PageProps) {
  const { event } = await searchParams;
  return <TaskManager entity="responsibilities" eventFilter={event ?? null} />;
}
