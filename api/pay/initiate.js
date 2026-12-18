// api/pay/initiate.js
export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const { phone, amount, reference } = req.body;

  if (!phone || !amount || !reference) {
    return res.status(400).json({ error: "Missing phone, amount, or reference" });
  }

  const authToken = process.env.PAYHERO_AUTH_TOKEN;
  const channelId = Number(process.env.PAYHERO_CHANNEL_ID);

  if (!authToken || !channelId) {
    return res.status(500).json({ error: "Server payment config missing" });
  }

  const payload = {
    amount: Math.round(Number(amount)),
    phone_number: phone,
    channel_id: channelId,
    provider: "m-pesa",
    external_reference: reference,
    callback_url: `https://${req.headers.host}/api/pay/callback`,
  };

  try {
    const response = await fetch("https://backend.payhero.co.ke/api/v2/payments", {
      method: "POST",
      headers: {
        Authorization: `Basic ${authToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    const data = await response.json();
    return res.status(response.status).json(data);
  } catch (error) {
    return res.status(500).json({ error: "Payment initiation failed" });
  }
}