import { useEffect, useRef, useState } from "react";

/*
  Christmas snowfall over the public website.
  - Shows from 1 December to 6 January only (visitor's local date), then stops by itself.
    Add ?snow=1 to any page to preview it at other times, or ?snow=0 to hide it.
  - mix-blend-mode: difference makes the flakes white on dark sections and dark on white ones.
  - Doesn't catch clicks, pauses when the tab is hidden, uses fewer flakes on phones,
    and stays off for visitors who ask for reduced motion.
*/

const inSeason = (date = new Date()) => {
  const month = date.getMonth(); // 0 = January
  const day = date.getDate();
  return month === 11 || (month === 0 && day <= 6);
};

const shouldSnow = () => {
  if (typeof window === "undefined") return false;
  const param = new URLSearchParams(window.location.search).get("snow");
  if (param === "0") return false;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return false;
  return param === "1" || inSeason();
};

export default function Snowfall() {
  const [enabled] = useState(shouldSnow);
  const canvasRef = useRef(null);

  useEffect(() => {
    if (!enabled) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    let width = 0;
    let height = 0;
    let flakes = [];
    let rafId = 0;
    let last = 0;

    const makeFlake = (anywhere) => {
      const r = Math.random() * 2.2 + 0.8; // radius 0.8–3px
      return {
        x: Math.random() * width,
        y: anywhere ? Math.random() * height : -10 - Math.random() * height * 0.3,
        r,
        speed: 18 + r * 14 + Math.random() * 12, // px per second; bigger flakes fall faster
        drift: Math.random() * Math.PI * 2,
        sway: 10 + Math.random() * 25,
        alpha: 0.35 + Math.random() * 0.5,
      };
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      // About one flake per 12,000 px², capped: ~25 on a phone, ~90 on a laptop.
      const target = Math.min(110, Math.max(20, Math.round((width * height) / 12000)));
      while (flakes.length < target) flakes.push(makeFlake(true));
      flakes.length = target;
    };

    const frame = (now) => {
      const dt = Math.min(0.05, (now - (last || now)) / 1000);
      last = now;
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = "#fff";
      for (const f of flakes) {
        f.y += f.speed * dt;
        f.drift += dt * 0.8;
        const x = f.x + Math.sin(f.drift) * f.sway;
        if (f.y - f.r > height) Object.assign(f, makeFlake(false), { y: -f.r });
        ctx.globalAlpha = f.alpha;
        ctx.beginPath();
        ctx.arc(x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      rafId = requestAnimationFrame(frame);
    };

    const onVisibility = () => {
      cancelAnimationFrame(rafId);
      if (document.visibilityState === "visible") {
        last = 0;
        rafId = requestAnimationFrame(frame);
      }
    };

    resize();
    rafId = requestAnimationFrame(frame);
    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [enabled]);

  if (!enabled) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[9000] h-full w-full mix-blend-difference"
    />
  );
}
