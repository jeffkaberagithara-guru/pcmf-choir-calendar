"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { TaskManager } from "@/components/tasks/task-manager";

function FollowUpsContent() {
  const params = useSearchParams();
  return <TaskManager entity="followups" eventFilter={params.get("event") ?? null} />;
}

export default function FollowUpsPage() {
  return (
    <>
      <title>Follow-ups · PCMF Choir</title>
      <Suspense fallback={null}>
        <FollowUpsContent />
      </Suspense>
    </>
  );
}
