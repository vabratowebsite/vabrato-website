import { describe, expect, it, vi } from "vitest";
import { loadChat } from "./messages";

// A stand-in for the member's Supabase client: records the read and the "mark read" call.
function fakeDb(rows: { id: number; sender_id: string; body: string; created_at: string; read_at: string | null }[]) {
  const calls: string[] = [];
  const rpc = vi.fn(async () => ({ error: null }));
  const q = {
    select: (cols: string) => (calls.push(`select ${cols}`), q),
    eq: (c: string, v: string) => (calls.push(`eq ${c}=${v}`), q),
    order: (c: string, o: { ascending: boolean }) => (calls.push(`order ${c} ${o.ascending ? "asc" : "desc"}`), q),
    limit: (n: number) => (calls.push(`limit ${n}`), Promise.resolve({ data: rows, error: null })),
  };
  return { db: { from: (t: string) => (calls.push(`from ${t}`), q), rpc } as never, calls, rpc };
}
const msg = (id: number, from: "me" | "team", at: string, read = true) => ({ id, sender_id: from === "me" ? "m1" : "a1", body: `Made-up ${id}`, created_at: at, read_at: read ? at : null });

describe("loadChat (redesign stage 5)", () => {
  it("reads the member's newest 200 and shows them oldest first, as the member sees them", async () => {
    const { db, calls } = fakeDb([msg(3, "me", "2026-12-15T16:00:00Z"), msg(2, "team", "2026-12-14T20:00:00Z"), msg(1, "me", "2026-12-14T19:00:00Z")]);
    const chat = await loadChat(db, "m1");
    expect(calls).toEqual(["from messages", "select id, sender_id, body, created_at, read_at", "eq member_id=m1", "order created_at desc", "limit 200"]);
    expect(chat).toEqual([
      { id: 1, mine: true, body: "Made-up 1", at: "2026-12-14T19:00:00Z" },
      { id: 2, mine: false, body: "Made-up 2", at: "2026-12-14T20:00:00Z" },
      { id: 3, mine: true, body: "Made-up 3", at: "2026-12-15T16:00:00Z" },
    ]);
  });
  it("marks messages read only when one from the team is unread", async () => {
    const quiet = fakeDb([msg(2, "team", "2026-12-14T20:00:00Z"), msg(1, "me", "2026-12-14T19:00:00Z", false)]);
    await loadChat(quiet.db, "m1");
    expect(quiet.rpc).not.toHaveBeenCalled(); // the member's own unread message does not count
    const fresh = fakeDb([msg(2, "team", "2026-12-14T20:00:00Z", false)]);
    await loadChat(fresh.db, "m1");
    expect(fresh.rpc).toHaveBeenCalledWith("mark_messages_read", { p_member: "m1" });
  });
});
