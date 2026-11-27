"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { TaskManager } from "@/components/tasks/task-manager";

function ResponsibilitiesContent() {
  const params = useSearchParams();
  return <TaskManager entity="responsibilities" eventFilter={params.get("event") ?? null} />;
}

export default function ResponsibilitiesPage() {
  return (
    <>
      <title>Responsibilities · PCMF Choir</title>
      <Suspense fallback={null}>
        <ResponsibilitiesContent />
      </Suspense>
    </>
  );
}
