import React, { useState } from "react";

export default function AskCommittee() {
  const [f, setF] = useState({ name: "", reply: "", question: "", website: "", anonymous: false });

  const [state, setState] = useState("idle"); // idle | sending | sent
  const [err, setErr] = useState("");
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    setState("sending"); setErr("");
    try {
      const r = await fetch("/api/contact", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(f.anonymous ? { anonymous: true, question: f.question, website: f.website } : f) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || "Something went wrong. Please try again.");
      setState("sent");
    } catch (x) { setErr(x.message); setState("idle"); }
  }

  return (
    <section className="ask-box buy-card" aria-labelledby="ask-title">
      <h2 id="ask-title">Have any questions for the committee?</h2>
      {state === "sent" ? (
        <p className="ask-ok">{f.anonymous ? "Thank you! Your anonymous question has been sent." : "Thank you! We have your question and will reply soon."}</p>
      ) : (
        <form onSubmit={submit}>
          <p className="buy-note">Ask us anything about tickets, payment, dress code or the programme. You can also call 0114655750.</p>
          <label className="ask-check">
            <input type="checkbox" checked={f.anonymous} onChange={(e) => setF((s) => ({ ...s, anonymous: e.target.checked }))} />
            <span>Submit anonymously <small>(we won't see your name, and we can't reply to you)</small></span>
          </label>
          {!f.anonymous && (
            <>
              <label>Your name
                <input value={f.name} onChange={set("name")} maxLength={80} required autoComplete="name" />
              </label>
              <label>Email or phone, so we can reply
                <input value={f.reply} onChange={set("reply")} maxLength={120} required autoComplete="email" placeholder="you@example.com or 07…" />
              </label>
            </>
          )}
          <label>Your question
            <textarea value={f.question} onChange={set("question")} maxLength={1200} rows={4} required />
          </label>
          <input className="ask-hp" tabIndex={-1} autoComplete="off" aria-hidden="true" value={f.website} onChange={set("website")} name="website" />
          <button className="buy-pay" type="submit" disabled={state === "sending"}>{state === "sending" ? "Sending…" : "Send question"}</button>
          {err && <p className="buy-msg bad" role="alert">{err}</p>}
        </form>
      )}
    </section>
  );
}
