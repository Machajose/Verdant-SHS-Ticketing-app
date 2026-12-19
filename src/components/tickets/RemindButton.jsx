import { useState } from "react";
import { MessageSquare, Check } from "lucide-react";
import { supabase } from "../../lib/supabase.js";

// Texts one guest a friendly balance reminder. Shown only for unpaid passes with a phone number.
export default function RemindButton({ ticket, label = false }) {
  const [state, setState] = useState("idle");
  const unpaid = ticket.payment_status !== "paid" && ticket.payment_status !== "confirmed";
  if (!unpaid || !ticket.phone || !supabase) return null;
  async function send(e) {
    e.stopPropagation();
    if (state === "sending" || !window.confirm(`Text a friendly reminder to ${ticket.fullName} (${ticket.phone})?`)) return;
    setState("sending");
    try {
      const { data } = await supabase.auth.getSession();
      const r = await fetch("/api/sms/remind", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + (data.session?.access_token || "") },
        body: JSON.stringify({ passId: ticket.id }),
      });
      const out = await r.json();
      if (!r.ok) throw new Error(out.error || "Could not send.");
      setState("sent");
    } catch (err) { setState("idle"); window.alert(err.message); }
  }
  return (
    <button className={"sms-mini" + (state === "sent" ? " done" : "")} onClick={send} disabled={state === "sending"} title="Send a friendly SMS reminder" aria-label={"Remind " + ticket.fullName}>
      {state === "sent" ? <Check size={15} /> : <MessageSquare size={15} />}
      {label && <span>{state === "sent" ? "Sent" : state === "sending" ? "Sending…" : "Remind by SMS"}</span>}
    </button>
  );
}
