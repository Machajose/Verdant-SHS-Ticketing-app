import EegBackground from "./EegBackground.jsx";
import { useEffect, useState } from "react";
import { renderTicketCanvas, downloadTicketArtwork } from "./downloadTicketArtwork.js";
import { getTicketWelcomeMessage } from "../../config/ticketMessages.js";

const EVENT = { name: "SHS Gala Night" };

// Public ticket page: /my-pass?pass=<token>. Opened from the ticket email.
export default function PassView({ token }) {
  const [ticket, setTicket] = useState(null);
  const [src, setSrc] = useState("");
  const [err, setErr] = useState("");
  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const r = await fetch("/api/pay/pass?token=" + encodeURIComponent(token));
        const data = await r.json();
        if (!r.ok) throw new Error(data.error || "Ticket not found.");
        const canvas = await renderTicketCanvas(EVENT, data, getTicketWelcomeMessage(data));
        if (live) { setTicket(data); setSrc(canvas.toDataURL("image/png")); }
      } catch (e) { if (live) setErr(e.message || "Could not load the ticket."); }
    })();
    return () => { live = false; };
  }, [token]);
  const paid = ticket && (ticket.payment_status === "paid" || ticket.payment_status === "confirmed");
  return (
    <main className="buy-shell">
      <EegBackground />
      <section className="buy-card" style={{ maxWidth: 760 }}>
        <small>SHS GALA NIGHT · 19 MARCH 2027</small>
        <h1>Your ticket.</h1>
        {err && <p className="buy-msg bad">{err}</p>}
        {!err && !src && <p className="buy-note">Preparing your ticket…</p>}
        {src && <img src={src} alt={`Admission ticket for ${ticket.fullName}`} style={{ width: "100%", borderRadius: 14, display: "block" }} />}
        {ticket && !paid && <p className="buy-msg bad">This ticket becomes valid for entry once the full balance is paid.</p>}
        {ticket && <button className="buy-pay" style={{ marginTop: 16, width: "100%" }} onClick={() => downloadTicketArtwork(EVENT, ticket, getTicketWelcomeMessage(ticket))}>Download ticket</button>}
        <p className="buy-note">Show the QR code on this ticket at the door.</p>
      </section>
    </main>
  );
}
