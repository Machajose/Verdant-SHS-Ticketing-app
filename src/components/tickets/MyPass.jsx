import EegBackground from "./EegBackground.jsx";
import GalaFaq from "./GalaFaq.jsx";
import { downloadTicketArtwork } from "./downloadTicketArtwork.js";
import { getTicketWelcomeMessage } from "../../config/ticketMessages.js";
import AskCommittee from "./AskCommittee.jsx";
import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { limits, loadMinPayment, money, pollAttempt, postJson } from "../../lib/pay.js";

// Public page at /my-pass: find an order by reference + phone, see QR passes, pay the balance.
const EVENT = { name: "SHS Gala Night" };

export default function MyPass() {
  const [reference, setReference] = useState("");
  const [phone, setPhone] = useState("");
  const [order, setOrder] = useState(null);
  const [dl, setDl] = useState("");
  async function downloadPass(p) {
    setDl(p.ticket_code);
    try {
      const t = { token: p.qr_token, ticketId: p.ticket_code, fullName: p.full_name, department: p.department || "", ticketType: order.package, guestCount: 1, payment_status: p.payment_status };
      await downloadTicketArtwork(EVENT, t, getTicketWelcomeMessage(t));
    } catch { setMsg("Could not prepare the ticket. Please try again."); setBad(true); }
    setDl("");
  }
  const [qrs, setQrs] = useState({});
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [bad, setBad] = useState(false);
  const [minPay, setMinPay] = useState(300);
  useEffect(() => { loadMinPayment().then(setMinPay); }, []);
  const stop = useRef(null);
  useEffect(() => () => stop.current && stop.current(), []);

  async function load(ref = reference, ph = phone) {
    const { ok, data } = await postJson("/api/pay/lookup", { reference: ref, phone: ph });
    if (!ok) { setBad(true); setMsg(data.error || "Could not find that order."); return false; }
    setOrder(data);
    setAmount(String(data.balance));
    const entries = await Promise.all((data.passes || []).map(async (p) => [p.ticket_code, await QRCode.toDataURL(p.qr_token, { width: 240, margin: 1, color: { dark: "#111", light: "#fff" } })]));
    setQrs(Object.fromEntries(entries));
    return true;
  }

  async function find(e) {
    e.preventDefault();
    setBusy(true); setMsg(""); setBad(false);
    await load();
    setBusy(false);
  }

  async function payBalance(e) {
    e.preventDefault();
    const { min, max } = limits(order.balance, minPay);
    const value = Math.round(Number(amount));
    if (!Number.isFinite(value) || value < min || value > max) { setBad(true); setMsg(`Enter an amount between ${money(min)} and ${money(max)}.`); return; }
    setBusy(true); setBad(false); setMsg("");
    const { ok, data } = await postJson("/api/pay/initiate", { orderReference: order.orderReference, phone, amount: value });
    if (!ok || !data.success) { setBusy(false); setBad(true); setMsg(data.error || "Could not send the M-Pesa prompt."); return; }
    setMsg("Check your phone and enter your M-Pesa PIN.");
    stop.current = pollAttempt(data.attemptReference, async (r) => {
      if (r.status === "success") { await load(order.orderReference, phone); setMsg("Payment received. Thank you."); }
      else if (r.status === "failed") { setBad(true); setMsg("The payment was cancelled or did not go through. You have not been charged."); }
      else { setBad(true); setMsg("We did not receive a confirmation. If money left your M-Pesa, do not pay again. Contact the committee."); }
      setBusy(false);
    });
  }

  return (
    <main className="buy-shell">
      <EegBackground />
      <section className="buy-card">
        <div className="buy-mark">SHS<span>✳</span></div>
        <small>SHS GALA NIGHT · 19 MARCH 2027</small>
        <h1>Find my ticket.</h1>
        {!order && <p className="buy-when">Already booked? Enter your order reference and phone number to see your ticket, download it, or pay what is left.</p>}
      </section>

      <section className="buy-card">

        {!order ? (
          <form onSubmit={find}>
            <label>Order reference
              <input value={reference} onChange={(e) => setReference(e.target.value)} placeholder="GALA-XXXXXXXXXXXX" required />
            </label>
            <label>Phone number used to order
              <input type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="0712 345 678" required />
            </label>
            <button className="buy-pay" type="submit" disabled={busy}>{busy ? "Looking…" : "Find my order"}</button>
            <p className="buy-note">New here? <a href="/buy">Buy a ticket</a>.</p>
          </form>
        ) : (
          <div className="buy-done">
            <h2>{order.fullyPaid ? "Fully paid" : `Balance ${money(order.balance)}`}</h2>
            <p>{order.package} · paid {money(order.paid)} of {money(order.due)} · {order.buyerName}</p>

            {!order.fullyPaid && (
              <form onSubmit={payBalance}>
                <p>Your pass is valid for entry once the order is fully paid.</p>
                <label>Amount to pay now (KSh)
                  <input type="number" inputMode="numeric" min={limits(order.balance, minPay).min} max={order.balance} value={amount} onChange={(e) => setAmount(e.target.value)} required disabled={busy} />
                </label>
                <button className="buy-pay" type="submit" disabled={busy}>{busy ? "Waiting for payment…" : `Pay ${money(Number(amount) || 0)} with M-Pesa`}</button>
              </form>
            )}

            <ul>
              {order.passes.map((p) => (
                <li key={p.ticket_code}>
                  <b>{p.ticket_code}</b> · {p.full_name} · {p.payment_status === "paid" ? "Valid for entry" : "Pending balance"}
                  {p.payment_status === "paid" && p.qr_token && (
                    <div className="pass-actions">
                      <button type="button" className="buy-pay pass-dl" disabled={dl === p.ticket_code} onClick={() => downloadPass(p)}>
                        {dl === p.ticket_code ? "Preparing…" : "Download ticket"}
                      </button>
                      <a href={`/my-pass?pass=${p.qr_token}`}>View ticket</a>
                    </div>
                  )}
                  {qrs[p.ticket_code] && p.payment_status === "paid" && <img className="buy-qr" src={qrs[p.ticket_code]} alt={`QR pass for ${p.full_name}`} />}
                </li>
              ))}
            </ul>
            <p className="buy-note">Order {order.orderReference}. Show the QR code at the door.</p>
          </div>
        )}

        {msg && <p className={bad ? "buy-msg bad" : "buy-msg"} role="status">{msg}</p>}
      </section>
      <GalaFaq />
      <AskCommittee />
    </main>
  );
}
