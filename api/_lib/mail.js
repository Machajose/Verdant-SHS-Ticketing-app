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

function plain(name, intro, passes) {
  return `Hello ${name},\n\n${intro}\n\n` + passes.map((p) => `${p.full_name} (${p.ticket_code}): ${SITE()}/my-pass?pass=${p.qr_token}`).join("\n") +
    "\n\nFriday 19 March 2027, 6 PM till late\nStanley Havens Hotel, Murang'a\nDress code: Formal Vogue & a touch of white\n\nShow the QR code on your ticket at the door.\nSHS Gala Night committee, 0114655750";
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
    jobs.push(mail.t.sendMail({ from, to, replyTo: mail.user, subject, html: html(name, intro, list), text: plain(name, intro, list) })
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

const money = (n) => "KSh " + Number(n).toLocaleString("en-KE");

// Receipt sent after each payment that leaves a balance.
export async function sendReceiptEmail(order, { amount, paid, due, code }) {
  const mail = transport();
  const to = String(order.email || "").trim();
  if (!mail || !isEmail(to)) { console.error(!mail ? "Email not configured: set GMAIL_USER and GMAIL_APP_PASSWORD" : "No valid buyer email on the order: " + JSON.stringify(to)); return; }
  const balance = Math.max(Number(due) - Number(paid), 0);
  const body = `<div style="background:#eef3ef;padding:24px 12px"><table align="center" width="100%" style="max-width:520px;background:#0b3d2a;border:2px solid #e8c46a;border-radius:16px;padding:28px 26px;color:#f6efd8"><tr><td>
    <div style="font:600 12px Arial,sans-serif;letter-spacing:3px;color:#e8c46a;text-align:center">SCHOOL OF HEALTH SCIENCES</div>
    <div style="font:700 34px Georgia,serif;color:#e8c46a;text-align:center;margin:8px 0 2px">Gala Night</div>
    <p style="font:16px/1.5 Georgia,serif;margin:22px 0 10px">Hello ${esc(order.buyer_name || "there")}, we have received your payment of <b>${money(amount)}</b> (M-Pesa ${esc(code)}). Thank you.</p>
    <table width="100%" style="font:15px/1.8 Georgia,serif;border-top:1px solid #1f6a49;border-bottom:1px solid #1f6a49;margin:8px 0 16px">
      <tr><td>Order reference</td><td align="right"><b>${esc(order.external_reference)}</b></td></tr>
      <tr><td>Paid so far</td><td align="right">${money(paid)} of ${money(due)}</td></tr>
      <tr><td>Balance</td><td align="right"><b>${money(balance)}</b></td></tr>
    </table>
    <p style="font:15px/1.5 Georgia,serif;margin:0 0 16px">Your ticket is emailed to you as soon as the order is fully paid.</p>
    <a href="${SITE()}/my-pass" style="display:inline-block;background:#e8c46a;color:#06261b;font:700 14px Arial,sans-serif;padding:11px 20px;border-radius:24px;text-decoration:none">Pay the balance</a>
    <p style="font:13px/1.5 Arial,sans-serif;color:#bcd6c3;margin:16px 0 0">Use your order reference and the phone number you paid with. Questions? Call 0114655750.</p>
  </td></tr></table></div>`;
  try {
    await mail.t.sendMail({ from: `"SHS Gala Night" <${mail.user}>`, to, replyTo: mail.user, subject: `Payment received · balance ${money(balance)}`, html: body,
      text: `Hello ${order.buyer_name || "there"},\n\nWe received your payment of ${money(amount)} (M-Pesa ${code}).\nOrder ${order.external_reference}: paid ${money(paid)} of ${money(due)}. Balance ${money(balance)}.\nPay the balance any time at ${SITE()}/my-pass using your order reference and phone number. Your ticket is emailed once the order is fully paid.\n\nSHS Gala Night committee, 0114655750` });
    console.log("Receipt email sent to", to);
  } catch (e) { console.error("Receipt email failed for", to, e.message); }
}
