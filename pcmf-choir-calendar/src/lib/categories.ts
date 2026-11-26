import type { EventCategory } from "@/types";

export interface CategoryColor {
  bg: string;
  bgDark: string;
  text: string;
  textDark: string;
}

export const CATEGORY_COLORS: Record<string, CategoryColor> = {
  sage: { bg: "#DCE8DF", bgDark: "#28343C", text: "#245B59", textDark: "#86B9A9" },
  gold: { bg: "#F4F0E8", bgDark: "#1F2630", text: "#A64F3C", textDark: "#D18A70" },
  blue: { bg: "#DCE8DF", bgDark: "#28343C", text: "#245B59", textDark: "#86B9A9" },
  plum: { bg: "#F4F0E8", bgDark: "#1F2630", text: "#2B2233", textDark: "#F3EFE7" },
  clay: { bg: "#F4F0E8", bgDark: "#1F2630", text: "#A64F3C", textDark: "#D18A70" },
  teal: { bg: "#DCE8DF", bgDark: "#28343C", text: "#245B59", textDark: "#86B9A9" },
  rose: { bg: "#F4F0E8", bgDark: "#1F2630", text: "#A64F3C", textDark: "#D18A70" },
  indigo: { bg: "#F4F0E8", bgDark: "#1F2630", text: "#2B2233", textDark: "#F3EFE7" },
  olive: { bg: "#DCE8DF", bgDark: "#28343C", text: "#245B59", textDark: "#86B9A9" },
  slate: { bg: "#DCE8DF", bgDark: "#28343C", text: "#2B2233", textDark: "#F3EFE7" },
  amber: { bg: "#F4F0E8", bgDark: "#1F2630", text: "#A64F3C", textDark: "#D18A70" },
  mint: { bg: "#DCE8DF", bgDark: "#28343C", text: "#245B59", textDark: "#86B9A9" },
  sandstone: { bg: "#F4F0E8", bgDark: "#1F2630", text: "#5B5A58", textDark: "#C3C7C0" },
  coral: { bg: "#F4F0E8", bgDark: "#1F2630", text: "#A64F3C", textDark: "#D18A70" },
  lilac: { bg: "#F4F0E8", bgDark: "#1F2630", text: "#2B2233", textDark: "#F3EFE7" },
  forest: { bg: "#DCE8DF", bgDark: "#28343C", text: "#245B59", textDark: "#86B9A9" },
};

export const CATEGORY_COLOR_KEYS = Object.keys(CATEGORY_COLORS);

export const DEFAULT_CATEGORIES: Omit<EventCategory, "syncState" | "version" | "remoteVersion">[] = [
  { id: "cat-rehearsal", name: "Choir Rehearsal", group: "Choir Activities", colorKey: "sage", order: 1, archived: false },
  { id: "cat-ministration", name: "Choir Ministration", group: "Choir Activities", colorKey: "gold", order: 2, archived: false },
  { id: "cat-training", name: "Music Training", group: "Choir Activities", colorKey: "blue", order: 3, archived: false },
  { id: "cat-song-practice", name: "Song Practice", group: "Choir Activities", colorKey: "plum", order: 4, archived: false },
  { id: "cat-church-service", name: "Church Service", group: "Worship & Fellowship", colorKey: "teal", order: 5, archived: false },
  { id: "cat-prayer", name: "Prayer Meeting", group: "Worship & Fellowship", colorKey: "mint", order: 6, archived: false },
  { id: "cat-bible-study", name: "Bible Study", group: "Worship & Fellowship", colorKey: "olive", order: 7, archived: false },
  { id: "cat-fellowship", name: "PCMF Fellowship", group: "Worship & Fellowship", colorKey: "forest", order: 8, archived: false },
  { id: "cat-mission", name: "Mission", group: "Outreach & Service", colorKey: "clay", order: 9, archived: false },
  { id: "cat-hospital", name: "Hospital Visit", group: "Outreach & Service", colorKey: "rose", order: 10, archived: false },
  { id: "cat-outreach", name: "Community Outreach", group: "Outreach & Service", colorKey: "amber", order: 11, archived: false },
  { id: "cat-charity", name: "Charity Visit", group: "Outreach & Service", colorKey: "coral", order: 12, archived: false },
  { id: "cat-committee", name: "Committee Meeting", group: "Organisational", colorKey: "slate", order: 13, archived: false },
  { id: "cat-planning", name: "Planning Meeting", group: "Organisational", colorKey: "indigo", order: 14, archived: false },
  { id: "cat-retreat", name: "Retreat", group: "Organisational", colorKey: "lilac", order: 15, archived: false },
  { id: "cat-conference", name: "Conference", group: "Organisational", colorKey: "blue", order: 16, archived: false },
  { id: "cat-fundraising", name: "Fundraising", group: "Organisational", colorKey: "gold", order: 17, archived: false },
  { id: "cat-celebration", name: "Special Celebration", group: "Organisational", colorKey: "sandstone", order: 18, archived: false },
];

export function categoryColor(categoryId: string, categories: EventCategory[]): CategoryColor {
  const category = categories.find((item) => item.id === categoryId);
  const key = category?.colorKey ?? "sage";
  return CATEGORY_COLORS[key] ?? CATEGORY_COLORS.sage!;
}
