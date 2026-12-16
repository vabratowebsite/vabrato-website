// Display-only date helpers shared by the apps. ISO dates render via UTC so
// the shown day never shifts with the viewer's timezone.

function utc(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d));
}

/** "Mar 11, 2026" */
export function fmtLong(iso: string): string {
  return utc(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

/** "Wed, Mar 11" */
export function fmtShort(iso: string): string {
  return utc(iso).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

const CALIFORNIA_DAY = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles", year: "numeric", month: "2-digit", day: "2-digit" });

/**
 * Today as yyyy-mm-dd in California, where every deal is. The server's own
 * clock is UTC on Vercel, which turns to tomorrow at 4 PM Pacific (5 PM in
 * summer) and put days to close and overdue tasks a day off (redesign stage 4).
 */
export function todayISO(now: Date = new Date()): string {
  return CALIFORNIA_DAY.format(now);
}
