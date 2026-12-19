// POST /api/sms/remind   Authorization: Bearer <admin session token>
// { dryRun: true }  -> who would be texted and the sample message
// { dryRun: false } -> sends one reminder to every order that has paid something but still owes a balance
import { getSupabase } from "../_lib/supabase.js";
import { orderSummary } from "../_lib/orders.js";
import { sendSms, smsConfigured } from "../_lib/sms.js";

const TEMPLATE = "Hello {name}, your SHS Gala Night ticket has a balance of KSh {balance}. Pay at shs-tickets.vercel.app/my-pass with ref {ref}. Fri 19 Mar 2027, Stanley Havens Hotel.";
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
