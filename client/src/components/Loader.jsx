import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useTransition } from "../custom/TransitionContext";
import { brandLogoWhite as LogoWhite } from "../config/brandLogo";

/*
  Intro loader:
  1. A row of tick marks across the top fills left to right with the progress.
  2. The full-width "adway" wordmark rises in from the bottom edge.
  3. When loading is done, the wordmark flies into the navbar logo's place
     while the black screen fades, so the page appears underneath it.
*/

const MIN_DURATION = 2000; // ms the progress takes when the page is already loaded
const MAX_DURATION = 4500; // ms before we finish even if the page is still loading
const HANDOFF_MS = 1000;

const prefersReducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

// Vertical light streaks in the background: [left %, height vh, delay s]
const STREAKS = [
  [8, 34, 0.2],
  [23, 18, 1.1],
  [61, 26, 0.6],
  [79, 40, 1.6],
  [93, 22, 0.9],
];

export default function Loader() {
  const { transitioning } = useTransition();
  const [visible, setVisible] = useState(true);
  const [progress, setProgress] = useState(0);
  const [phase, setPhase] = useState("enter"); // enter | shown | handoff
  const [tickCount, setTickCount] = useState(() =>
    typeof window === "undefined"
      ? 80
      : Math.max(30, Math.min(140, Math.floor((window.innerWidth - 48) / 9))),
  );
  const [flight, setFlight] = useState(null); // transform for the handoff
  const wordmarkRef = useRef(null);

  // Hide the real navbar logo while the intro owns it.
  useLayoutEffect(() => {
    document.documentElement.dataset.intro = "playing";
    return () => {
      delete document.documentElement.dataset.intro;
    };
  }, []);

  // Keep the tick count matched to the screen width.
  useEffect(() => {
    const onResize = () =>
      setTickCount(
        Math.max(30, Math.min(140, Math.floor((window.innerWidth - 48) / 9))),
      );
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  // Wordmark rises in on the next frame.
  useEffect(() => {
    const id = requestAnimationFrame(() => setPhase("shown"));
    return () => cancelAnimationFrame(id);
  }, []);

  // Progress: runs for MIN_DURATION, waits at 92% for the window "load"
  // event, and gives up waiting at MAX_DURATION.
  useEffect(() => {
    let loaded = document.readyState === "complete";
    const onLoad = () => {
      loaded = true;
    };
    window.addEventListener("load", onLoad);

    const start = performance.now();
    let rafId;
    const tick = (now) => {
      const elapsed = now - start;
      const t = Math.min(elapsed / MIN_DURATION, 1);
      const eased = 1 - Math.pow(1 - t, 2);
      const done = t >= 1 && (loaded || elapsed >= MAX_DURATION);
      const value = done ? 100 : Math.floor(eased * 92);
      setProgress(value);
      if (!done) rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("load", onLoad);
    };
  }, []);

  // At 100%: fly the wordmark into the navbar logo, then remove the loader.
  useEffect(() => {
    if (progress < 100) return;

    const timers = [];
    timers.push(
      setTimeout(() => {
        // Measure the untransformed container so an unfinished rise-in on a
        // slow device can't throw off where the wordmark lands.
        const from = wordmarkRef.current?.parentElement?.getBoundingClientRect();
        const target = [
          ...document.querySelectorAll("[data-brand-logo]"),
        ].find((el) => el.offsetParent !== null);
        const to = target?.getBoundingClientRect();

        if (from && to && to.width > 0 && !prefersReducedMotion()) {
          setFlight({
            x: to.left - from.left,
            y: to.top - from.top,
            scale: to.width / from.width,
          });
        }
        setPhase("handoff");

        timers.push(
          setTimeout(() => {
            delete document.documentElement.dataset.intro;
            setVisible(false);
          }, HANDOFF_MS + 50),
        );
      }, 250),
    );

    return () => timers.forEach(clearTimeout);
  }, [progress]);

  const litTicks = Math.round((progress / 100) * tickCount);
  const handoff = phase === "handoff";

  return (
    <>
      {visible && (
        <div
          className="fixed inset-0 z-[99999] pointer-events-auto"
          aria-busy={!handoff}
          aria-label="Loading Adway Creations"
          role="status"
        >
          {/* Black backdrop — fades to reveal the page during the handoff */}
          <div
            className="absolute inset-0 bg-black transition-opacity ease-out"
            style={{
              opacity: handoff ? 0 : 1,
              transitionDuration: `${HANDOFF_MS * 0.8}ms`,
              transitionDelay: handoff ? `${HANDOFF_MS * 0.2}ms` : "0ms",
            }}
          />

          {/* Light streaks */}
          <div
            className={`absolute inset-0 overflow-hidden transition-opacity duration-300 ${handoff ? "opacity-0" : "opacity-100"}`}
            aria-hidden="true"
          >
            {STREAKS.map(([left, height, delay]) => (
              <span
                key={left}
                className="intro-streak absolute w-px"
                style={{
                  left: `${left}%`,
                  height: `${height}vh`,
                  bottom: `${10 + (left % 30)}vh`,
                  animationDelay: `${delay}s`,
                }}
              />
            ))}
          </div>

          {/* Tick-mark progress bar + percentage */}
          <div
            className={`absolute left-4 right-4 sm:left-6 sm:right-6 top-5 sm:top-6 transition-opacity duration-300 ${handoff ? "opacity-0" : "opacity-100"}`}
          >
            <div className="flex h-5 items-stretch justify-between" aria-hidden="true">
              {Array.from({ length: tickCount }, (_, i) => (
                <span
                  key={i}
                  className={`w-[2px] transition-colors duration-150 ${i < litTicks ? "bg-white" : "bg-white/15"}`}
                />
              ))}
            </div>
            <div className="mt-3 flex justify-between text-[11px] uppercase tracking-[0.3em] text-white/40">
              <span>Loading</span>
              <span className="tabular-nums text-white/70">
                {String(progress).padStart(3, "0")}%
              </span>
            </div>
          </div>

          {/* Wordmark */}
          <div
            className={`absolute inset-x-4 sm:inset-x-6 bottom-6 sm:bottom-8 ${handoff ? "" : "overflow-hidden"}`}
          >
            <img
              ref={wordmarkRef}
              src={LogoWhite}
              alt=""
              draggable="false"
              className="block w-full h-auto select-none origin-top-left will-change-transform"
              style={{
                transform: handoff
                  ? flight
                    ? `translate(${flight.x}px, ${flight.y}px) scale(${flight.scale})`
                    : "none"
                  : phase === "enter"
                    ? "translateY(105%)"
                    : "translateY(0)",
                opacity: handoff && !flight ? 0 : 1,
                transition: handoff
                  ? `transform ${HANDOFF_MS}ms cubic-bezier(0.76, 0, 0.24, 1), opacity 500ms ease`
                  : "transform 1200ms cubic-bezier(0.16, 1, 0.3, 1)",
              }}
            />
          </div>
        </div>
      )}

      {/* ── Route transition overlay ── */}
      <div
        className={`fixed inset-0 z-[99998] bg-black pointer-events-none transition-opacity duration-500 ${transitioning ? "opacity-100" : "opacity-0"
          }`}
      />
    </>
  );
}
