/* eslint-disable react-refresh/only-export-components -- shared kit: components plus small helpers */
/*
  Toasts and confirm dialogs for the admin panel.
  - const toast = useToast();  toast.success("Saved")  toast.error("Failed", detail)
  - const confirm = useConfirm(); if (await confirm({ title, message, danger: true })) …
*/
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { CheckCircle2, AlertTriangle, Info, X } from "lucide-react";
import { Button, cx } from "./ui";

const FeedbackContext = createContext(null);

let toastId = 0;

export function AdminFeedbackProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const [dialog, setDialog] = useState(null);

  const dismiss = useCallback((id) => {
    setToasts((list) => list.map((t) => (t.id === id ? { ...t, leaving: true } : t)));
    setTimeout(() => setToasts((list) => list.filter((t) => t.id !== id)), 200);
  }, []);

  const push = useCallback(
    (type, title, description, options = {}) => {
      const id = ++toastId;
      setToasts((list) => [...list.slice(-3), { id, type, title, description, ...options }]);
      setTimeout(() => dismiss(id), options.duration || (type === "error" ? 6000 : 3500));
      return id;
    },
    [dismiss],
  );

  const toastApi = useMemo(
    () => ({
      success: (t, d, o) => push("success", t, d, o),
      error: (t, d, o) => push("error", t, d, o),
      info: (t, d, o) => push("info", t, d, o),
    }),
    [push],
  );

  const confirm = useCallback(
    (options) =>
      new Promise((resolve) => {
        setDialog({ ...options, resolve });
      }),
    [],
  );

  const closeDialog = (result) => {
    dialog?.resolve(result);
    setDialog(null);
  };

  return (
    <FeedbackContext.Provider value={{ toast: toastApi, confirm }}>
      {children}

      {/* Toast stack */}
      <div className="pointer-events-none fixed left-1/2 top-4 z-[200] flex w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 flex-col gap-2">
        {toasts.map((t) => (
          <Toast key={t.id} toast={t} onClose={() => dismiss(t.id)} />
        ))}
      </div>

      {dialog && <ConfirmDialog dialog={dialog} onClose={closeDialog} />}
    </FeedbackContext.Provider>
  );
}

const TOAST_ICONS = {
  success: { icon: CheckCircle2, className: "text-emerald-300" },
  error: { icon: AlertTriangle, className: "text-rose-300" },
  info: { icon: Info, className: "text-white/70" },
};

function Toast({ toast, onClose }) {
  const { icon: Icon, className } = TOAST_ICONS[toast.type];
  return (
    <div
      role={toast.type === "error" ? "alert" : "status"}
      className={cx(
        "pointer-events-auto flex items-start gap-3 rounded-2xl border border-white/10 bg-neutral-900/95 p-4 shadow-2xl shadow-black/60 backdrop-blur-xl",
        toast.leaving ? "admin-toast-out" : "admin-toast-in",
      )}
    >
      <Icon className={cx("mt-0.5 h-4 w-4 shrink-0", className)} />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-white">{toast.title}</p>
        {toast.description && (
          <p className="mt-0.5 text-xs text-white/50 break-words">{toast.description}</p>
        )}
        {toast.action && (
          <button
            type="button"
            onClick={() => {
              toast.action.onClick();
              onClose();
            }}
            className="mt-2 text-xs font-semibold text-white underline underline-offset-4 hover:text-white/70"
          >
            {toast.action.label}
          </button>
        )}
      </div>
      <button
        type="button"
        onClick={onClose}
        aria-label="Dismiss"
        className="rounded-md p-0.5 text-white/35 hover:text-white"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

function ConfirmDialog({ dialog, onClose }) {
  const confirmRef = useRef(null);

  useEffect(() => {
    confirmRef.current?.focus();
    const onKey = (e) => {
      if (e.key === "Escape") onClose(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[210] flex items-end justify-center p-4 sm:items-center"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="admin-confirm-title"
    >
      <div className="admin-fade-in absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => onClose(false)} />
      <div className="admin-pop-in relative w-full max-w-md rounded-2xl border border-white/10 bg-neutral-900 p-6 shadow-2xl">
        <div className="flex gap-4">
          {dialog.danger && (
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-rose-500/10">
              <AlertTriangle className="h-5 w-5 text-rose-300" />
            </div>
          )}
          <div className="min-w-0">
            <h3 id="admin-confirm-title" className="text-base font-semibold text-white">
              {dialog.title || "Are you sure?"}
            </h3>
            {dialog.message && (
              <p className="mt-1.5 text-sm text-white/55 break-words">{dialog.message}</p>
            )}
          </div>
        </div>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => onClose(false)}>
            {dialog.cancelLabel || "Cancel"}
          </Button>
          <Button
            ref={confirmRef}
            variant={dialog.danger ? "danger" : "primary"}
            onClick={() => onClose(true)}
          >
            {dialog.confirmLabel || (dialog.danger ? "Delete" : "Confirm")}
          </Button>
        </div>
      </div>
    </div>
  );
}

export function useToast() {
  return useContext(FeedbackContext).toast;
}

export function useConfirm() {
  return useContext(FeedbackContext).confirm;
}
