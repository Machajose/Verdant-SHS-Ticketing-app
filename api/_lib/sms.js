// Africa's Talking SMS. Settings (Vercel): AT_USERNAME, AT_API_KEY, optional AT_SENDER_ID.
export const smsConfigured = () => !!(process.env.AT_USERNAME && process.env.AT_API_KEY);

export async function sendSms(phones, message) {
  const username = process.env.AT_USERNAME;
  const host = username === "sandbox" ? "api.sandbox.africastalking.com" : "api.africastalking.com";
  const form = new URLSearchParams({ username, to: phones.map((p) => "+" + String(p).replace(/\D/g, "")).join(","), message });
  if (process.env.AT_SENDER_ID) form.set("from", process.env.AT_SENDER_ID);
  const r = await fetch(`https://${host}/version1/messaging`, {
    method: "POST",
    headers: { apiKey: process.env.AT_API_KEY, Accept: "application/json", "Content-Type": "application/x-www-form-urlencoded" },
    body: form,
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error("SMS request failed: " + r.status + " " + JSON.stringify(data).slice(0, 200));
  return data?.SMSMessageData?.Recipients || [];
}
