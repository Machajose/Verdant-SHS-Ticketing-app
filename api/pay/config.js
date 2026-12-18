// GET /api/pay/config -> settings the public pages need
import { minPayment, BALANCE_DEADLINE } from "../_lib/packages.js";

export default function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  return res.status(200).json({ minPayment: minPayment(), deadline: BALANCE_DEADLINE });
}
