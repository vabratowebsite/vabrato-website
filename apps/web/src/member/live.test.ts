import { describe, expect, it } from "vitest";
import { fitLogHeight, nearBottom, newestFirstToChat } from "./live";

describe("live chat helpers (redesign stage 5)", () => {
  it("keeps following the conversation only when the member is at the newest message", () => {
    expect(nearBottom({ scrollTop: 920, clientHeight: 400, scrollHeight: 1380 })).toBe(true);
    expect(nearBottom({ scrollTop: 200, clientHeight: 400, scrollHeight: 1380 })).toBe(false);
  });
  it("sizes the conversation so the box to write in sits above the tab bar on the first screen", () => {
    // 844 px phone: the log starts 400 px down; the box, the panel's padding and the tab bar take 330 px below it.
    expect(fitLogHeight({ viewport: 844, logTop: 400, below: 330 })).toBe(200); // never smaller than 200
    expect(fitLogHeight({ viewport: 900, logTop: 330, below: 250 })).toBe(320);
    expect(fitLogHeight({ viewport: 1400, logTop: 300, below: 250 })).toBe(560); // never taller than 560
  });
  it("shows the newest page oldest first", () => {
    expect(
      newestFirstToChat([{ created_at: "3" }, { created_at: "2" }, { created_at: "1" }]).map(
        (m) => m.created_at,
      ),
    ).toEqual(["1", "2", "3"]);
  });
});
