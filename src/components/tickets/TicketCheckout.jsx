import { useEffect, useRef, useState } from "react";

const PACKAGES = [
  { id: "single", label: "Single", amount: 900, guests: 1 },
  { id: "couple", label: "Couple", amount: 1700, guests: 2 },
  { id: "group_3", label: "Group of 3", amount: 2400, guests: 3 },
  { id: "group_5", label: "Group of 5", amount: 3900, guests: 5 },
  { id: "alumni", label: "Alumni", amount: 1000, guests: 1 },
  { id: "lecturer", label: "Lecturer", amount: 1500, guests: 1 },
];
const DEPARTMENTS = ["Medical Laboratory Sciences", "Nursing", "Clinical Medicine", "Public Health", "Community Health"];
const money = (n) => "KSh " + Number(n).toLocaleString("en-KE");
const blankGuests = (n) => Array.from({ length: n }, () => ({ fullName: "", department: DEPARTMENTS[0] }));

// Public ticket purchase page, served at /buy. Talks only to our own /api/pay routes.
export default function TicketCheckout() {
  const [pkgId, setPkgId] = useState("single");
  const pkg = PACKAGES.find((p) => p.id === pkgId);
  const [buyerName, setBuyerName] = useState("");
  const [phone, setPhone] = useState("");
  const [guests, setGuests] = useState(blankGuests(1));
  const [phase, setPhase] = useState("form"); // form | waiting | paid | failed
  const [message, setMessage] = useState("");
  const [reference, setReference] = useState("");
  const [passes, setPasses] = useState([]);
  const timer = useRef(null);

  useEffect(() => () => clearInterval(timer.current), []);

  const choose = (id) => {
    const next = PACKAGES.find((p) => p.id === id);
    setPkgId(id);
    setGuests((old) => blankGuests(next.guests).map((g, i) => old[i] || g));
  };
  const setGuest = (i, patch) => setGuests((old) => old.map((g, j) => (j === i ? { ...g, ...patch } : g)));

  function poll(ref) {
    let tries = 0;
    clearInterval(timer.current);
    timer.current = setInterval(async () => {
      tries += 1;
      try {
        const r = await fetch(`/api/pay/status?reference=${encodeURIComponent(ref)}`);
        const d = await r.json();
        if (d.status === "paid") {
          clearInterval(timer.current);
          setPasses(d.passes || []);
          setPhase("paid");
          return;
        }
      } catch { /* keep trying */ }
      if (tries >= 40) { // about 2 minutes
        clearInterval(timer.current);
        setPhase("failed");
        setMessage("We did not receive a payment confirmation. If money left your M-Pesa, do not pay again. Contact the committee with this reference.");
      }
    }, 3000);
  }

  async function pay(e) {
    e.preventDefault();
    setMessage("");
    setPhase("waiting");
    try {
      const res = await fetch("/api/pay/initiate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ packageType: pkgId, buyerName, phone, attendees: guests }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) throw new Error(data.error || "Could not send the M-Pesa prompt.");
      setReference(data.reference);
      setMessage("Check your phone and enter your M-Pesa PIN.");
      poll(data.reference);
    } catch (err) {
      setPhase("form");
      setMessage(err.message);
    }
  }

  const shell = "buy-shell";
  return (
    <main className={shell}>
      <section className="buy-card">
        <div className="buy-mark">SHS<span>✳</span></div>
        <small>SHS GALA NIGHT · 19 MARCH 2027</small>
        <h1>Get your pass.</h1>

        {phase === "paid" ? (
          <div className="buy-done">
            <h2>Payment received</h2>
            <p>Your pass{passes.length > 1 ? "es are" : " is"} confirmed. Keep your ticket code{passes.length > 1 ? "s" : ""} for entry:</p>
            <ul>{passes.map((p) => <li key={p.ticket_code}><b>{p.ticket_code}</b> · {p.full_name}</li>)}</ul>
            <p className="buy-note">Reference {reference}. Take a screenshot of this page.</p>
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

            {guests.map((g, i) => (
              <fieldset key={i}>
                <legend>Guest {i + 1}</legend>
                <input placeholder="Guest full name" value={g.fullName} required minLength={2}
                  onChange={(e) => setGuest(i, { fullName: e.target.value })} disabled={phase === "waiting"} />
                <select value={g.department} onChange={(e) => setGuest(i, { department: e.target.value })} disabled={phase === "waiting"}>
                  {DEPARTMENTS.map((d) => <option key={d}>{d}</option>)}
                </select>
              </fieldset>
            ))}

            <button className="buy-pay" type="submit" disabled={phase === "waiting"}>
              {phase === "waiting" ? "Waiting for payment…" : `Pay ${money(pkg.amount)} with M-Pesa`}
            </button>
          </form>
        )}

        {message && phase !== "paid" && <p className={phase === "failed" ? "buy-msg bad" : "buy-msg"} role="status">{message}{reference && phase !== "form" ? ` (Ref ${reference})` : ""}</p>}
      </section>
    </main>
  );
}
