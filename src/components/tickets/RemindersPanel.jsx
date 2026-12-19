import { useState } from "react";
import { supabase } from "../../lib/supabase.js";

// Admin tool: text everyone who has paid part of their ticket and still owes a balance.
export default function RemindersPanel() {
  const [info, setInfo] = useState(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  async function call(dryRun) {
    setBusy(true); setMsg("");
    try {
      const { data } = await supabase.auth.getSession();
      const r = await fetch("/api/sms/remind", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + (data.session?.access_token || "") },
        body: JSON.stringify({ dryRun }),
      });
      const out = await r.json();
      if (!r.ok) throw new Error(out.error || "Something went wrong.");
      if (dryRun) setInfo(out);
      else { setInfo(null); setMsg(`Sent ${out.sent} reminder${out.sent === 1 ? "" : "s"}${out.failed ? `, ${out.failed} failed` : ""}.`); }
    } catch (e) { setMsg(e.message); }
    setBusy(false);
  }
  return (
    <section style={{ margin: "0 0 18px", padding: 16, border: "1px solid rgba(127,127,127,.35)", borderRadius: 14 }}>
      <b>SMS balance reminders</b>
      <p style={{ margin: "6px 0 10px", opacity: .75, fontSize: 14 }}>Texts everyone who has paid part of their ticket and still owes a balance. Each SMS costs a little from your Africa’s Talking credit.</p>
      {!info && <button onClick={() => call(true)} disabled={busy}>{busy ? "Checking…" : "Preview who will get a reminder"}</button>}
      {info && (
        <div>
          <p style={{ margin: "0 0 8px" }}><b>{info.count}</b> {info.count === 1 ? "person" : "people"} will be texted.</p>
          {info.sample && <p style={{ margin: "0 0 10px", fontStyle: "italic", fontSize: 14 }}>“{info.sample}”</p>}
          {info.count > 0 && <button onClick={() => window.confirm(`Send ${info.count} SMS reminders now?`) && call(false)} disabled={busy}>{busy ? "Sending…" : `Send ${info.count} reminders`}</button>}{" "}
          <button onClick={() => setInfo(null)} disabled={busy}>Cancel</button>
        </div>
      )}
      {msg && <p style={{ margin: "10px 0 0", fontSize: 14 }}>{msg}</p>}
    </section>
  );
}
