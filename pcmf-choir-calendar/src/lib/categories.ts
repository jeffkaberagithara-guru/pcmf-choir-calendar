import type { EventCategory } from "@/types";

export interface CategoryColor {
  bg: string;
  bgDark: string;
  text: string;
  textDark: string;
}

export const CATEGORY_COLORS: Record<string, CategoryColor> = {
  sage: { bg: "#E6EEE7", bgDark: "#234137", text: "#234B3C", textDark: "#D2E7D8" },
  gold: { bg: "#F4EAD9", bgDark: "#443521", text: "#77521F", textDark: "#F0D2A1" },
  blue: { bg: "#E4ECF3", bgDark: "#233A4D", text: "#2D506B", textDark: "#C6DDF0" },
  plum: { bg: "#F0E7EF", bgDark: "#3E2D3E", text: "#6C3F68", textDark: "#EACAE5" },
  clay: { bg: "#F4E8E1", bgDark: "#453129", text: "#7C4D34", textDark: "#EECDB7" },
  teal: { bg: "#E1EFEC", bgDark: "#1D3D3B", text: "#215E56", textDark: "#BCE3D9" },
  rose: { bg: "#F6E7E8", bgDark: "#472C30", text: "#80414B", textDark: "#F0C8CD" },
  indigo: { bg: "#E8E9F3", bgDark: "#2C3050", text: "#454B7D", textDark: "#CED1F0" },
  olive: { bg: "#EAEEDC", bgDark: "#37402A", text: "#546234", textDark: "#DCE9BE" },
  slate: { bg: "#E9ECEA", bgDark: "#2D3935", text: "#48534E", textDark: "#CCD7D1" },
  amber: { bg: "#F7EDD7", bgDark: "#45361E", text: "#7C5A16", textDark: "#F4DCA8" },
  mint: { bg: "#E3F1E8", bgDark: "#1F3E32", text: "#2C6948", textDark: "#BFE6CD" },
  sandstone: { bg: "#F0EDE4", bgDark: "#3B3830", text: "#665E4C", textDark: "#E3DDCC" },
  coral: { bg: "#F7E9E3", bgDark: "#472F29", text: "#8A4933", textDark: "#F2C9B8" },
  lilac: { bg: "#EEE8F4", bgDark: "#362D46", text: "#5E4A80", textDark: "#D9CAEC" },
  forest: { bg: "#DDE9E0", bgDark: "#1C3B2F", text: "#1D4B37", textDark: "#C4E2CB" },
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
