import { categoryColor } from "@/lib/categories";
import type { EventCategory, EventStatus } from "@/types";

export const STATUS_TONES: Record<EventStatus, string> = {
  draft: "bg-surface-muted text-muted",
  proposed: "bg-caution-soft text-caution-text",
  confirmed: "bg-accent-soft text-accent-text",
  postponed: "bg-caution-soft text-caution-text",
  cancelled: "bg-critical-soft text-critical",
  completed: "bg-positive-soft text-positive",
};

export function categoryAccent(categoryId: string, categories: EventCategory[], theme: "light" | "dark"): string {
  const color = categoryColor(categoryId, categories);
  return theme === "dark" ? color.textDark : color.text;
}

export function categoryName(categoryId: string, categories: EventCategory[]): string {
  return categories.find((item) => item.id === categoryId)?.name ?? "Uncategorised";
}
