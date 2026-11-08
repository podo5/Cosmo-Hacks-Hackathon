export type CalendarColor = { name: string; value: string };

export const CALENDAR_COLORS: CalendarColor[] = [
  { name: "Ocean", value: "#3b82f6" },
  { name: "Violet", value: "#8b5cf6" },
  { name: "Emerald", value: "#10b981" },
  { name: "Amber", value: "#f59e0b" },
  { name: "Rose", value: "#f43f5e" },
  { name: "Cyan", value: "#06b6d4" },
];

export const PRIVATE_COLOR = "#8b5cf6";
export const PUBLIC_COLOR = "#3b82f6";

export function eventColor(color?: string, type?: "private" | "public") {
  if (color && /^#[0-9a-fA-F]{6}$/.test(color)) return color;
  return type === "public" ? PUBLIC_COLOR : PRIVATE_COLOR;
}

export function colorName(value: string) {
  return CALENDAR_COLORS.find((c) => c.value.toLowerCase() === value.toLowerCase())?.name ?? "Custom";
}
