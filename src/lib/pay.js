export const money = (n) => "KSh " + Number(n).toLocaleString("en-KE");
export const limits = (remaining, minPayment = 300) => ({ min: Math.min(minPayment, remaining), max: remaining });

// The minimum payment is set on the server (MIN_PAYMENT in Vercel); the pages ask for it.
export async function loadMinPayment() {
  try {
    const r = await fetch("/api/pay/config");
    const d = await r.json();
    return Number(d.minPayment) >= 1 ? Number(d.minPayment) : 300;
  } catch { return 300; }
}

export async function postJson(url, body) {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, data };
}

// Polls /api/pay/status every 3 s for about 2 minutes. Calls onDone(result) once.
export function pollAttempt(reference, onDone) {
  let tries = 0;
  const id = setInterval(async () => {
    tries += 1;
    try {
      const r = await fetch(`/api/pay/status?reference=${encodeURIComponent(reference)}`);
      const d = await r.json();
      if (d.status === "success" || d.status === "failed") { clearInterval(id); onDone(d); return; }
    } catch { /* keep trying */ }
    if (tries >= 40) { clearInterval(id); onDone({ status: "timeout" }); }
  }, 3000);
  return () => clearInterval(id);
}
