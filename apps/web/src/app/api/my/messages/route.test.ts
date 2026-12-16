import { beforeEach, describe, expect, it, vi } from "vitest";

const getMember = vi.fn();
const loadChat = vi.fn();
vi.mock("@/member/session", () => ({ getMember: () => getMember() }));
vi.mock("@/member/messages", () => ({ loadChat: (...a: unknown[]) => loadChat(...a) }));
const { GET } = await import("./route");

const member = (role: string, onboarded = true) => ({ profile: { id: "m1", role, onboarded_at: onboarded ? "2026-01-01" : null }, supabase: {} });

describe("GET /api/my/messages (redesign stage 5)", () => {
  beforeEach(() => {
    getMember.mockReset();
    loadChat.mockReset();
  });
  it("refuses a signed-out caller and is never cached", async () => {
    getMember.mockResolvedValue(null);
    const res = await GET();
    expect(res.status).toBe(401);
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    expect(loadChat).not.toHaveBeenCalled();
  });
  it("returns the member's own conversation, as the page shows it", async () => {
    getMember.mockResolvedValue(member("seller"));
    loadChat.mockResolvedValue([{ id: 1, mine: false, body: "Made-up", at: "2026-12-16T00:00:00Z" }]);
    const res = await GET();
    expect(loadChat).toHaveBeenCalledWith({}, "m1");
    expect(await res.json()).toEqual({ messages: [{ id: 1, mine: false, body: "Made-up", at: "2026-12-16T00:00:00Z" }] });
    expect(res.headers.get("cache-control")).toBe("private, no-store");
  });
  it("is for members who have finished joining only", async () => {
    getMember.mockResolvedValue(member("agent"));
    expect((await GET()).status).toBe(403);
    getMember.mockResolvedValue(member("buyer", false));
    expect((await GET()).status).toBe(403);
    expect(loadChat).not.toHaveBeenCalled();
  });
});
