// Single source of truth for server-side prices. Must match the SQL price check.
export const EVENT_ID = "6d36a74f-a976-44c4-aef4-200f6b2d0400";

export const PACKAGES = {
  single:   { label: "Single",        amount: 900,  guests: 1 },
  couple:   { label: "Couple",        amount: 1700, guests: 2 },
  group_3:  { label: "Group of 3",    amount: 2400, guests: 3 },
  group_5:  { label: "Group of 5",    amount: 3900, guests: 5 },
  alumni:   { label: "Alumni",        amount: 1000, guests: 1 },
  lecturer: { label: "Lecturers and Staff",      amount: 1500, guests: 1 },
};

export const DEPARTMENTS = [
  "Medical Laboratory Sciences",
  "Nursing",
  "Clinical Medicine",
  "Public Health",
  "Community Health",
  "Other school at MUT",
  "Another university or college",
  "Friend or guest (not a student)",
];

// Accepts 07XXXXXXXX, 01XXXXXXXX, 7XXXXXXXX, +2547XXXXXXXX, 2547XXXXXXXX
export function normalizePhone(input) {
  let p = String(input || "").replace(/[\s-]/g, "");
  if (p.startsWith("+")) p = p.slice(1);
  if (p.startsWith("0")) p = "254" + p.slice(1);
  else if (/^[17]\d{8}$/.test(p)) p = "254" + p;
  return /^254[17]\d{8}$/.test(p) ? p : null;
}

// Instalments: smallest payment allowed (or the remaining balance if it is lower)
// Set MIN_PAYMENT in Vercel to change it (for example 10 while testing). Defaults to 300.
export function minPayment() {
  const n = Math.round(Number(process.env.MIN_PAYMENT));
  return Number.isFinite(n) && n >= 1 ? n : 300;
}
// Full balance is expected two weeks before the gala (19 March 2027)
export const BALANCE_DEADLINE = "5 March 2027";

export function paymentLimits(remaining) {
  const max = Math.round(remaining);
  const min = Math.min(minPayment(), max);
  return { min, max };
}
