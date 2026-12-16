// Console pages that render without the staff frame (no sidebar, no tab
// bar): sign-in, the demo page and the print layouts. The loading screen
// uses this to pick its placeholder. A test keeps the list in step with the
// pages (components/shell.guard.test.ts).

const BARE: RegExp[] = [
  /^\/login$/,
  /^\/demo$/,
  /^\/presentations\/[^/]+\/print$/,
  /^\/listings\/[^/]+\/kit\/[^/]+\/flyer$/,
  /^\/deals\/[^/]+\/repairs\/[^/]+\/bids$/,
  /^\/deals\/[^/]+\/repairs\/response\/[^/]+$/,
];

export function isBarePath(pathname: string): boolean {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  return BARE.some((re) => re.test(path));
}
