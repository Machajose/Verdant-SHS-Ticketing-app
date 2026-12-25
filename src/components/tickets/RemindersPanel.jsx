import { useState } from "react";
import { MessageSquare, Send, Eye, X } from "lucide-react";
import { supabase } from "../../lib/supabase.js";

// Admin tool: text everyone who has paid part of their ticket and still owes a balance.
export default function RemindersPanel() {
  const [info, setInfo] = useState(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  async function call(dryRun) {
    setBusy(true); setMsg(null);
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
      else { setInfo(null); setMsg({ ok: !out.failed, text: `Sent ${out.sent} reminder${out.sent === 1 ? "" : "s"}${out.failed ? `, ${out.failed} failed (check your Africa’s Talking credit)` : ""}.` }); }
    } catch (e) { setMsg({ ok: false, text: e.message }); }
    setBusy(false);
  }
  return (
    <section className="sms-panel">
      <div className="sms-head">
        <span className="sms-icon"><MessageSquare size={20} /></span>
        <div>
          <h3>Friendly balance reminders</h3>
          <p>Send a warm text to everyone who has paid part of their ticket and still has a balance. You always see who will get it before anything is sent.</p>
        </div>
      </div>
      {!info && (
        <button className="sms-btn sms-primary" onClick={() => call(true)} disabled={busy}>
          <Eye size={17} /> {busy ? "Checking…" : "Step 1: See who will get a reminder"}
        </button>
      )}
      {info && (
        <div className="sms-preview">
          <div className="sms-count"><b>{info.count}</b><span>{info.count === 1 ? "person" : "people"} will be texted</span></div>
          {info.sample && <div className="sms-bubble"><small>Example message</small>{info.sample}</div>}
          <div className="sms-actions">
            {info.count > 0 && (
              <button className="sms-btn sms-primary" onClick={() => window.confirm(`Send ${info.count} SMS reminders now?`) && call(false)} disabled={busy}>
                <Send size={17} /> {busy ? "Sending…" : `Step 2: Send ${info.count} reminder${info.count === 1 ? "" : "s"}`}
              </button>
            )}
            <button className="sms-btn sms-ghost" onClick={() => setInfo(null)} disabled={busy}><X size={16} /> Cancel</button>
          </div>
        </div>
      )}
      {msg && <p className={"sms-msg " + (msg.ok ? "ok" : "bad")}>{msg.text}</p>}
    </section>
  );
}
