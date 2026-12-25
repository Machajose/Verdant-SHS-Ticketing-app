import React, { useEffect, useRef } from "react";

// Slow, scrolling EEG-style traces behind the public pages. Decorative only.
const TRACES = [
  { y: 0.07, amp: 14, speed: 38, color: "47,191,134", a: 0.5, seed: 1.3 },
  { y: 0.20, amp: 20, speed: 52, color: "232,196,106", a: 0.42, seed: 4.1 },
  { y: 0.33, amp: 13, speed: 30, color: "47,191,134", a: 0.5, seed: 7.7 },
  { y: 0.46, amp: 18, speed: 45, color: "232,196,106", a: 0.4, seed: 2.9 },
  { y: 0.59, amp: 15, speed: 34, color: "47,191,134", a: 0.5, seed: 5.2 },
  { y: 0.72, amp: 21, speed: 48, color: "232,196,106", a: 0.4, seed: 8.6 },
  { y: 0.85, amp: 13, speed: 28, color: "47,191,134", a: 0.5, seed: 3.4 },
  { y: 0.95, amp: 16, speed: 41, color: "232,196,106", a: 0.38, seed: 6.1 },
];

// Sum of a few sines at awkward ratios, plus a periodic burst, reads as brain-wave noise.
function signal(x, t, tr) {
  const p = x + t * tr.speed;
  const burst = Math.pow(Math.max(0, Math.sin(p / 430 + tr.seed)), 6);
  return (
    Math.sin(p / 23 + tr.seed) * 0.5 +
    Math.sin(p / 9.1 + tr.seed * 2) * 0.28 +
    Math.sin(p / 4.3 + tr.seed * 3) * 0.16 * (0.5 + burst * 1.6) +
    Math.sin(p / 61 + tr.seed) * 0.45 +
    burst * Math.sin(p / 3.1) * 0.55
  );
}

export default function EegBackground() {
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas.getContext("2d");
    if (!ctx) return undefined;
    const still = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w = 0, h = 0, raf = 0, last = 0, t = 0;

    const size = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth; h = window.innerHeight;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      ctx.lineWidth = w < 700 ? 2 : 1.6; ctx.lineJoin = "round";
      for (const tr of TRACES) {
        const base = h * tr.y;
        ctx.beginPath();
        for (let x = 0; x <= w; x += 3) {
          const y = base + signal(x, t, tr) * tr.amp;
          x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
        }
        // fade the line in and out at the screen edges
        const g = ctx.createLinearGradient(0, 0, w, 0);
        g.addColorStop(0, `rgba(${tr.color},0)`);
        g.addColorStop(w < 700 ? 0.03 : 0.15, `rgba(${tr.color},${tr.a})`);
        g.addColorStop(w < 700 ? 0.97 : 0.85, `rgba(${tr.color},${tr.a})`);
        g.addColorStop(1, `rgba(${tr.color},0)`);
        ctx.strokeStyle = g; ctx.stroke();
      }
    };
    const frame = (now) => {
      raf = requestAnimationFrame(frame);
      if (now - last < 33) return; // about 30 frames a second is plenty
      t += (last ? Math.min(now - last, 100) : 33) / 1000; last = now;
      draw();
    };
    size(); draw();
    if (!still) raf = requestAnimationFrame(frame);
    const onResize = () => { size(); draw(); };
    const onVis = () => {
      if (still) return;
      cancelAnimationFrame(raf); last = 0;
      if (!document.hidden) raf = requestAnimationFrame(frame);
    };
    window.addEventListener("resize", onResize);
    document.addEventListener("visibilitychange", onVis);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", onResize); document.removeEventListener("visibilitychange", onVis); };
  }, []);
  return <canvas ref={ref} className="eeg-bg" aria-hidden="true" />;
}
