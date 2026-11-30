import { describe, expect, it } from "vitest";
import { addableStaff, roleLabel, teamErrorMessage } from "./deal-team";

const people = [
  { id: "1", full_name: "Avery Admin", email: "a@example.test", role: "admin" },
  { id: "2", full_name: "Vera VA", email: "v@example.test", role: "va" },
  { id: "3", full_name: null, email: "t@example.test", role: "tc" },
  { id: "4", full_name: "Ana Agent", email: "g@example.test", role: "agent" },
  { id: "5", full_name: "Sam Seller", email: "s@example.test", role: "seller" },
  { id: "6", full_name: "Bo Buyer", email: "b@example.test", role: "buyer" },
];

describe("addableStaff", () => {
  it("offers agents, VAs and TCs, never admins or members, sorted by name", () => {
    expect(addableStaff(people, new Set())).toEqual([
      { id: "4", name: "Ana Agent", role: "agent" },
      { id: "3", name: "t@example.test", role: "tc" },
      { id: "2", name: "Vera VA", role: "va" },
    ]);
  });

  it("leaves out people already on the deal (including its agent)", () => {
    expect(addableStaff(people, new Set(["2", "4"])).map((p) => p.id)).toEqual(["3"]);
  });
});

describe("teamErrorMessage", () => {
  it("turns database refusals into plain words", () => {
    expect(teamErrorMessage("not_allowed")).toMatch(/admin or this deal's agent/);
    expect(teamErrorMessage("ERROR: already_on_deal")).toBe("They're already on this deal.");
    expect(teamErrorMessage("has_every_deal")).toMatch(/every deal/);
    expect(teamErrorMessage("something else")).toBe("Something went wrong. Try again.");
    expect(teamErrorMessage(null)).toBe("Something went wrong. Try again.");
  });
});

describe("roleLabel", () => {
  it("labels staff and deal roles", () => {
    expect(roleLabel("va")).toBe("VA");
    expect(roleLabel("tc")).toBe("TC");
    expect(roleLabel("agent")).toBe("Agent");
  });
});
