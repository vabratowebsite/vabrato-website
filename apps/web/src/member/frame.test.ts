import { describe, expect, it } from "vitest";
import { memberFrame } from "./frame";

const base = { opts: {}, unseenAlerts: 0, name: "Jordan Lee", email: "jordan@example.test" } as const;

describe("memberFrame", () => {
  it("marks the Saved item and the Searches section on /my/searches", () => {
    const f = memberFrame({ ...base, role: "buyer", current: "searches" });
    expect(f.primary.filter((i) => i.current).map((i) => i.key)).toEqual(["saved"]);
    expect(f.sections.filter((i) => i.current).map((i) => i.href)).toEqual(["/my/searches"]);
    expect(f.homeHref).toBe("/my/buyer");
  });
  it("on the alerts page no primary item is current and the bell is", () => {
    const f = memberFrame({ ...base, role: "buyer", current: "alerts", unseenAlerts: 3 });
    expect(f.primary.some((i) => i.current)).toBe(false);
    expect(f.bell).toEqual({ href: "/my/alerts", unseen: 3, current: true });
  });
  it("gives sellers no bell and sends them home to My sale", () => {
    const f = memberFrame({ ...base, role: "seller", current: "seller" });
    expect(f.bell).toBeNull();
    expect(f.homeHref).toBe("/my/seller");
  });
  it("shows the AI Assistant only while the assistant is on", () => {
    expect(memberFrame({ ...base, role: "buyer", current: "buyer" }).askVabrato).toBeNull();
    expect(memberFrame({ ...base, role: "buyer", current: "assistant", opts: { assistant: true } }).askVabrato).toEqual({ href: "/my/assistant", current: true });
  });
  it("names the avatar link and falls back to the email", () => {
    expect(memberFrame({ ...base, role: "buyer", current: "account" }).avatar).toEqual({ href: "/my/account", initials: "JL", label: "Account and alerts, signed in as Jordan Lee", current: true });
    expect(memberFrame({ ...base, name: "", role: "buyer", current: "buyer" }).avatar.label).toBe("Account and alerts, signed in as jordan@example.test");
  });
  it("clears the unread badge while Messages is open", () => {
    const f = memberFrame({ ...base, role: "seller", current: "messages", opts: { unreadMessages: 4 } });
    expect(f.primary.find((i) => i.key === "messages")).not.toHaveProperty("count");
  });
});
