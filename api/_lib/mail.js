import nodemailer from "nodemailer";
import { PACKAGES } from "./packages.js";

const SITE = () => (process.env.SITE_URL || "https://shs-tickets.vercel.app").replace(/\/+$/, "");
export const isEmail = (v) => /^[^\s@]{1,64}@[^\s@]+\.[^\s@]{2,}$/.test(String(v || "").trim()) && String(v).length <= 120;
const esc = (s) => String(s || "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

function transport() {
  const user = process.env.GMAIL_USER, pass = process.env.GMAIL_APP_PASSWORD;
  if (!user || !pass) return null;
  return { user, t: nodemailer.createTransport({ service: "gmail", auth: { user, pass } }) };
}

function html(name, intro, passes) {
  const rows = passes.map((p) => `
    <tr><td style="padding:14px 0;border-top:1px solid #1f6a49">
      <div style="font:700 17px Georgia,serif;color:#fff8e1">${esc(p.full_name)}</div>
      <div style="font:600 13px Arial,sans-serif;color:#bcd6c3;letter-spacing:1px;margin:3px 0 10px">${esc(p.ticket_code)}</div>
      <a href="${SITE()}/my-pass?pass=${encodeURIComponent(p.qr_token)}" style="display:inline-block;background:#e8c46a;color:#06261b;font:700 14px Arial,sans-serif;padding:11px 20px;border-radius:24px;text-decoration:none">Open &amp; download ticket</a>
    </td></tr>`).join("");
  return `<div style="background:#eef3ef;padding:24px 12px"><table align="center" width="100%" style="max-width:520px;background:#0b3d2a;border:2px solid #e8c46a;border-radius:16px;padding:28px 26px;color:#f6efd8"><tr><td>
    <div style="font:600 12px Arial,sans-serif;letter-spacing:3px;color:#e8c46a;text-align:center">SCHOOL OF HEALTH SCIENCES</div>
    <div style="font:700 34px Georgia,serif;color:#e8c46a;text-align:center;margin:8px 0 2px">Gala Night</div>
    <div style="font:italic 16px Georgia,serif;text-align:center;color:#d9ead9">Healing Hands, Elegant Hearts</div>
    <p style="font:16px/1.5 Georgia,serif;margin:22px 0 6px">Hello ${esc(name)},</p>
    <p style="font:16px/1.5 Georgia,serif;margin:0 0 14px">${intro}</p>
    <table width="100%">${rows}</table>
    <p style="font:15px/1.5 Georgia,serif;margin:18px 0 0;border-top:1px solid #1f6a49;padding-top:14px"><b>Friday 19 March 2027</b>, 6 PM till late<br>Stanley Havens Hotel, Murang’a<br>Dress code: Formal Vogue &amp; a touch of white</p>
    <p style="font:13px/1.5 Arial,sans-serif;color:#bcd6c3;margin:16px 0 0">Show the QR code on your ticket at the door. Questions? Reply to this email or call 0114655750.</p>
  </td></tr></table></div>`;
}

// Sends the buyer one email with every pass, and each guest who gave their own address their own pass.
export async function sendPassEmails(order, passes) {
  const mail = transport();
  if (!mail) { console.error("Email not configured: set GMAIL_USER and GMAIL_APP_PASSWORD"); return; }
  const from = `"SHS Gala Night" <${mail.user}>`;
  const attendees = Array.isArray(order.attendees) ? order.attendees : [];
  const sentTo = new Set();
  const jobs = [];
  const send = (to, name, intro, list, subject) => {
    if (!isEmail(to) || sentTo.has(to.toLowerCase())) return;
    sentTo.add(to.toLowerCase());
    jobs.push(mail.t.sendMail({ from, to, replyTo: mail.user, subject, html: html(name, intro, list) })
      .catch((e) => console.error("Email failed for", to, e.message)));
  };
  // guests with their own address
  passes.forEach((p, i) => {
    const at = attendees.find((a) => String(a?.fullName || "").trim() === p.full_name) || attendees[i];
    const to = String(at?.email || "").trim();
    if (to && to.toLowerCase() !== String(order.email || "").trim().toLowerCase()) {
      send(to, p.full_name, "Your payment is complete and your Gala Night ticket is ready.", [p], "Your SHS Gala Night ticket");
    }
  });
  send(String(order.email || "").trim(), order.buyer_name || "there",
    passes.length > 1 ? "Your payment is complete. Here are your tickets, one for each guest." : "Your payment is complete and your Gala Night ticket is ready.",
    passes, passes.length > 1 ? "Your SHS Gala Night tickets" : "Your SHS Gala Night ticket");
  await Promise.all(jobs);
}
