import { describe, expect, it, vi } from "vitest";
import { fitLogHeight, nearBottom, newestFirstToChat, startLiveRefresh } from "./live";

const fakeDoc = () => Object.assign(new EventTarget(), { visibilityState: "visible" });

describe("live chat helpers (redesign stage 5)", () => {
  it("refreshes on a timer only while the page is in view, and when the member comes back", () => {
    vi.useFakeTimers();
    const doc = fakeDoc(),
      win = new EventTarget(),
      refresh = vi.fn();
    const stop = startLiveRefresh(refresh, {
      every: 30_000,
      doc,
      win,
      setInterval,
      clearInterval,
      now: Date.now,
    });
    vi.advanceTimersByTime(30_000);
    expect(refresh).toHaveBeenCalledTimes(1);
    doc.visibilityState = "hidden";
    vi.advanceTimersByTime(60_000);
    expect(refresh).toHaveBeenCalledTimes(1);
    doc.visibilityState = "visible";
    doc.dispatchEvent(new Event("visibilitychange"));
    win.dispatchEvent(new Event("focus")); // the same return: one refresh, not two
    expect(refresh).toHaveBeenCalledTimes(2);
    vi.advanceTimersByTime(5_000);
    win.dispatchEvent(new Event("focus"));
    expect(refresh).toHaveBeenCalledTimes(3);
    stop();
    vi.advanceTimersByTime(90_000);
    win.dispatchEvent(new Event("focus"));
    expect(refresh).toHaveBeenCalledTimes(3);
    vi.useRealTimers();
  });
  it("calls the browser's timer functions on their own, as browsers require", () => {
    // window.setInterval called as env.setInterval(...) throws "Illegal invocation" in a browser.
    const strict = <F extends (...a: never[]) => unknown>(f: F) =>
      function (this: unknown, ...a: Parameters<F>) {
        if (this !== undefined && this !== globalThis) throw new TypeError("Illegal invocation");
        return f(...a);
      } as unknown as F;
    const stop = startLiveRefresh(() => {}, { every: 30_000, doc: fakeDoc(), win: new EventTarget(), setInterval: strict(setInterval), clearInterval: strict(clearInterval) });
    expect(() => stop()).not.toThrow();
  });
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
