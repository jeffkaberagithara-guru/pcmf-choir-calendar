import { TaskManager } from "@/components/tasks/task-manager";

export const metadata = { title: "Follow-ups" };

interface PageProps {
  searchParams: Promise<{ event?: string }>;
}

export default async function FollowUpsPage({ searchParams }: PageProps) {
  const { event } = await searchParams;
  return <TaskManager entity="followups" eventFilter={event ?? null} />;
}
