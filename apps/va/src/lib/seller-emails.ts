import type { Deal } from "@vabrato/db";
import { buildSellerNotificationRows, fmtLong, todayISO, type Schedule } from "@vabrato/lib";
import type { supabaseServer } from "@/lib/supabase-server";

type Client = Awaited<ReturnType<typeof supabaseServer>>;

/**
 * Replaces a seller's still-scheduled emails for a deal with ones dated from
 * `schedule` (future sends only). Used when a seller is given access and when
 * the deal's dates change, so a closing reminder never goes out on an old date.
 */
export async function queueSellerEmails(
  supabase: Client,
  deal: Pick<Deal, "id" | "address" | "seller_name">,
  sellerIds: string[],
  schedule: Schedule,
): Promise<{ error: string | null }> {
  if (!sellerIds.length) return { error: null };
  const merge = {
    address: deal.address,
    sellerName: deal.seller_name ?? "",
    coe: fmtLong(schedule.timeline.coe),
    ...(schedule.timeline.rentBackEnd ? { rentBackEnd: fmtLong(schedule.timeline.rentBackEnd) } : {}),
  };
  const rows = buildSellerNotificationRows(schedule, merge, todayISO());
  for (const sellerId of sellerIds) {
    const { error: delError } = await supabase.from("notifications").delete().eq("deal_id", deal.id).eq("recipient_profile_id", sellerId).eq("status", "scheduled");
    if (delError) return { error: delError.message };
    if (rows.length) {
      const { error } = await supabase.from("notifications").insert(rows.map((r) => ({ ...r, deal_id: deal.id, recipient_profile_id: sellerId })));
      if (error) return { error: error.message };
    }
  }
  return { error: null };
}
