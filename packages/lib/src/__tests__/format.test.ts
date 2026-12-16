import { describe, expect, it } from "vitest";
import { fmtLong, fmtShort, todayISO } from "../format";

describe("date formatting", () => {
  it("formats independently of local timezone", () => {
    expect(fmtLong("2026-03-11")).toBe("Mar 11, 2026");
    expect(fmtShort("2026-03-11")).toBe("Wed, Mar 11");
    expect(fmtShort("2026-07-04")).toBe("Sat, Jul 4");
  });

  it("todayISO is the date in California, not the server's", () => {
    expect(todayISO(new Date("2026-12-17T03:00:00Z"))).toBe("2026-12-16"); // 7 PM PST
    expect(todayISO(new Date("2026-12-17T09:00:00Z"))).toBe("2026-12-17"); // 1 AM PST
    expect(todayISO(new Date("2026-07-05T06:30:00Z"))).toBe("2026-07-04"); // 11:30 PM PDT
    expect(todayISO()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
