import { useEffect } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { cx } from "./ui";

/*
  Slide-in side panel for record details.
  <Drawer open={!!item} onClose={…} title="…" subtitle="…" footer={…}>…</Drawer>
*/
export default function Drawer({
  open,
  onClose,
  title,
  subtitle,
  headerExtra,
  footer,
  width = "max-w-lg",
  children,
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (!open) return null;

  // Portal to <body> so page transforms (entrance animations) can't clip it.
  return createPortal(
    <div className="fixed inset-0 z-[150]" role="dialog" aria-modal="true" aria-label={typeof title === "string" ? title : "Details"}>
      <div className="admin-fade-in absolute inset-0 bg-black/60 backdrop-blur-[2px]" onClick={onClose} />
      <aside
        className={cx(
          "admin-slide-in absolute inset-y-0 right-0 flex w-full flex-col border-l border-white/10 bg-neutral-950 shadow-2xl shadow-black",
          width,
        )}
      >
        <header className="flex items-start gap-3 border-b border-white/[0.07] px-5 py-4 sm:px-6">
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-lg font-semibold text-white">{title}</h2>
            {subtitle && <p className="mt-0.5 truncate text-sm text-white/45">{subtitle}</p>}
            {headerExtra && <div className="mt-3">{headerExtra}</div>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close panel"
            className="rounded-lg p-1.5 text-white/45 transition-colors hover:bg-white/[0.08] hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </header>
        <div className="flex-1 overflow-y-auto px-5 py-4 sm:px-6" data-lenis-prevent>
          {children}
        </div>
        {footer && (
          <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-white/[0.07] px-5 py-4 sm:px-6">
            {footer}
          </footer>
        )}
      </aside>
    </div>,
    document.body,
  );
}
