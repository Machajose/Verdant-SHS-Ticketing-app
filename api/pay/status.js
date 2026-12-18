// GET /api/pay/status?reference=GALA-XXXX  -> { status: "pending" | "paid" }
import { getSupabase } from "../_lib/supabase.js";

export default async function handler(req, res) {
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });
  const reference = String(req.query?.reference || "");
  if (!/^GALA-[A-F0-9]{12}$/.test(reference)) return res.status(400).json({ error: "Bad reference" });

  try {
    const supabase = getSupabase();
    const { data: order } = await supabase
      .from("shs_gala_orders")
      .select("id,payment_status")
      .eq("external_reference", reference)
      .maybeSingle();
    if (!order) return res.status(404).json({ error: "Not found" });

    let codes = [];
    if (order.payment_status === "paid") {
      const { data: passes } = await supabase
        .from("shs_gala_individual_passes")
        .select("ticket_code,full_name")
        .eq("order_id", order.id);
      codes = passes || [];
    }
    res.setHeader("Cache-Control", "no-store");
    return res.status(200).json({ status: order.payment_status, passes: codes });
  } catch (err) {
    console.error("Status error:", err);
    return res.status(500).json({ error: "Could not check status" });
  }
}
