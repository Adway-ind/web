import { useEffect, useRef, useState } from "react";
import { createSnowScene } from "./snow/snowScene";
import { isChristmasTheme } from "../config/season";

/*
  Christmas snow over the public website, with Santa sweeping it away now and then
  (the scene itself is in ./snow/snowScene.js).
  - Shows from 1 December to 6 January only (visitor's local date, see config/season.js),
    then stops by itself and comes back next December.
    ?xmas=1 / ?xmas=0 preview the whole Christmas theme; ?snow=1 / ?snow=0 just the snow.
  - mix-blend-mode: difference makes everything white on dark sections and dark on light ones.
  - Doesn't catch clicks, pauses when the tab is hidden, uses fewer flakes on phones,
    and stays off for visitors who ask for reduced motion.
*/

const shouldSnow = () => {
  if (typeof window === "undefined") return false;
  const param = new URLSearchParams(window.location.search).get("snow");
  if (param === "0") return false;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return false;
  // Same season rule as the Christmas logo (?xmas=1 / ?xmas=0 preview both).
  return param === "1" || isChristmasTheme();
};

export default function Snowfall() {
  const [enabled] = useState(shouldSnow);
  const canvasRef = useRef(null);

  useEffect(() => {
    if (!enabled) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    const scene = createSnowScene(ctx);
    let rafId = 0;
    let last = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(window.innerWidth * dpr);
      canvas.height = Math.round(window.innerHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      scene.resize(window.innerWidth, window.innerHeight);
    };

    const frame = (now) => {
      const dt = Math.min(0.05, (now - (last || now)) / 1000);
      last = now;
      scene.step(dt);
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
