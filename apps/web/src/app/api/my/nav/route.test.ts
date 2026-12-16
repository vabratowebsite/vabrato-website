import { beforeEach, describe, expect, it, vi } from "vitest";

const getMember = vi.fn();
vi.mock("@/member/session", () => ({ getMember: () => getMember() }));
const { GET } = await import("./route");

const member = (role: string, onboarded = true, unread = 0) => ({
  profile: { id: "u1", role, onboarded_at: onboarded ? "2026-01-01" : null },
  supabase: { from: () => ({ select: () => ({ eq: () => ({ neq: () => ({ is: () => Promise.resolve({ count: unread }) }) }) }) }) },
});

describe("GET /api/my/nav", () => {
  beforeEach(() => getMember.mockReset());
  it("refuses a signed-out caller and is never cached", async () => {
    getMember.mockResolvedValue(null);
    const res = await GET();
    expect(res.status).toBe(401);
    expect(res.headers.get("cache-control")).toBe("private, no-store");
  });
  it("returns the role and the unread count for a member", async () => {
    getMember.mockResolvedValue(member("buyer", true, 2));
    const res = await GET();
    expect(await res.json()).toEqual({ role: "buyer", unreadMessages: 2 });
    expect(res.headers.get("cache-control")).toBe("private, no-store");
  });
  it("counts 0 when the unread count cannot be read", async () => {
    const m = member("seller");
    m.supabase = { from: () => ({ select: () => ({ eq: () => ({ neq: () => ({ is: () => Promise.resolve({ count: null as unknown as number }) }) }) }) }) };
    getMember.mockResolvedValue(m);
    expect(await (await GET()).json()).toEqual({ role: "seller", unreadMessages: 0 });
  });
  it("sends nothing about the person beyond their role and the count", async () => {
    getMember.mockResolvedValue(member("both", true, 1));
    expect(Object.keys(await (await GET()).json()).sort()).toEqual(["role", "unreadMessages"]);
  });
  it("returns no role for staff and for a member who has not finished joining", async () => {
    getMember.mockResolvedValue(member("agent"));
    expect(await (await GET()).json()).toEqual({ role: null });
    getMember.mockResolvedValue(member("buyer", false));
    expect(await (await GET()).json()).toEqual({ role: null });
  });
});
