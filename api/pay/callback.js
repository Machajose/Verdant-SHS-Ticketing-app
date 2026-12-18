// api/pay/callback.js
import { createClient } from "@supabase/supabase-js";

const PACKAGE_META = {
  single:   { amount: 900,  guests: 1 },
  couple:   { amount: 1700, guests: 2 },
  group_3:  { amount: 2400, guests: 3 },
  group_5:  { amount: 3900, guests: 5 },
  alumni:   { amount: 1000, guests: 1 },
  lecturer: { amount: 1500, guests: 1 },
};

function getSupabase() {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Supabase env vars missing");
  return createClient(url, key, { auth: { persistSession: false } });
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  // Always return 200 to PayHero unless method is wrong, so it doesn't keep retrying.
  try {
    const body = req.body || {};
    console.log("PayHero callback body:", JSON.stringify(body));

    // PayHero wraps result in "response" in some payloads; support both shapes.
    const payload = body.response || body;

    const externalRef =
      payload.external_reference ||
      payload.ExternalReference ||
      payload.reference ||
      body.external_reference ||
      body.reference;

    const resultCode =
      payload.result_code ??
      payload.ResultCode ??
      payload.status_code ??
      null;

    const mpesaReceipt =
      payload.mpesa_receipt_number ||
      payload.MpesaReceiptNumber ||
      payload.mpesa_code ||
      payload.transaction_code ||
      null;

    const paidAmount = Number(
      payload.amount ??
      payload.Amount ??
      payload.trans_amount ??
      0
    );

    const isSuccess =
      (resultCode !== null && Number(resultCode) === 0) ||
      String(payload.status || "").toLowerCase() === "success" ||
      String(body.status || "").toLowerCase() === "success";

    if (!externalRef) {
      console.error("Callback missing external reference");
      return res.status(200).json({ received: true, ignored: "no_reference" });
    }

    const supabase = getSupabase();

    // 1. Find the order
    const { data: order, error: orderErr } = await supabase
      .from("shs_gala_orders")
      .select("*")
      .eq("external_reference", externalRef)
      .maybeSingle();

    if (orderErr) {
      console.error("Order lookup error:", orderErr);
      return res.status(200).json({ received: true, error: "db_lookup" });
    }
    if (!order) {
      console.error("No order for reference:", externalRef);
      return res.status(200).json({ received: true, ignored: "order_not_found" });
    }

    // 2. Idempotency — if already paid, exit
    if (order.payment_status === "paid") {
      return res.status(200).json({ received: true, ignored: "already_paid" });
    }

    // If payment failed/cancelled, leave order pending so buyer can retry
    if (!isSuccess) {
      console.warn("Payment not successful for", externalRef);
      return res.status(200).json({ received: true, status: "failed" });
    }

    if (!mpesaReceipt) {
      console.error("Successful callback missing mpesa receipt");
      return res.status(200).json({ received: true, error: "missing_receipt" });
    }

    // Normalize M-Pesa code to uppercase and verify 10-char alphanumeric format
    const normalizedReceipt = String(mpesaReceipt).trim().toUpperCase();
    if (!/^[A-Z0-9]{10}$/.test(normalizedReceipt) || /^(.)\1{9}$/.test(normalizedReceipt)) {
      console.error("Invalid M-Pesa receipt format:", normalizedReceipt);
      return res.status(200).json({ received: true, error: "invalid_receipt" });
    }

    // 3. Verify amount matches the authoritative package amount
    const meta = PACKAGE_META[order.package_type];
    if (!meta) {
      console.error("Unknown package_type:", order.package_type);
      return res.status(200).json({ received: true, error: "unknown_package" });
    }
    if (paidAmount > 0 && paidAmount < meta.amount) {
      console.error("Underpayment:", paidAmount, "expected", meta.amount);
      return res.status(200).json({ received: true, error: "amount_mismatch" });
    }

    // 4. Defense against duplicate callbacks: check if receipt already recorded
    const { data: existingPayment } = await supabase
      .from("shs_gala_payments")
      .select("id")
      .eq("mpesa_code", normalizedReceipt)
      .maybeSingle();

    if (existingPayment) {
      return res.status(200).json({ received: true, ignored: "duplicate_receipt" });
    }

    // 5. Record payment in shs_gala_payments
    const { error: payErr } = await supabase
      .from("shs_gala_payments")
      .insert({
        order_id: order.id,
        mpesa_code: normalizedReceipt,
        amount: meta.amount,
        recorded_by: null, // public self-service flow (requires migration dropping NOT NULL)
      });

    if (payErr) {
      console.error("Payment insert error:", payErr);
      return res.status(200).json({ received: true, error: "payment_insert" });
    }

    // 6. Mark order as paid
    const { error: updErr } = await supabase
      .from("shs_gala_orders")
      .update({ payment_status: "paid" })
      .eq("id", order.id);

    if (updErr) {
      console.error("Order update error:", updErr);
      return res.status(200).json({ received: true, error: "order_update" });
    }

    // 7. Build attendee list from order.attendees saved at checkout
    const validDepartments = [
      "Medical Laboratory Sciences",
      "Nursing",
      "Clinical Medicine",
      "Public Health",
      "Community Health",
    ];

    const rawAttendees =
      Array.isArray(order.attendees) && order.attendees.length === meta.guests
        ? order.attendees
        : Array.from({ length: meta.guests }, (_, i) => ({
            fullName: order.buyer_name
              ? meta.guests > 1
                ? `${order.buyer_name} (Guest ${i + 1})`
                : order.buyer_name
              : "Gala Guest",
            department: "Medical Laboratory Sciences",
          }));

    const passes = rawAttendees.map((a, i) => {
      const name = String(a?.fullName || a?.full_name || "").trim();
      const dept = validDepartments.includes(a?.department)
        ? a.department
        : "Medical Laboratory Sciences";

      return {
        order_id: order.id,
        event_id: order.event_id,
        full_name: name.length >= 2 ? name : `Guest ${i + 1}`,
        phone: order.phone || null,
        department: dept,
        package_type: order.package_type,
        guest_count: 1,
        payment_status: "paid",
        status: "Not checked in",
        price_paid: Math.round(meta.amount / meta.guests),
        currency: "KES",
        issued_by: null, // public self-service flow (requires migration dropping NOT NULL)
        // ticket_code and qr_token are generated by table defaults
      };
    });

    const { error: passErr } = await supabase
      .from("shs_gala_individual_passes")
      .insert(passes);

    if (passErr) {
      console.error("Pass insert error:", passErr);
      // Payment & order are already marked paid; do not fail the callback
      return res.status(200).json({ received: true, warning: "passes_failed" });
    }

    return res.status(200).json({ received: true, status: "processed" });
  } catch (err) {
    console.error("Callback fatal error:", err);
    return res.status(200).json({ received: true, error: "fatal" });
  }
}
