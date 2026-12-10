import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search, CornerDownLeft, Loader2 } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { cx } from "./ui";
import { ADMIN_NAV } from "./nav";

/*
  Ctrl/⌘ + K quick search. Jumps to admin pages and finds records.
  Choosing a record navigates to its page with ?q=… (and ?open=id where the
  page has a details panel), so the page opens filtered to that record.
*/

const SOURCES = [
  {
    key: "applications",
    url: "/api/admin/applications",
    page: "/admin/applications",
    group: "Applications",
    openable: true,
    map: (a) => ({ id: a.id, title: a.name, sub: `${a.position || ""} · ${a.email || ""}`, q: a.name }),
  },
  {
    key: "chat",
    url: "/api/admin/chat-enquiries",
    page: "/admin/chat-enquiries",
    group: "Chat enquiries",
    openable: true,
    map: (e) => ({
      id: e.id,
      title: e.contact?.name || e.contact?.email || "Visitor",
      sub: [e.service, e.contact?.email].filter(Boolean).join(" · "),
      q: e.contact?.name || e.contact?.email,
    }),
  },
  {
    key: "contact",
    url: "/api/contact-enquiries",
    page: "/admin/contact-enquiries",
    group: "Contact enquiries",
    openable: true,
    map: (e) => ({
      id: e._id || e.id,
      title: e.name || e.email || "Enquiry",
      sub: [e.service, e.email].filter(Boolean).join(" · "),
      q: e.name || e.email,
    }),
  },
  {
    key: "clients",
    url: "/api/admin/clients",
    page: "/admin/clients",
    group: "Clients",
    map: (c) => ({ id: c.id, title: c.name, sub: c.category || c.industry || "Client", q: c.name }),
  },
  {
    key: "team",
    url: "/api/admin/team",
    page: "/admin/team",
    group: "Team",
    map: (m) => ({ id: m.id, title: m.name, sub: m.role, q: m.name }),
  },
  {
    key: "careers",
    url: "/api/admin/careers",
    page: "/admin/career-jobs",
    group: "Jobs",
    openable: true,
    map: (j) => ({ id: j.id, title: j.title, sub: [j.category, j.location, j.status].filter(Boolean).join(" · "), q: j.title }),
  },
  {
    key: "blogs",
    url: "/api/admin/blogs",
    page: "/admin/blog",
    group: "Blog posts",
    map: (b) => ({ id: b.id, title: b.title, sub: b.category || b.status || "Post", q: b.title }),
  },
  {
    key: "portfolio",
    url: "/api/admin/portfolio",
    page: "/admin/portfolio",
    group: "Portfolio",
    map: (p) => ({ id: p.id, title: p.title, sub: p.category || p.client || "Project", q: p.title }),
  },
];

const asList = (data) =>
  Array.isArray(data)
    ? data
    : Array.isArray(data?.data)
      ? data.data
      : Array.isArray(data?.items)
        ? data.items
        : [];

// Records are cached between openings for two minutes.
let cache = { at: 0, records: null };
const CACHE_MS = 120_000;

export default function CommandPalette({ onClose }) {
  const { authFetch } = useAuth();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [records, setRecords] = useState(() =>
    Date.now() - cache.at < CACHE_MS ? cache.records : null,
  );
  const [active, setActive] = useState(0);
  const inputRef = useRef(null);
  const listRef = useRef(null);

  // Load searchable records (unless cached).
  useEffect(() => {
    if (records) return;
    let cancelled = false;
    Promise.allSettled(SOURCES.map((s) => authFetch(s.url))).then((results) => {
      if (cancelled) return;
      const all = [];
      results.forEach((r, i) => {
        if (r.status !== "fulfilled") return;
        const src = SOURCES[i];
        asList(r.value).forEach((item) => {
          const m = src.map(item);
          if (!m.title) return;
          all.push({
            ...m,
            group: src.group,
            to: `${src.page}?q=${encodeURIComponent(m.q || m.title)}${src.openable ? `&open=${encodeURIComponent(m.id)}` : ""}`,
          });
        });
      });
      cache = { at: Date.now(), records: all };
      setRecords(all);
    });
    return () => {
      cancelled = true;
    };
  }, [records, authFetch]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const pages = ADMIN_NAV.filter((n) => !q || n.label.toLowerCase().includes(q)).map((n) => ({
      id: n.to,
      title: n.label,
      sub: "Go to page",
      group: "Pages",
      icon: n.icon,
      to: n.to,
    }));
    if (!q) return pages;
    const matches = (records || [])
      .filter((r) => `${r.title} ${r.sub}`.toLowerCase().includes(q))
      .slice(0, 30);
    return [...pages, ...matches];
  }, [query, records]);

  useEffect(() => {
    listRef.current
      ?.querySelector(`[data-index="${active}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const choose = (item) => {
    if (!item) return;
    onClose();
    navigate(item.to);
  };

  const onKeyDown = (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => Math.min(results.length - 1, i + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.max(0, i - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      choose(results[active]);
    } else if (e.key === "Escape") {
      onClose();
    }
  };

  let lastGroup = null;

  return (
    <div className="fixed inset-0 z-[180] flex items-start justify-center px-4 pt-[12vh]" role="dialog" aria-modal="true" aria-label="Quick search">
      <div className="admin-fade-in absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <div className="admin-pop-in relative w-full max-w-xl overflow-hidden rounded-2xl border border-white/10 bg-neutral-900 shadow-2xl shadow-black">
        <div className="flex items-center gap-3 border-b border-white/[0.08] px-4">
          <Search className="h-4 w-4 shrink-0 text-white/40" />
          <input
            ref={inputRef}
            autoFocus
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
            onKeyDown={onKeyDown}
            placeholder="Search pages, applicants, clients, posts…"
            className="h-14 flex-1 bg-transparent text-[15px] text-white placeholder:text-white/35 outline-none"
            aria-label="Search"
          />
          {!records && query && <Loader2 className="h-4 w-4 animate-spin text-white/40" />}
          <kbd className="hidden sm:inline rounded-md border border-white/10 px-1.5 py-0.5 text-[10px] text-white/40">ESC</kbd>
        </div>

        <div ref={listRef} className="max-h-[55vh] overflow-y-auto p-2" data-lenis-prevent>
          {results.length === 0 ? (
            <p className="px-3 py-10 text-center text-sm text-white/40">
              {records ? `No results for “${query}”` : "Searching…"}
            </p>
          ) : (
            results.map((item, i) => {
              const showGroup = item.group !== lastGroup;
              lastGroup = item.group;
              const Icon = item.icon;
              return (
                <div key={`${item.group}-${item.id}`}>
                  {showGroup && (
                    <p className="px-3 pb-1 pt-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-white/30">
                      {item.group}
                    </p>
                  )}
                  <button
                    type="button"
                    data-index={i}
                    onMouseEnter={() => setActive(i)}
                    onClick={() => choose(item)}
                    className={cx(
                      "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors",
                      i === active ? "bg-white text-black" : "text-white/80 hover:bg-white/[0.05]",
                    )}
                  >
                    {Icon ? (
                      <Icon className={cx("h-4 w-4 shrink-0", i === active ? "text-black/60" : "text-white/40")} />
                    ) : (
                      <span className={cx("h-1.5 w-1.5 shrink-0 rounded-full mx-[5px]", i === active ? "bg-black/50" : "bg-white/30")} />
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{item.title}</span>
                      {item.sub && (
                        <span className={cx("block truncate text-xs", i === active ? "text-black/55" : "text-white/40")}>
                          {item.sub}
                        </span>
                      )}
                    </span>
                    {i === active && <CornerDownLeft className="h-3.5 w-3.5 shrink-0 text-black/50" />}
                  </button>
                </div>
              );
            })
          )}
        </div>

        <div className="flex items-center gap-4 border-t border-white/[0.08] px-4 py-2.5 text-[11px] text-white/35">
          <span><kbd className="font-sans">↑↓</kbd> move</span>
          <span><kbd className="font-sans">↵</kbd> open</span>
          <span className="ml-auto">Ctrl K</span>
        </div>
      </div>
    </div>
  );
}
