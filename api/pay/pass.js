// GET /api/pay/pass?token=<qr_token> -> one pass, for the ticket page that email links open
import { getSupabase } from "../_lib/supabase.js";
import { PACKAGES } from "../_lib/packages.js";

export default async function handler(req, res) {
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });
  const token = String(req.query?.token || "");
  if (!/^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/.test(token)) return res.status(404).json({ error: "Ticket not found." });
  try {
    const supabase = getSupabase();
    const { data: p } = await supabase.from("shs_gala_individual_passes")
      .select("ticket_code,full_name,department,package_type,payment_status,qr_token").eq("qr_token", token).maybeSingle();
    if (!p) return res.status(404).json({ error: "Ticket not found." });
    res.setHeader("Cache-Control", "no-store");
    return res.status(200).json({
      token: p.qr_token, ticketId: p.ticket_code, fullName: p.full_name, department: p.department,
      ticketType: PACKAGES[p.package_type]?.label || "Single", guestCount: 1, payment_status: p.payment_status,
    });
  } catch (err) {
    console.error("Pass lookup error:", err);
    return res.status(500).json({ error: "Could not load the ticket." });
  }
}
