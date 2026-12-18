// GET /api/pay/status?reference=PAY-XXXX -> attempt state plus order totals (polled by the page)
import { getSupabase } from "../_lib/supabase.js";
import { orderSummary } from "../_lib/orders.js";

export default async function handler(req, res) {
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });
  const reference = String(req.query?.reference || "");
  if (!/^PAY-[A-F0-9]{12}$/.test(reference)) return res.status(400).json({ error: "Bad reference" });
  try {
    const supabase = getSupabase();
    const { data: attempt } = await supabase.from("shs_gala_payment_attempts")
      .select("status,order_id").eq("reference", reference).maybeSingle();
    if (!attempt) return res.status(404).json({ error: "Not found" });
    res.setHeader("Cache-Control", "no-store");
    if (attempt.status !== "success") return res.status(200).json({ status: attempt.status });
    const { data: order } = await supabase.from("shs_gala_orders").select("*").eq("id", attempt.order_id).single();
    return res.status(200).json({ status: "success", summary: await orderSummary(supabase, order) });
  } catch (err) {
    console.error("Status error:", err);
    return res.status(500).json({ error: "Could not check status" });
  }
}
