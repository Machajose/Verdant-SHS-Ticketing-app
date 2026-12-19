// KCB Buni M-Pesa STK push. Settings (all in Vercel):
//   BUNI_CONSUMER_KEY, BUNI_CONSUMER_SECRET, BUNI_BASE_URL (UAT default; set the production URL KCB gives you),
//   BUNI_SHORTCODE (the Paybill, 522533)
let cached = { token: "", exp: 0 };

export const buniConfigured = () => !!(process.env.BUNI_CONSUMER_KEY && process.env.BUNI_CONSUMER_SECRET && process.env.BUNI_SHORTCODE);
const base = () => (process.env.BUNI_BASE_URL || "https://uat.buni.kcbgroup.com").replace(/\/+$/, "");

async function accessToken() {
  if (cached.token && Date.now() < cached.exp) return cached.token;
  const basic = Buffer.from(`${process.env.BUNI_CONSUMER_KEY}:${process.env.BUNI_CONSUMER_SECRET}`).toString("base64");
  const r = await fetch(`${base()}/token?grant_type=client_credentials`, { method: "POST", headers: { Authorization: `Basic ${basic}` } });
  const data = await r.json().catch(() => ({}));
  if (!r.ok || !data.access_token) throw new Error("Buni token request failed: " + r.status + " " + JSON.stringify(data).slice(0, 200));
  cached = { token: data.access_token, exp: Date.now() + (Number(data.expires_in || 3600) - 120) * 1000 };
  return cached.token;
}

// Returns { ok, status, data }
export async function buniStkPush({ phone, amount, reference, callbackUrl }) {
  const token = await accessToken();
  const r = await fetch(`${base()}/mm/api/request/1.0.0/stkpush`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      phoneNumber: phone,
      amount: String(amount),
      invoiceNumber: reference,
      sharedShortCode: true,
      orgShortCode: process.env.BUNI_SHORTCODE,
      orgPassKey: "",
      callbackUrl,
      transactionDescription: "SHS Gala Night ticket",
    }),
  });
  const data = await r.json().catch(() => ({}));
  const code = String(data?.response?.ResponseCode ?? data?.header?.statusCode ?? "");
  return { ok: r.ok && code === "0", status: r.status, data };
}
