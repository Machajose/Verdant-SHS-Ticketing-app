import EegBackground from "./EegBackground.jsx";
import GalaFaq from "./GalaFaq.jsx";
import AskCommittee from "./AskCommittee.jsx";
import { useEffect, useRef, useState } from "react";
import { limits, loadMinPayment, money, pollAttempt, postJson } from "../../lib/pay.js";

const PACKAGES = [
  { id: "single", label: "Single", amount: 900, guests: 1 },
  { id: "couple", label: "Couple", amount: 1700, guests: 2 },
  { id: "group_3", label: "Group of 3", amount: 2400, guests: 3 },
  { id: "group_5", label: "Group of 5", amount: 3900, guests: 5 },
  { id: "alumni", label: "Alumni", amount: 1000, guests: 1 },
  { id: "lecturer", label: "Lecturers and Staff", amount: 1500, guests: 1 },
];
const DEPARTMENTS = [
  "Medical Laboratory Sciences",
  "Nursing",
  "Clinical Medicine",
  "Public Health",
  "Community Health",
  "Other school at MUT",
  "Another university or college",
  "Friend or guest (not a student)",
];
const blankGuests = (n) => Array.from({ length: n }, () => ({ fullName: "", department: DEPARTMENTS[0], email: "" }));

// Public ticket purchase page at /buy. Talks only to our own /api/pay routes.
export default function TicketCheckout() {
  const [pkgId, setPkgId] = useState("single");
  const pkg = PACKAGES.find((p) => p.id === pkgId);
  const [minPay, setMinPay] = useState(300);
  useEffect(() => { loadMinPayment().then(setMinPay); }, []);
  const { min, max } = limits(pkg.amount, minPay);
  const [buyerName, setBuyerName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [guests, setGuests] = useState(blankGuests(1));
  const [amount, setAmount] = useState(String(pkg.amount));
  const [phase, setPhase] = useState("form"); // form | waiting | done | failed
  const [message, setMessage] = useState("");
  const [orderRef, setOrderRef] = useState("");
  const [summary, setSummary] = useState(null);
  const stop = useRef(null);
  useEffect(() => () => stop.current && stop.current(), []);

  const choose = (id) => {
    const next = PACKAGES.find((p) => p.id === id);
    setPkgId(id);
    setAmount(String(next.amount));
    setGuests((old) => blankGuests(next.guests).map((g, i) => old[i] || g));
  };
  const setGuest = (i, patch) => setGuests((old) => old.map((g, j) => (j === i ? { ...g, ...patch } : g)));

  async function pay(e) {
    e.preventDefault();
    setMessage("");
    const value = Math.round(Number(amount));
    if (!Number.isFinite(value) || value < min || value > max) {
      setMessage(`Enter an amount between ${money(min)} and ${money(max)}.`);
      return;
    }
    setPhase("waiting");
    const { ok, data } = await postJson("/api/pay/initiate", { packageType: pkgId, buyerName, phone, email, attendees: guests.map((g, i) => (i === 0 && !g.fullName.trim() ? { ...g, fullName: buyerName } : g)), amount: value });
    if (!ok || !data.success) {
      setPhase("form");
      setMessage(data.error || "Could not send the M-Pesa prompt.");
      return;
    }
    setOrderRef(data.orderReference);
    setMessage("Check your phone and enter your M-Pesa PIN.");
    stop.current = pollAttempt(data.attemptReference, (r) => {
      if (r.status === "success") { setSummary(r.summary); setPhase("done"); }
      else if (r.status === "failed") { setPhase("failed"); setMessage("The payment was cancelled or did not go through. You have not been charged. Try again."); }
      else { setPhase("failed"); setMessage("We did not receive a confirmation. If money left your M-Pesa, do not pay again. Contact the committee with your reference."); }
    });
  }

  return (
    <main className="buy-shell">
      <EegBackground />
      <section className="buy-card">
        <div className="buy-mark">SHS<span>✳</span></div>
        <small>SHS GALA NIGHT · 19 MARCH 2027</small>
        <h1>Get your pass.</h1>
        <p className="buy-when">Friday 19 March 2027 · 6 PM till late · Stanley Havens Hotel, Murang’a</p>
        <p className="buy-open">Open to everyone: every school, every campus, every friend. Come celebrate with us.</p>
        <a className="buy-find" href="/my-pass">Already booked? Find my ticket →</a>
      </section>

      <section className="buy-card">

        {phase === "done" && summary ? (
          <div className="buy-done">
            <h2>{summary.fullyPaid ? "Payment complete" : "Deposit received"}</h2>
            <p>Your order reference is <b className="buy-ref">{orderRef}</b>. Save it.</p>
            {summary.fullyPaid ? (
              <p>Your pass{summary.passes.length > 1 ? "es are" : " is"} confirmed.</p>
            ) : (
              <p>You have paid {money(summary.paid)} of {money(summary.due)}. Balance <b>{money(summary.balance)}</b> is still to be paid. Your pass becomes valid for entry once it is fully paid.</p>
            )}
            <ul>{summary.passes.map((p) => <li key={p.ticket_code}><b>{p.ticket_code}</b> · {p.full_name}</li>)}</ul>
            <p className="buy-note">Once your order is fully paid, your ticket is emailed to you automatically. Check your spam folder if you do not see it.</p>
            <p className="buy-note">Find your ticket or pay the balance any time on the <a href="/my-pass">Find my ticket</a> page, using your order reference and phone number.</p>
          </div>
        ) : (
          <form onSubmit={pay}>
            <div className="buy-packages" role="radiogroup" aria-label="Ticket type">
              {PACKAGES.map((p) => (
                <button type="button" key={p.id} role="radio" aria-checked={p.id === pkgId}
                  className={p.id === pkgId ? "on" : ""} onClick={() => choose(p.id)} disabled={phase === "waiting"}>
                  <b>{p.label}</b><span>{money(p.amount)}</span>
                </button>
              ))}
            </div>

            <label>Your full name
              <input value={buyerName} onChange={(e) => setBuyerName(e.target.value)} required minLength={2} disabled={phase === "waiting"} />
            </label>
            <label>M-Pesa phone number
              <input type="tel" inputMode="tel" placeholder="0712 345 678" value={phone}
                onChange={(e) => setPhone(e.target.value)} required disabled={phase === "waiting"} />
            </label>

            <label>Your email (your ticket is sent here)
              <input type="email" inputMode="email" autoComplete="email" placeholder="you@example.com" value={email}
                onChange={(e) => setEmail(e.target.value)} required disabled={phase === "waiting"} />
            </label>

            {guests.map((g, i) => (
              <fieldset key={i}>
                <legend>{guests.length === 1 ? "Your school or institution" : i === 0 ? "Guest 1 (you)" : `Guest ${i + 1}`}</legend>
                {guests.length > 1 && <input placeholder={i === 0 ? "Your name (same as above)" : "Guest full name"} value={g.fullName} required={i > 0} minLength={2}
                  onChange={(e) => setGuest(i, { fullName: e.target.value })} disabled={phase === "waiting"} />}
                {guests.length > 1 && <input type="email" inputMode="email" placeholder="Guest email (optional)" value={g.email}
                  onChange={(e) => setGuest(i, { email: e.target.value })} disabled={phase === "waiting"} />}
                <select value={g.department} onChange={(e) => setGuest(i, { department: e.target.value })} disabled={phase === "waiting"}>
                  {DEPARTMENTS.map((d) => <option key={d}>{d}</option>)}
                </select>
              </fieldset>
            ))}

            <label>How much do you want to pay now? (KSh)
              <input type="number" inputMode="numeric" min={min} max={max} step="1" value={amount}
                onChange={(e) => setAmount(e.target.value)} required disabled={phase === "waiting"} />
            </label>
            <div className="buy-quick">
              <button type="button" onClick={() => setAmount(String(max))} disabled={phase === "waiting"}>Full {money(max)}</button>
              {min < max && <button type="button" onClick={() => setAmount(String(min))} disabled={phase === "waiting"}>Minimum {money(min)}</button>}
            </div>
            <p className="buy-note">You can pay in parts, from {money(minPay)} at a time.</p>

            <button className="buy-pay" type="submit" disabled={phase === "waiting"}>
              {phase === "waiting" ? "Waiting for payment…" : `Pay ${money(Number(amount) || 0)} with M-Pesa`}
            </button>
          </form>
        )}

        {message && phase !== "done" && (
          <p className={phase === "failed" ? "buy-msg bad" : "buy-msg"} role="status">
            {message}{orderRef && phase !== "form" ? ` (Order ${orderRef})` : ""}
          </p>
        )}
      </section>
      <GalaFaq />
      <AskCommittee />
    </main>
  );
}
