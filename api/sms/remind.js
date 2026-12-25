// POST /api/sms/remind   Authorization: Bearer <admin session token>
// { dryRun: true }  -> who would be texted and the sample message
// { dryRun: false } -> sends one reminder to every order that has paid something but still owes a balance
import { getSupabase } from "../_lib/supabase.js";
import { orderSummary } from "../_lib/orders.js";
import { sendSms, smsConfigured } from "../_lib/sms.js";

const TEMPLATE = "Hi {name}, we can't wait to celebrate with you at Gala Night on 19 March! Your ticket has KSh {balance} left to complete. Pay anytime at shs-tickets.vercel.app/my-pass with ref {ref}. See you there!";
const fill = (t, o) => t.replace("{name}", o.name).replace("{balance}", o.balance.toLocaleString("en-KE")).replace("{ref}", o.ref);

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  try {
    const supabase = getSupabase();
    const token = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
    const { data: u } = token ? await supabase.auth.getUser(token) : { data: null };
    if (!u?.user) return res.status(401).json({ error: "Please sign in again." });
    const { data: org, error: orgErr } = await supabase.from("shs_gala_organizers").select("role").eq("user_id", u.user.id).maybeSingle();
    if (orgErr) console.error("Organizer lookup failed:", orgErr);
    if (!org || org.role === "door-staff") return res.status(403).json({ error: "You are not allowed to send reminders." });

    // Reminder for one guest: { passId }
    if (req.body?.passId) {
      if (!smsConfigured()) return res.status(500).json({ error: "SMS is not configured yet (AT_USERNAME / AT_API_KEY)." });
      const { data: pass } = await supabase.from("shs_gala_individual_passes").select("order_id,full_name,phone").eq("id", String(req.body.passId)).maybeSingle();
      if (!pass?.order_id) return res.status(404).json({ error: "This pass has no online order to remind about." });
      const { data: order } = await supabase.from("shs_gala_orders").select("*").eq("id", pass.order_id).maybeSingle();
      if (!order) return res.status(404).json({ error: "Order not found." });
      const s = await orderSummary(supabase, order);
      if (s.balance <= 0) return res.status(400).json({ error: "This order is already fully paid." });
      const phone = order.phone || pass.phone;
      if (!phone) return res.status(400).json({ error: "No phone number on this order." });
      const out = await sendSms([phone], fill(TEMPLATE, { name: String(order.buyer_name || pass.full_name || "there").split(" ")[0], balance: s.balance, ref: order.external_reference }));
      if (!out.some((r) => /success/i.test(String(r.status)))) return res.status(502).json({ error: "The SMS was not accepted. Check your Africa's Talking credit." });
      return res.status(200).json({ sent: 1 });
    }

    const dryRun = req.body?.dryRun !== false;
    if (!dryRun && !smsConfigured()) return res.status(500).json({ error: "SMS is not configured yet (AT_USERNAME / AT_API_KEY)." });

    const { data: orders } = await supabase.from("shs_gala_orders").select("*").neq("payment_status", "paid").not("phone", "is", null);
    const targets = [];
    for (const o of orders || []) {
      const s = await orderSummary(supabase, o);
      if (s.paid > 0 && s.balance > 0) targets.push({ phone: o.phone, message: fill(TEMPLATE, { name: String(o.buyer_name || "there").split(" ")[0], balance: s.balance, ref: o.external_reference }) });
    }
    if (dryRun) return res.status(200).json({ count: targets.length, sample: targets[0]?.message || null });

    let sent = 0, failed = 0;
    for (const t of targets) {
      try {
        const out = await sendSms([t.phone], t.message);
        const ok = out.some((r) => /success/i.test(String(r.status)));
        ok ? sent++ : failed++;
      } catch (e) { console.error("SMS error:", e.message); failed++; }
    }
    console.log("Reminders:", JSON.stringify({ sent, failed }));
    return res.status(200).json({ count: targets.length, sent, failed });
  } catch (err) {
    console.error("Reminder error:", err);
    return res.status(500).json({ error: "Could not send reminders." });
  }
}
