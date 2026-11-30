// Deal team (0047): which staff can be added to a deal, and what each refusal
// from add_deal_staff / remove_deal_staff means in plain words.

export type StaffRole = "admin" | "agent" | "va" | "tc";

export interface StaffOption {
  id: string;
  name: string;
  role: StaffRole;
}

const ROLE_LABELS: Record<StaffRole, string> = { admin: "Admin", agent: "Agent", va: "VA", tc: "TC" };
const MEMBER_LABELS: Record<string, string> = { agent: "Agent", va: "VA", tc: "TC" };

export const roleLabel = (role: string) => ROLE_LABELS[role as StaffRole] ?? MEMBER_LABELS[role] ?? role;

/** Agents, VAs and TCs not already on the deal. Admins have every deal, so they're never offered. */
export function addableStaff(
  staff: { id: string; full_name: string | null; email: string | null; role: string }[],
  onDeal: Set<string>,
): StaffOption[] {
  return staff
    .filter((p) => (p.role === "agent" || p.role === "va" || p.role === "tc") && !onDeal.has(p.id))
    .map((p) => ({ id: p.id, name: p.full_name?.trim() || p.email || "Staff member", role: p.role as StaffRole }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

const MESSAGES: Record<string, string> = {
  not_allowed: "Only an admin or this deal's agent can change who's on the deal.",
  not_staff: "Only agents, VAs and TCs can be added here. Use Seller access for the seller.",
  has_every_deal: "Admins can already open every deal.",
  already_on_deal: "They're already on this deal.",
  not_on_deal: "They're not on this deal any more.",
};

export function teamErrorMessage(message: string | undefined | null): string {
  if (!message) return "Something went wrong. Try again.";
  const key = Object.keys(MESSAGES).find((k) => message.includes(k));
  return key ? MESSAGES[key]! : "Something went wrong. Try again.";
}
