/* eslint-disable react-refresh/only-export-components -- shared kit: components plus small helpers */
/*
  Adway admin UI kit — mono dark.
  Black / white / greys everywhere; colour only carries meaning (status).
*/
import { forwardRef } from "react";
import { Loader2, Search, X, ChevronDown } from "lucide-react";

export const cx = (...parts) => parts.filter(Boolean).join(" ");

/* ── Buttons ── */
const BUTTON_VARIANTS = {
  primary:
    "bg-white text-black hover:bg-white/85 disabled:bg-white/30 disabled:text-black/50",
  secondary:
    "bg-white/[0.06] text-white border border-white/10 hover:bg-white/[0.1] hover:border-white/20",
  ghost: "text-white/60 hover:text-white hover:bg-white/[0.06]",
  danger:
    "bg-rose-500/10 text-rose-300 border border-rose-500/20 hover:bg-rose-500/20 hover:text-rose-200",
};
const BUTTON_SIZES = {
  sm: "h-8 px-3 text-xs gap-1.5",
  md: "h-10 px-4 text-sm gap-2",
  lg: "h-11 px-5 text-sm gap-2",
};

export const Button = forwardRef(function Button(
  {
    variant = "secondary",
    size = "md",
    icon: Icon,
    loading = false,
    className = "",
    children,
    ...props
  },
  ref,
) {
  return (
    <button
      ref={ref}
      type="button"
      {...props}
      disabled={props.disabled || loading}
      className={cx(
        "inline-flex items-center justify-center rounded-xl font-medium transition-all duration-150 active:scale-[0.97] disabled:cursor-not-allowed disabled:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40",
        BUTTON_VARIANTS[variant],
        BUTTON_SIZES[size],
        className,
      )}
    >
      {loading ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : (
        Icon && <Icon className="h-4 w-4 shrink-0" />
      )}
      {children}
    </button>
  );
});

export function IconButton({
  icon: Icon,
  label,
  tone = "default",
  className = "",
  ...props
}) {
  const tones = {
    default: "text-white/45 hover:text-white hover:bg-white/[0.08]",
    danger: "text-white/45 hover:text-rose-300 hover:bg-rose-500/10",
  };
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      {...props}
      className={cx(
        "inline-flex h-8 w-8 items-center justify-center rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 disabled:opacity-40",
        tones[tone],
        className,
      )}
    >
      <Icon className="h-4 w-4" />
    </button>
  );
}

/* ── Surfaces ── */
export function Card({ className = "", interactive = false, children, ...props }) {
  return (
    <div
      {...props}
      className={cx(
        "rounded-2xl border border-white/[0.07] bg-white/[0.025]",
        interactive &&
          "transition-all duration-200 hover:border-white/15 hover:bg-white/[0.04]",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function PageHeader({ title, description, actions, meta }) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <div className="flex items-center gap-3">
          <h1 className="text-2xl sm:text-[28px] font-semibold tracking-tight text-white">
            {title}
          </h1>
          {meta}
        </div>
        {description && (
          <p className="mt-1 text-sm text-white/45">{description}</p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function SectionTitle({ children, action }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h2 className="text-sm font-semibold text-white">{children}</h2>
      {action}
    </div>
  );
}

/* ── Form controls ── */
export const inputClass =
  "w-full rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5 text-sm text-white placeholder:text-white/30 outline-none transition-colors focus:border-white/30 focus:bg-white/[0.06] disabled:opacity-50";

export const Input = forwardRef(function Input({ className = "", ...props }, ref) {
  return <input ref={ref} {...props} className={cx(inputClass, className)} />;
});

export const Textarea = forwardRef(function Textarea(
  { className = "", ...props },
  ref,
) {
  return (
    <textarea
      ref={ref}
      {...props}
      className={cx(inputClass, "min-h-[110px] resize-y leading-relaxed", className)}
    />
  );
});

export function Select({ className = "", children, ...props }) {
  return (
    <div className={cx("relative", className)}>
      <select
        {...props}
        className={cx(inputClass, "appearance-none pr-9 cursor-pointer [&>option]:bg-neutral-900")}
      >
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/35" />
    </div>
  );
}

export function Field({ label, hint, error, required, children, className = "" }) {
  return (
    <label className={cx("block", className)}>
      {label && (
        <span className="mb-1.5 block text-xs font-medium text-white/60">
          {label}
          {required && <span className="ml-0.5 text-white/40">*</span>}
        </span>
      )}
      {children}
      {error ? (
        <span className="mt-1.5 block text-xs text-rose-300">{error}</span>
      ) : (
        hint && <span className="mt-1.5 block text-xs text-white/35">{hint}</span>
      )}
    </label>
  );
}

export function SearchInput({ value, onChange, placeholder = "Search…", className = "" }) {
  return (
    <div className={cx("relative", className)}>
      <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/35" />
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={cx(inputClass, "pl-10 pr-9")}
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label="Clear search"
          className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-white/35 hover:text-white"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}

export function Toggle({ checked, onChange, label, disabled }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cx(
        "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 disabled:opacity-40",
        checked ? "border-white bg-white" : "border-white/15 bg-white/[0.06]",
      )}
    >
      <span
        className={cx(
          "inline-block h-4 w-4 rounded-full transition-transform",
          checked ? "translate-x-6 bg-black" : "translate-x-1 bg-white/60",
        )}
      />
    </button>
  );
}

/* ── Filter chips (segmented) ── */
export function Tabs({ value, onChange, options }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((opt) => {
        const active = value === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            className={cx(
              "inline-flex h-8 items-center gap-1.5 rounded-full border px-3.5 text-xs font-medium capitalize transition-all",
              active
                ? "border-white bg-white text-black"
                : "border-white/10 text-white/55 hover:border-white/25 hover:text-white",
            )}
          >
            {opt.label}
            {opt.count !== undefined && (
              <span
                className={cx(
                  "rounded-full px-1.5 text-[10px] tabular-nums",
                  active ? "bg-black/10 text-black/70" : "bg-white/[0.08] text-white/50",
                )}
              >
                {opt.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/* ── Status ── */
export const STATUS_TONES = {
  new: "bg-sky-400/10 text-sky-300 ring-sky-400/20",
  unread: "bg-sky-400/10 text-sky-300 ring-sky-400/20",
  reviewed: "bg-amber-400/10 text-amber-300 ring-amber-400/20",
  pending: "bg-amber-400/10 text-amber-300 ring-amber-400/20",
  shortlisted: "bg-violet-400/10 text-violet-300 ring-violet-400/20",
  rejected: "bg-rose-400/10 text-rose-300 ring-rose-400/20",
  hired: "bg-emerald-400/10 text-emerald-300 ring-emerald-400/20",
  read: "bg-white/[0.06] text-white/55 ring-white/10",
  published: "bg-emerald-400/10 text-emerald-300 ring-emerald-400/20",
  draft: "bg-white/[0.06] text-white/55 ring-white/10",
  featured: "bg-white text-black ring-white",
  active: "bg-emerald-400/10 text-emerald-300 ring-emerald-400/20",
  inactive: "bg-white/[0.06] text-white/45 ring-white/10",
};

export function Badge({ tone, children, className = "", dot = false }) {
  const key = String(tone || children || "").toLowerCase();
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-medium capitalize ring-1 ring-inset",
        STATUS_TONES[key] || "bg-white/[0.06] text-white/60 ring-white/10",
        className,
      )}
    >
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current" />}
      {children}
    </span>
  );
}

/* ── Feedback ── */
export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
      {Icon && (
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04]">
          <Icon className="h-5 w-5 text-white/45" />
        </div>
      )}
      <p className="text-sm font-medium text-white">{title}</p>
      {description && (
        <p className="mt-1 max-w-sm text-sm text-white/40">{description}</p>
      )}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Skeleton({ className = "" }) {
  return <div className={cx("admin-shimmer rounded-lg bg-white/[0.05]", className)} />;
}

export function ListSkeleton({ rows = 5 }) {
  return (
    <div className="divide-y divide-white/[0.05]">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-4 px-5 py-4">
          <Skeleton className="h-10 w-10 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3.5 w-1/3" />
            <Skeleton className="h-3 w-1/2" />
          </div>
          <Skeleton className="h-6 w-16 rounded-full" />
        </div>
      ))}
    </div>
  );
}

export function Avatar({ name = "", src, size = "md" }) {
  const sizes = { sm: "h-8 w-8 text-xs", md: "h-10 w-10 text-sm", lg: "h-14 w-14 text-lg" };
  const initials =
    String(name)
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase())
      .join("") || "?";
  if (src) {
    return (
      <img
        src={src}
        alt=""
        className={cx("shrink-0 rounded-full object-cover bg-white/[0.06]", sizes[size])}
      />
    );
  }
  return (
    <div
      className={cx(
        "flex shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/[0.06] font-semibold text-white/75",
        sizes[size],
      )}
    >
      {initials}
    </div>
  );
}

/* ── Helpers ── */
export function timeAgo(value) {
  if (!value) return "";
  const date = new Date(value);
  const diff = (Date.now() - date.getTime()) / 1000;
  if (Number.isNaN(diff)) return "";
  if (diff < 60) return "just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  if (diff < 86400 * 7) return `${Math.floor(diff / 86400)}d ago`;
  return date.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

export function formatDateTime(value) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function DetailRow({ icon: Icon, label, children }) {
  return (
    <div className="flex gap-3 py-3">
      {Icon && <Icon className="mt-0.5 h-4 w-4 shrink-0 text-white/35" />}
      <div className="min-w-0 flex-1">
        <p className="text-[11px] uppercase tracking-wider text-white/35">{label}</p>
        <div className="mt-0.5 break-words text-sm text-white/85">{children || "—"}</div>
      </div>
    </div>
  );
}
