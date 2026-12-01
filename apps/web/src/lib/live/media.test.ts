import { describe, expect, it } from "vitest";
import { fromLive, media, rewriteLiveHtml } from "./media";

describe("live media links", () => {
  it("points WordPress files at the media base and pages at site paths", () => {
    const html =
      '<a href="https://www.vabrato.com/buyers/">x</a><img src="https://www.vabrato.com/wp-content/uploads/a.jpg"><a href="https://vabrato.com">h</a>';
    const out = rewriteLiveHtml(html);
    expect(out).toContain('href="/buyers/"');
    expect(out).toContain(`src="${media("wp-content/uploads/a.jpg")}"`);
    expect(out).toContain('href="/"');
    expect(media("wp-content/uploads/a.jpg")).toMatch(
      /^https:\/\/.+\/wp-content\/uploads\/a\.jpg$/,
    );
  });

  it("maps file URLs and leaves other hosts alone", () => {
    expect(fromLive("https://www.vabrato.com/wp-content/uploads/b.png")).toBe(
      media("wp-content/uploads/b.png"),
    );
    expect(fromLive("https://i.ytimg.com/vi/x/hq.jpg")).toBe("https://i.ytimg.com/vi/x/hq.jpg");
    expect(fromLive(null)).toBeNull();
  });
});
