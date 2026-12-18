// POST /api/pay/initiate
// Body: { packageType, buyerName, phone, attendees: [{fullName, department}] }
// The server decides the price. The browser never sends an amount.
import crypto from "node:crypto";
import { EVENT_ID, PACKAGES, DEPARTMENTS, normalizePhone } from "../_lib/packages.js";
import { getSupabase } from "../_lib/supabase.js";

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  const authToken = process.env.PAYHERO_AUTH_TOKEN;
  const channelId = Number(process.env.PAYHERO_CHANNEL_ID);
  const callbackSecret = process.env.PAYHERO_CALLBACK_SECRET;
  if (!authToken || !channelId || !callbackSecret) {
    const missing = [
      !authToken && "PAYHERO_AUTH_TOKEN",
      !channelId && "PAYHERO_CHANNEL_ID (missing or not a number)",
      !callbackSecret && "PAYHERO_CALLBACK_SECRET",
    ].filter(Boolean);
    console.error("Payment config missing:", missing.join(", "), "| env:", process.env.VERCEL_ENV);
    return res.status(500).json({ error: "Payments are not configured yet." });
  }

  const { packageType, buyerName, phone, attendees } = req.body || {};
  const pkg = PACKAGES[packageType];
  if (!pkg) return res.status(400).json({ error: "Choose a ticket type." });

  const name = String(buyerName || "").trim();
  if (name.length < 2 || name.length > 100) return res.status(400).json({ error: "Enter your full name." });

  const msisdn = normalizePhone(phone);
  if (!msisdn) return res.status(400).json({ error: "Enter a valid Safaricom number, e.g. 0712345678." });

  if (!Array.isArray(attendees) || attendees.length !== pkg.guests) {
    return res.status(400).json({ error: `Enter all ${pkg.guests} guest name(s).` });
  }
  const cleanAttendees = [];
  for (const a of attendees) {
    const fullName = String(a?.fullName || "").trim();
    if (fullName.length < 2 || fullName.length > 100) return res.status(400).json({ error: "Each guest needs a full name." });
    if (!DEPARTMENTS.includes(a?.department)) return res.status(400).json({ error: "Each guest needs a department." });
    cleanAttendees.push({ fullName, department: a.department });
  }

  const reference = `GALA-${crypto.randomBytes(6).toString("hex").toUpperCase()}`;

  try {
    const supabase = getSupabase();
    const { error: orderErr } = await supabase.from("shs_gala_orders").insert({
      event_id: EVENT_ID,
      package_type: packageType,
      guest_count: pkg.guests,
      amount_due: pkg.amount,
      payment_status: "pending",
      external_reference: reference,
      phone: msisdn,
      buyer_name: name,
      attendees: cleanAttendees,
    });
    if (orderErr) {
      console.error("Order insert failed:", orderErr);
      return res.status(500).json({ error: "Could not start your order. Please try again." });
    }

    const response = await fetch("https://backend.payhero.co.ke/api/v2/payments", {
      method: "POST",
      headers: { Authorization: `Basic ${authToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        amount: pkg.amount,
        phone_number: msisdn,
        channel_id: channelId,
        provider: "m-pesa",
        external_reference: reference,
        customer_name: name,
        callback_url: `https://${req.headers.host}/api/pay/callback?token=${encodeURIComponent(callbackSecret)}`,
      }),
    });
    const data = await response.json().catch(() => ({}));
    console.log("PayHero initiate response:", response.status, JSON.stringify(data));

    if (!response.ok) {
      return res.status(502).json({ error: "The M-Pesa request was not accepted. Please try again." });
    }
    return res.status(200).json({ success: true, reference, amount: pkg.amount });
  } catch (err) {
    console.error("Initiate fatal error:", err);
    return res.status(500).json({ error: "Payment initiation failed. Please try again." });
  }
}
