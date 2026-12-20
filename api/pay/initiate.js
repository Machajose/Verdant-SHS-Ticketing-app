// POST /api/pay/initiate
// New purchase:  { packageType, buyerName, phone, attendees, amount? }
// Pay a balance: { orderReference, phone: <order phone>, amount? }
// The server decides prices and limits. The browser only suggests an amount.
import { isEmail } from "../_lib/mail.js";
import crypto from "node:crypto";
import { EVENT_ID, PACKAGES, DEPARTMENTS, normalizePhone, paymentLimits } from "../_lib/packages.js";
import { getSupabase } from "../_lib/supabase.js";
import { orderSummary } from "../_lib/orders.js";
import { buniConfigured, buniStkPush } from "../_lib/buni.js";

const hits = new Map();
function allowIp(ip) {
  const now = Date.now();
  const list = (hits.get(ip) || []).filter((t) => now - t < 60000);
  list.push(now);
  hits.set(ip, list);
  if (hits.size > 5000) hits.clear();
  return list.length <= 8;
}

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  const useBuni = String(process.env.PAYMENT_PROVIDER || "").toLowerCase() === "buni";
  const authToken = process.env.PAYHERO_AUTH_TOKEN;
  const channelId = Number(process.env.PAYHERO_CHANNEL_ID);
  const callbackSecret = process.env.PAYHERO_CALLBACK_SECRET;
  if (useBuni ? (!buniConfigured() || !callbackSecret) : (!authToken || !channelId || !callbackSecret)) {
    const missing = [
      !authToken && "PAYHERO_AUTH_TOKEN",
      !channelId && "PAYHERO_CHANNEL_ID (missing or not a number)",
      !callbackSecret && "PAYHERO_CALLBACK_SECRET",
    ].filter(Boolean);
    console.error("Payment config missing:", missing.join(", "), "| env:", process.env.VERCEL_ENV);
    return res.status(500).json({ error: "Payments are not configured yet." });
  }

  const body = req.body || {};
  const msisdn = normalizePhone(body.phone);
  if (!msisdn) return res.status(400).json({ error: "Enter a valid Safaricom number, e.g. 0712345678." });

  // Basic abuse limits so nobody can spam M-Pesa prompts at a stranger or flood the database.
  const ip = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() || "unknown";
  if (!allowIp(ip)) return res.status(429).json({ error: "Too many tries. Please wait a minute and try again." });

  try {
    const supabase = getSupabase();
    const tenMin = new Date(Date.now() - 10 * 60 * 1000).toISOString();
    const { data: recentOrders } = await supabase.from("shs_gala_orders").select("id").eq("phone", msisdn).gte("created_at", new Date(Date.now() - 60 * 60 * 1000).toISOString());
    if ((recentOrders?.length || 0) >= 6) return res.status(429).json({ error: "Too many tries for this number. Please wait a while and try again." });
    if (recentOrders?.length) {
      const { count } = await supabase.from("shs_gala_payment_attempts").select("id", { count: "exact", head: true })
        .in("order_id", recentOrders.map((o) => o.id)).gte("created_at", tenMin);
      if ((count || 0) >= 4) return res.status(429).json({ error: "Too many payment prompts for this number. Please wait 10 minutes and try again." });
    }
    const { count: flood } = await supabase.from("shs_gala_payment_attempts").select("id", { count: "exact", head: true }).gte("created_at", new Date(Date.now() - 5 * 60 * 1000).toISOString());
    if ((flood || 0) > 150) return res.status(429).json({ error: "We are very busy right now. Please try again in a few minutes." });

    let order;
    let remaining;
    let buyerName = String(body.buyerName || "").trim();

    if (body.orderReference) {
      // ---- Pay the balance on an existing order ----
      const { data } = await supabase.from("shs_gala_orders").select("*")
        .eq("external_reference", String(body.orderReference).trim().toUpperCase()).maybeSingle();
      if (!data) return res.status(404).json({ error: "We could not find that order." });
      order = data;
      buyerName = order.buyer_name || "Gala guest";
      const summary = await orderSummary(supabase, order);
      if (summary.fullyPaid) return res.status(400).json({ error: "This order is already fully paid." });
      remaining = summary.balance;
    } else {
      // ---- New purchase ----
      const pkg = PACKAGES[body.packageType];
      if (!pkg) return res.status(400).json({ error: "Choose a ticket type." });
      if (buyerName.length < 2 || buyerName.length > 100) return res.status(400).json({ error: "Enter your full name." });
      const buyerEmail = String(body.email || "").trim();
      if (!isEmail(buyerEmail)) return res.status(400).json({ error: "Enter a valid email address. Your ticket will be sent there." });
      const attendees = body.attendees;
      if (!Array.isArray(attendees) || attendees.length !== pkg.guests) {
        return res.status(400).json({ error: `Enter all ${pkg.guests} guest name(s).` });
      }
      const cleanAttendees = [];
      for (const a of attendees) {
        const fullName = String(a?.fullName || "").trim();
        if (fullName.length < 2 || fullName.length > 100) return res.status(400).json({ error: "Each guest needs a full name." });
        if (!DEPARTMENTS.includes(a?.department)) return res.status(400).json({ error: "Each guest needs a department." });
        const gEmail = String(a?.email || "").trim();
        if (gEmail && !isEmail(gEmail)) return res.status(400).json({ error: "One of the guest email addresses is not valid." });
        cleanAttendees.push({ fullName, department: a.department, ...(gEmail ? { email: gEmail } : {}) });
      }
      const early = paymentLimits(pkg.amount);
      const wanted = body.amount === undefined || body.amount === "" ? early.max : Math.round(Number(body.amount));
      if (!Number.isFinite(wanted) || wanted < early.min || wanted > early.max) {
        return res.status(400).json({ error: `Enter an amount between KSh ${early.min} and KSh ${early.max}.` });
      }
      const orderRef = `GALA-${crypto.randomBytes(6).toString("hex").toUpperCase()}`;
      const { data, error } = await supabase.from("shs_gala_orders").insert({
        event_id: EVENT_ID,
        package_type: body.packageType,
        guest_count: pkg.guests,
        amount_due: pkg.amount,
        payment_status: "pending",
        external_reference: orderRef,
        phone: msisdn,
        buyer_name: buyerName,
        email: buyerEmail,
        attendees: cleanAttendees,
      }).select("*").single();
      if (error) {
        console.error("Order insert failed:", error);
        return res.status(500).json({ error: "Could not start your order. Please try again." });
      }
      order = data;
      remaining = pkg.amount;
    }

    // ---- Amount for this payment ----
    const { min, max } = paymentLimits(remaining);
    const requested = body.amount === undefined || body.amount === "" ? max : Math.round(Number(body.amount));
    if (!Number.isFinite(requested) || requested < min || requested > max) {
      return res.status(400).json({ error: `Enter an amount between KSh ${min} and KSh ${max}.` });
    }

    // ---- One attempt per STK push ----
    const attemptRef = `PAY-${crypto.randomBytes(6).toString("hex").toUpperCase()}`;
    const { error: attErr } = await supabase.from("shs_gala_payment_attempts")
      .insert({ order_id: order.id, reference: attemptRef, amount: requested });
    if (attErr) {
      console.error("Attempt insert failed:", attErr);
      return res.status(500).json({ error: "Could not start your payment. Please try again." });
    }

    if (useBuni) {
      const callbackUrl = `https://${req.headers.host}/api/pay/callback?token=${encodeURIComponent(callbackSecret)}&ref=${attemptRef}`;
      let result;
      try { result = await buniStkPush({ phone: msisdn, amount: requested, reference: attemptRef, callbackUrl }); }
      catch (e) { console.error("Buni request error:", e.message); result = { ok: false, status: 0, data: {} }; }
      console.log("Buni initiate response:", result.status, JSON.stringify(result.data));
      if (!result.ok) {
        await supabase.from("shs_gala_payment_attempts").update({ status: "failed" }).eq("reference", attemptRef);
        return res.status(502).json({ error: "The M-Pesa request was not accepted. Please try again." });
      }
      return res.status(200).json({ success: true, orderReference: order.external_reference, attemptReference: attemptRef, amount: requested });
    }

    const response = await fetch("https://backend.payhero.co.ke/api/v2/payments", {
      method: "POST",
      headers: { Authorization: `Basic ${authToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        amount: requested,
        phone_number: msisdn,
        channel_id: channelId,
        provider: "m-pesa",
        external_reference: attemptRef,
        customer_name: buyerName,
        callback_url: `https://${req.headers.host}/api/pay/callback?token=${encodeURIComponent(callbackSecret)}`,
      }),
    });
    const data = await response.json().catch(() => ({}));
    console.log("PayHero initiate response:", response.status, JSON.stringify(data));
    if (!response.ok) {
      await supabase.from("shs_gala_payment_attempts").update({ status: "failed" }).eq("reference", attemptRef);
      return res.status(502).json({ error: "The M-Pesa request was not accepted. Please try again." });
    }
    return res.status(200).json({ success: true, orderReference: order.external_reference, attemptReference: attemptRef, amount: requested });
  } catch (err) {
    console.error("Initiate fatal error:", err);
    return res.status(500).json({ error: "Payment initiation failed. Please try again." });
  }
}
