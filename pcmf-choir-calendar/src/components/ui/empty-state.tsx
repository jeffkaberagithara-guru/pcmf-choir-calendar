import type { ReactNode } from "react";
import { CalendarPlus } from "lucide-react";
import { cn } from "@/lib/utils";

interface EmptyStateProps {
  title: string;
  description: string;
  icon?: ReactNode;
  action?: ReactNode;
  compact?: boolean;
}

export function EmptyState({ title, description, icon, action, compact }: EmptyStateProps) {
  return (
    <div className={cn("flex flex-col items-center justify-center text-center", compact ? "px-3 py-7" : "px-6 py-14")}>
      <div aria-hidden="true" className={cn("mb-4 flex items-center justify-center rounded-xl border border-line bg-surface-subtle text-accent-text", compact ? "h-10 w-10" : "h-12 w-12")}>
        {icon ?? <CalendarPlus size={21} aria-hidden="true" />}
      </div>
      <h3 className="editorial-title text-lg text-ink">{title}</h3>
      <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted">{description}</p>
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}
