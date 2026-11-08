// tiny shared utilities split from ui.tsx so client components can import
// without pulling server-only code

export function cn(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}
