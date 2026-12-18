import { PACKAGES, BALANCE_DEADLINE } from "./packages.js";

// Totals and passes for an order, computed from the payments table.
export async function orderSummary(supabase, order, { withQr = false } = {}) {
  const { data: pays } = await supabase.from("shs_gala_payments").select("amount").eq("order_id", order.id);
  const paid = (pays || []).reduce((n, p) => n + Number(p.amount || 0), 0);
  const due = Number(order.amount_due);
  const cols = withQr ? "ticket_code,full_name,department,payment_status,qr_token" : "ticket_code,full_name,payment_status";
  const { data: passes } = await supabase.from("shs_gala_individual_passes").select(cols).eq("order_id", order.id);
  return {
    package: PACKAGES[order.package_type]?.label || order.package_type,
    due,
    paid,
    balance: Math.max(due - paid, 0),
    fullyPaid: paid >= due,
    deadline: BALANCE_DEADLINE,
    passes: passes || [],
  };
}
