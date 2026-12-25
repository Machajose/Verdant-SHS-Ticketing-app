import React from "react";

const FAQS = [
  ["When and where is the gala?", "Friday 19 March 2027, from 6 PM till late, at Stanley Havens Hotel, Murang’a."],
  ["What is the dress code?", "Formal Vogue & a touch of white."],
  ["What does “Formal Vogue” mean?", "We deliberately did not pick one colour. Formal Vogue means come in your own best formal look, in your own style, using what you already have or can easily get, so nobody has to spend extra on a new outfit. The only touch we ask for is a little white somewhere, like a shirt, scarf, tie, shoes or accessories."],
  ["How much are tickets?", "Single KSh 900, Couple KSh 1,700, Group of 3 KSh 2,400, Group of 5 KSh 3,900. Alumni (KSh 1,000) and Lecturers and Staff (KSh 1,500) tickets are also on the buy page, so lecturers and departmental staff are welcome too."],
  ["Can I pay in parts?", <>Yes. Pay a deposit now and the rest later. Your ticket becomes valid for entry once the full amount is paid. To pay what is left, open the “Find my ticket” page at <a href="/my-pass">shs-tickets.vercel.app/my-pass</a>, then enter your order reference and phone number.</>],
  ["How do I get my ticket?", <>Once your order is fully paid, we email your ticket with a button to open and download it. If you don’t see it, check your Spam or Promotions folder. You can also get it from your class rep or from the committee, who can download it for you. You can also download it yourself: open the “Find my ticket” page at <a href="/my-pass">shs-tickets.vercel.app/my-pass</a>, enter your order reference and phone number, and press “Download ticket”.</>],
  ["I paid but I have no ticket. What now?", "Please don't pay again. Send us your order reference (it starts with GALA) using the form below, or call 0114655750."],
  ["What do I show at the door?", "The QR code on your ticket, on your phone or printed."],
  ["Who can come?", "Everyone is welcome: students from every department, other schools, alumni, lecturers and staff."],
];

export default function GalaFaq() {
  return (
    <section className="faq-box buy-card" aria-labelledby="faq-title">
      <h2 id="faq-title">Frequently asked questions</h2>
      {FAQS.map(([q, a]) => (
        <details key={q}>
          <summary>{q}</summary>
          <p>{a}</p>
        </details>
      ))}
    </section>
  );
}
