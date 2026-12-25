// POST /api/pay/callback?token=SECRET  (PayHero calls this after each STK push)
import crypto from "node:crypto";
import { PACKAGES, DEPARTMENTS } from "../_lib/packages.js";
import { getSupabase } from "../_lib/supabase.js";
import { sendPassEmails, sendReceiptEmail } from "../_lib/mail.js";

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  const expected = process.env.PAYHERO_CALLBACK_SECRET || "";
  const given = String(req.query?.token || "");
  const a = Buffer.from(given), b = Buffer.from(expected);
  if (!expected || a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  // From here on always answer 200 so PayHero does not keep retrying.
  try {
    const body = req.body || {};
    console.log("PayHero callback body:", JSON.stringify(body));
    // Buni (Safaricom style): { Body: { stkCallback: { ResultCode, CallbackMetadata: { Item: [...] } } } }
    const stk = body.Body?.stkCallback || body.stkCallback || null;
    const md = {};
    for (const it of stk?.CallbackMetadata?.Item || []) md[it.Name] = it.Value;
    const payload = stk
      ? { ResultCode: stk.ResultCode, Amount: md.Amount, MpesaReceiptNumber: md.MpesaReceiptNumber, external_reference: String(req.query?.ref || "") }
      : (body.response || body);

    const ref = payload.external_reference || payload.ExternalReference || payload.reference || body.external_reference || body.reference;
    const resultCode = payload.result_code ?? payload.ResultCode ?? payload.status_code ?? null;
    const receipt = payload.mpesa_receipt_number || payload.MpesaReceiptNumber || payload.mpesa_code || payload.transaction_code || null;
    const paidAmount = Number(payload.amount ?? payload.Amount ?? payload.trans_amount ?? 0);
    const isSuccess = !!stk && Number(stk.ResultCode) === 0 ||
      (resultCode !== null && Number(resultCode) === 0) ||
      String(payload.status || "").toLowerCase() === "success" ||
      String(body.status || "").toLowerCase() === "success";

    console.log("Callback parsed:", JSON.stringify({ ref, resultCode, receipt, paidAmount, isSuccess }));
    if (!ref) return res.status(200).json({ received: true, ignored: "no_reference" });

    const supabase = getSupabase();
    const { data: attempt } = await supabase.from("shs_gala_payment_attempts").select("*").eq("reference", ref).maybeSingle();
    if (!attempt) return res.status(200).json({ received: true, ignored: "attempt_not_found" });
    if (attempt.status === "success") return res.status(200).json({ received: true, ignored: "already_processed" });

    if (!isSuccess) {
      await supabase.from("shs_gala_payment_attempts").update({ status: "failed" }).eq("id", attempt.id);
      return res.status(200).json({ received: true, status: "failed" });
    }

    const code = String(receipt || "").trim().toUpperCase();
    if (!/^[A-Z0-9]{10}$/.test(code) || /^(.)\1{9}$/.test(code)) {
      console.error("Missing or invalid M-Pesa receipt:", receipt);
      return res.status(200).json({ received: true, error: "invalid_receipt" });
    }
    if (!(paidAmount >= Number(attempt.amount))) {
      console.error("Amount mismatch:", paidAmount, "expected", attempt.amount);
      return res.status(200).json({ received: true, error: "amount_mismatch" });
    }

    const { data: order } = await supabase.from("shs_gala_orders").select("*").eq("id", attempt.order_id).single();
    const meta = PACKAGES[order.package_type];
    if (!meta) return res.status(200).json({ received: true, error: "unknown_package" });

    // Record the payment. The unique M-Pesa code index blocks duplicates.
    const { error: payErr } = await supabase.from("shs_gala_payments")
      .insert({ order_id: order.id, mpesa_code: code, amount: paidAmount, recorded_by: null });
    if (payErr) {
      if (payErr.code === "23505") {
        await supabase.from("shs_gala_payment_attempts").update({ status: "success" }).eq("id", attempt.id);
        return res.status(200).json({ received: true, ignored: "duplicate_receipt" });
      }
      console.error("Payment insert error:", payErr);
      return res.status(200).json({ received: true, error: "payment_insert" });
    }
    await supabase.from("shs_gala_payment_attempts").update({ status: "success" }).eq("id", attempt.id);

    // Totals after this payment
    const { data: pays } = await supabase.from("shs_gala_payments").select("amount").eq("order_id", order.id);
    const total = (pays || []).reduce((n, p) => n + Number(p.amount || 0), 0);
    const fullyPaid = total >= Number(order.amount_due);
    const passStatus = fullyPaid ? "paid" : "pending";

    if (fullyPaid) await supabase.from("shs_gala_orders").update({ payment_status: "paid" }).eq("id", order.id);

    // Passes are created on the first payment (pending) and flip to paid when the balance is cleared.
    const { data: existing } = await supabase.from("shs_gala_individual_passes").select("id").eq("order_id", order.id);
    if (!existing || existing.length === 0) {
      const rawAttendees =
        Array.isArray(order.attendees) && order.attendees.length === meta.guests
          ? order.attendees
          : Array.from({ length: meta.guests }, (_, i) => ({
              fullName: meta.guests > 1 ? `${order.buyer_name || "Gala"} (Guest ${i + 1})` : order.buyer_name || "Gala Guest",
              department: DEPARTMENTS[0],
            }));
      const passes = rawAttendees.map((at, i) => {
        const name = String(at?.fullName || "").trim();
        return {
          order_id: order.id,
          event_id: order.event_id,
          full_name: name.length >= 2 ? name : `Guest ${i + 1}`,
          phone: order.phone || null,
          department: DEPARTMENTS.includes(at?.department) ? at.department : DEPARTMENTS[0],
          package_type: order.package_type,
          guest_count: 1,
          payment_status: passStatus,
          status: "Not checked in",
          price_paid: Math.round(meta.amount / meta.guests),
          currency: "KES",
          issued_by: null,
        };
      });
      const { error: passErr } = await supabase.from("shs_gala_individual_passes").insert(passes);
      if (passErr) {
        console.error("Pass insert error:", passErr);
        return res.status(200).json({ received: true, warning: "passes_failed" });
      }
    } else if (fullyPaid) {
      const { error: updErr } = await supabase.from("shs_gala_individual_passes").update({ payment_status: "paid" }).eq("order_id", order.id);
      if (updErr) console.error("Pass update error:", updErr);
    }

    // Email the tickets once, when this payment is the one that completes the order.
    if (fullyPaid && order.payment_status !== "paid") {
      try {
        const { data: ready } = await supabase.from("shs_gala_individual_passes")
          .select("ticket_code,full_name,qr_token").eq("order_id", order.id).order("ticket_code");
        if (ready?.length) await sendPassEmails(order, ready);
      } catch (mailErr) { console.error("Ticket email error:", mailErr); }
    }

    console.log("Payment recorded:", JSON.stringify({ order: order.external_reference, total, fullyPaid, hasEmail: !!order.email }));
    // Part payment: send a receipt with the balance.
    if (!fullyPaid) {
      try { await sendReceiptEmail(order, { amount: paidAmount, paid: total, due: order.amount_due, code }); }
      catch (mailErr) { console.error("Receipt email error:", mailErr); }
    }

    return res.status(200).json({ received: true, status: "processed", total, fullyPaid });
  } catch (err) {
    console.error("Callback fatal error:", err);
    return res.status(200).json({ received: true, error: "fatal" });
  }
}
