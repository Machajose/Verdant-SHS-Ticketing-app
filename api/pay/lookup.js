// POST /api/pay/lookup { reference, phone } -> order totals, passes and QR tokens for the verified buyer
import { getSupabase } from "../_lib/supabase.js";
import { normalizePhone } from "../_lib/packages.js";
import { orderSummary } from "../_lib/orders.js";

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  const reference = String(req.body?.reference || "").trim().toUpperCase();
  const phone = normalizePhone(req.body?.phone);
  const notFound = () => res.status(404).json({ error: "No order matches that reference and phone number." });
  if (!/^GALA-[A-F0-9]{12}$/.test(reference) || !phone) return notFound();
  try {
    const supabase = getSupabase();
    const { data: order } = await supabase.from("shs_gala_orders").select("*").eq("external_reference", reference).maybeSingle();
    if (!order || normalizePhone(order.phone) !== phone) return notFound();
    res.setHeader("Cache-Control", "no-store");
    return res.status(200).json({ orderReference: reference, buyerName: order.buyer_name, ...(await orderSummary(supabase, order, { withQr: true })) });
  } catch (err) {
    console.error("Lookup error:", err);
    return res.status(500).json({ error: "Could not look that up" });
  }
}
