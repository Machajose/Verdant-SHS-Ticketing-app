// M-Pesa confirmation codes are 10 characters long, letters and digits only
// (e.g. SHK4X9ABCD). Staff often paste the whole confirmation SMS, so we pull
// the code out of it ("SHK4X9ABCD Confirmed. Ksh900.00 paid to ...").
export const MPESA_CODE_PATTERN = /^[A-Z0-9]{10}$/;
export const MPESA_CODE_HINT = "10 letters and numbers, e.g. SHK4X9ABCD";

export function cleanMpesaInput(value) {
  const text = String(value || "").toUpperCase();
  const fromSms = text.match(/\b([A-Z0-9]{10})\s+CONFIRMED\b/);
  if (fromSms) return fromSms[1];
  return text.replace(/[^A-Z0-9]/g, "").slice(0, 10);
}

export function isValidMpesaCode(code) {
  const value = String(code || "").trim().toUpperCase();
  return MPESA_CODE_PATTERN.test(value) && !/^(.)\1{9}$/.test(value);
}
