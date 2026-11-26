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
    <div className="mb-8 flex flex-col gap-5 sm:mb-10 sm:flex-row sm:items-end sm:justify-between sm:gap-8">
      <div className="min-w-0">
        <p className="eyebrow text-caution-text">{eyebrow}</p>
        <h1 className="editorial-title mt-2 text-[30px] text-ink sm:text-[40px]">{title}</h1>
        <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted">{description}</p>
      </div>
      {actions || primaryAction ? (
        <div
          role="group"
          aria-label="Page actions"
          className={cn(
            "flex w-full min-w-0 flex-wrap items-center gap-2 sm:w-auto sm:flex-nowrap",
            primaryAction ? "flex-row" : "flex-row-reverse",
          )}
        >
          {primaryAction ? <div className="order-first sm:order-none">{primaryAction}</div> : null}
          {actions ? <div className="flex min-w-0 flex-wrap items-center gap-2">{actions}</div> : null}
        </div>
      ) : null}
    </div>
  );
}
