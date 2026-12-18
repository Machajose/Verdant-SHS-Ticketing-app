import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";

const posters = [
  { src: "/images/shs-gala-poster-crimson.jpg", alt: "School of Health Sciences Gala poster in crimson, Formal Vogue, Friday 19 March 2027" },
  { src: "/images/shs-gala-poster-emerald.jpg", alt: "School of Health Sciences Gala poster in emerald, Formal Vogue, Friday 19 March 2027" },
];
const SHUFFLE_MS = 5000;

export default function HeroPoster({ event }) {
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(() => Math.floor(Math.random() * posters.length));
  const triggerRef = useRef(null);
  const closeRef = useRef(null);

  useEffect(() => {
    if (open || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return undefined;
    const timer = setInterval(() => setIndex((i) => (i + 1) % posters.length), SHUFFLE_MS);
    return () => clearInterval(timer);
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const previousOverflow = document.body.style.overflow;
    const handleKeyDown = (keyboardEvent) => {
      if (keyboardEvent.key === "Escape") setOpen(false);
    };
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", handleKeyDown);
    closeRef.current?.focus();
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
      triggerRef.current?.focus();
    };
  }, [open]);

  return (
    <>
      <div className="hero-poster-area">
        <button
          ref={triggerRef}
          type="button"
          className="hero-poster-ticket"
          onClick={() => setOpen(true)}
          aria-label="Open the full gala poster"
          title="Open full poster"
        >
          <img key={index} className="hero-poster-image hero-poster-fade" src={posters[index].src} alt={posters[index].alt} />
          <span className="hero-poster-perforation" aria-hidden="true" />
          <span className="hero-poster-notch hero-poster-notch-left" aria-hidden="true" />
          <span className="hero-poster-notch hero-poster-notch-right" aria-hidden="true" />
          <span className="hero-poster-stub">
            <strong>ADMIT</strong>
            <span>{event.shortDate || "Friday · March 19th 2027"}</span>
            <span>{event.venue}</span>
          </span>
        </button>
      </div>

      {open && (
        <div className="hero-poster-lightbox" role="presentation" onMouseDown={(mouseEvent) => mouseEvent.target === mouseEvent.currentTarget && setOpen(false)}>
          <section className="hero-poster-dialog" role="dialog" aria-modal="true" aria-labelledby="hero-poster-dialog-title">
            <h2 id="hero-poster-dialog-title" className="sr-only">Gala poster</h2>
            <button ref={closeRef} className="hero-poster-close" type="button" onClick={() => setOpen(false)} aria-label="Close poster"><X size={22} /></button>
            <img src={posters[index].src} alt={posters[index].alt} />
          </section>
        </div>
      )}
    </>
  );
}
