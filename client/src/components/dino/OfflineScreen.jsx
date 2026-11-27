import { useEffect, useState } from "react";
import { WifiOff, Wifi } from "lucide-react";
import DinoGame from "./DinoGame";

/*
  Full-screen "you're offline" screen with the Adway runner game.
  It opens when the browser loses its connection while the site is open,
  and offers a way back once the connection returns (it never closes
  mid-game on its own).
*/
export default function OfflineScreen() {
  const [open, setOpen] = useState(
    () => typeof navigator !== "undefined" && navigator.onLine === false,
  );
  const [online, setOnline] = useState(
    () => typeof navigator === "undefined" || navigator.onLine !== false,
  );

  useEffect(() => {
    const goOffline = () => {
      setOnline(false);
      setOpen(true);
    };
    const goOnline = () => setOnline(true);

    window.addEventListener("offline", goOffline);
    window.addEventListener("online", goOnline);
    return () => {
      window.removeEventListener("offline", goOffline);
      window.removeEventListener("online", goOnline);
    };
  }, []);

  // Stop the page behind from scrolling while the screen is up.
  useEffect(() => {
    if (!open) return;
    const html = document.documentElement;
    const previous = html.style.overflow;
    html.style.overflow = "hidden";
    return () => {
      html.style.overflow = previous;
    };
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[100000] flex flex-col items-center justify-center bg-black px-4 text-white"
      data-lenis-prevent
      role="dialog"
      aria-modal="true"
      aria-labelledby="offline-title"
    >
      <div className="mb-8 flex flex-col items-center text-center">
        {online ? (
          <Wifi className="mb-4 h-7 w-7 text-white" />
        ) : (
          <WifiOff className="mb-4 h-7 w-7 text-white/60" />
        )}
        <h2
          id="offline-title"
          className="text-2xl sm:text-3xl font-semibold tracking-tight"
        >
          {online ? "You're back online" : "You're offline"}
        </h2>
        <p className="mt-2 max-w-md text-sm text-white/50">
          {online
            ? "Finish your run, or head back to the site whenever you're ready."
            : "Check your connection. While you wait, jump the rocks — Space, ↑ or tap."}
        </p>
      </div>

      <DinoGame />

      <div className="mt-8 h-11">
        {online && (
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="rounded-full bg-white px-6 py-2.5 text-sm font-medium text-black transition-colors hover:bg-white/85"
          >
            Back to the site
          </button>
        )}
      </div>

      <span className="absolute bottom-6 text-sm tracking-[0.3em] text-white/25 select-none">
        adway
      </span>
    </div>
  );
}
