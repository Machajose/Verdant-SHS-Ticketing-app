export const GALA_DATE_LINE = "FRIDAY 12 MARCH 2027 · 6 PM TILL LATE"
export const GALA_VENUE_LINE = "STANLEY HAVENS HOTEL · MURANG’A";;

export default function TicketArtwork({event,ticket,message}) {
  const guests = ticket.guestCount;
  return <article className="ticket-artwork" aria-label={event.name+" admission ticket"}>
    <section className="ticket-face">
      <div className="ticket-pattern" aria-hidden="true"/>
      <div className="ticket-event-heading">
        <span className="ticket-university">MURANG’A UNIVERSITY OF TECHNOLOGY</span>
        <span className="ticket-school">SCHOOL OF HEALTH SCIENCES</span>
        <span className="ticket-rule" aria-hidden="true"/>
        <span className="ticket-kicker">ANNUAL GALA NIGHT · A TOUCH OF WHITE</span>
        <h2>Healing Hands.<em>Elegant Hearts.</em></h2>
        <p>{GALA_DATE_LINE}<br/>{GALA_VENUE_LINE}</p>
      </div>
      <div className="ticket-guest-panel">
        <div className="ticket-eyebrow"><b>{ticket.ticketType}</b><i/>{ticket.department}<i/>{ticket.ticketId}</div>
        <h3>{ticket.fullName}</h3>
        <p>{message}</p>
        {ticket.payment_status !== "paid" && ticket.payment_status !== "confirmed" && <div className="ticket-pending-mark">PAYMENT PENDING · NOT VALID FOR ENTRY</div>}
      </div>
    </section>
    <aside className="ticket-stub">
      <span className="ticket-stub-kicker">ADMIT ONE</span>
      <div className="ticket-qr-frame"><img src={ticket.qr} alt={"QR code for ticket "+ticket.ticketId}/></div>
      <strong>SCAN AT THE DOOR</strong>
      <span className="ticket-stub-code">{ticket.ticketId}</span>
      <span className="ticket-stub-count">{guests} {guests===1?"ADMISSION":"ADMISSIONS"}</span>
    </aside>
  </article>;
}
