// POST /api/contact  { name, reply, question, website }  -> emails the committee inbox.
// "website" is a hidden honeypot field: real people leave it empty.
import nodemailer from "nodemailer";
import { isEmail } from "./_lib/mail.js";

const hits = new Map();
function allow(ip) {
  const now = Date.now();
  const list = (hits.get(ip) || []).filter((t) => now - t < 10 * 60000);
  list.push(now);
  hits.set(ip, list);
  if (hits.size > 3000) hits.clear();
  return list.length <= 3;
}
const esc = (s) => String(s || "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  const body = req.body || {};
  if (body.website) return res.status(200).json({ ok: true }); // bot: pretend it worked

  const ip = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() || "unknown";
  if (!allow(ip)) return res.status(429).json({ error: "You have sent a few questions already. Please wait a few minutes and try again." });

  const anonymous = body.anonymous === true;
  const name = anonymous ? "Anonymous" : String(body.name || "").trim().slice(0, 80);
  const reply = anonymous ? "" : String(body.reply || "").trim().slice(0, 120);
  const question = String(body.question || "").trim().slice(0, 1200);
  if (!anonymous && name.length < 2) return res.status(400).json({ error: "Please enter your name." });
  if (question.length < 5) return res.status(400).json({ error: "Please type your question." });
  const replyIsEmail = !anonymous && isEmail(reply);
  if (!anonymous && !replyIsEmail && reply.replace(/\D/g, "").length < 9) return res.status(400).json({ error: "Add an email or phone number so we can reply." });

  const user = process.env.GMAIL_USER, pass = process.env.GMAIL_APP_PASSWORD;
  if (!user || !pass) {
    console.error("Contact form: GMAIL_USER / GMAIL_APP_PASSWORD not set");
    return res.status(500).json({ error: "Sending is not available right now. Please call 0114655750." });
  }
  try {
    const t = nodemailer.createTransport({ service: "gmail", auth: { user, pass } });
    await t.sendMail({
      from: `"SHS Gala Night site" <${user}>`,
      to: user,
      ...(replyIsEmail ? { replyTo: reply } : {}),
      subject: anonymous ? "Anonymous gala question" : `Gala question from ${name}`,
      text: `From: ${name}\n${anonymous ? "No reply possible (sent anonymously)" : "Reply to: " + reply}\n\n${question}`,
      html: `<p><b>From:</b> ${esc(name)}<br>${anonymous ? "<i>No reply possible (sent anonymously)</i>" : `<b>Reply to:</b> ${esc(reply)}`}</p><p style="white-space:pre-wrap">${esc(question)}</p>`,
    });
    return res.status(200).json({ ok: true });
  } catch (e) {
    console.error("Contact email failed:", e.message);
    return res.status(500).json({ error: "Could not send your question. Please call 0114655750." });
  }
}
