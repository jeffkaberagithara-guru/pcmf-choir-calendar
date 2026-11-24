import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface PageHeaderProps {
  eyebrow: string;
  title: string;
  description: string;
  actions?: ReactNode;
  primaryAction?: ReactNode;
}

export function PageHeader({ eyebrow, title, description, actions, primaryAction }: PageHeaderProps) {
  return (
    <div className="mb-7 flex flex-col gap-4 sm:mb-9 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <p className="eyebrow">{eyebrow}</p>
        <h1 className="editorial-title mt-2 text-[28px] text-ink sm:text-[38px]">{title}</h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">{description}</p>
      </div>
      {actions || primaryAction ? (
        <div
          role="group"
          aria-label="Page actions"
          className={cn(
            "flex w-full flex-wrap items-center gap-2 sm:w-auto sm:flex-row",
            primaryAction ? "flex-row" : "flex-row-reverse",
          )}
        >
          {primaryAction ? <div className="order-first sm:order-none">{primaryAction}</div> : null}
          {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
        </div>
      ) : null}
    </div>
  );
}
