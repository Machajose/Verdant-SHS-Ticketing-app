import { useEffect, useState } from "react";
import { renderTicketCanvas } from "./downloadTicketArtwork.js";

export const GALA_DATE_LINE = "FRIDAY 19 MARCH 2027 · 6 PM TILL LATE";
export const GALA_VENUE_LINE = "STANLEY HAVENS HOTEL · MURANG’A";

// The pass on screen is the exact same image that gets downloaded, so what the
// admin sees is what the guest receives.
export default function TicketArtwork({ event, ticket, message }) {
  const [src, setSrc] = useState("");
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    setSrc(""); setFailed(false);
    renderTicketCanvas(event, ticket, message)
      .then(canvas => { if (live) setSrc(canvas.toDataURL("image/png")); })
      .catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [event, ticket.token, ticket.ticketId, ticket.fullName, ticket.ticketType, ticket.department, ticket.payment_status, message]);
  return <article className="ticket-artwork ticket-image" aria-label={event.name + " admission ticket"}>
    {src ? <img src={src} alt={`Admission pass for ${ticket.fullName}, ${ticket.ticketId}`}/> : <div className="ticket-image-wait">{failed ? "Could not draw the pass." : "Preparing pass…"}</div>}
  </article>;
}
