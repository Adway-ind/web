import { useCallback, useEffect, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  LogOut,
  Menu,
  X,
  Search,
  PanelLeftClose,
  PanelLeftOpen,
  ExternalLink,
  ChevronRight,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { brandLogoWhite as LogoWhite } from "../../config/brandLogo";
import { AdminFeedbackProvider } from "../../components/admin/feedback";
import CommandPalette from "../../components/admin/CommandPalette";
import useAdminCounts from "../../components/admin/useAdminCounts";
import { ADMIN_NAV_GROUPS, titleForPath } from "../../components/admin/nav";
import { Avatar, cx } from "../../components/admin/ui";

const COLLAPSE_KEY = "adway-admin-sidebar-collapsed";

const readCollapsed = () => {
  try {
    return localStorage.getItem(COLLAPSE_KEY) === "1";
  } catch {
    return false;
  }
};

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const counts = useAdminCounts();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const [paletteOpen, setPaletteOpen] = useState(false);

  const toggleCollapsed = () =>
    setCollapsed((prev) => {
      try {
        localStorage.setItem(COLLAPSE_KEY, prev ? "0" : "1");
      } catch {
        /* preference just won't be remembered */
      }
      return !prev;
    });

  // Ctrl/⌘ + K opens quick search
  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const closePalette = useCallback(() => setPaletteOpen(false), []);

  const handleLogout = async () => {
    await logout();
    navigate("/admin/login");
  };

  const pageTitle = titleForPath(location.pathname);
  const totalUnread = (counts.applications || 0) + (counts.chat || 0);

  useEffect(() => {
    document.title = `${totalUnread ? `(${totalUnread}) ` : ""}${pageTitle} · Adway Admin`;
  }, [pageTitle, totalUnread]);

  const sidebar = (isMobile) => {
    const compact = collapsed && !isMobile;
    return (
      <div className="flex h-full flex-col">
        {/* Brand */}
        <div className={cx("flex h-16 shrink-0 items-center border-b border-white/[0.06]", compact ? "justify-center px-2" : "px-5")}>
          {compact ? (
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-[15px] font-bold text-black">a</span>
          ) : (
            <img src={LogoWhite} alt="Adway" className="h-auto w-[92px]" />
          )}
          {!compact && (
            <span className="ml-2 rounded-md border border-white/10 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.2em] text-white/45">
              Admin
            </span>
          )}
          {isMobile && (
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="ml-auto rounded-lg p-1.5 text-white/45 hover:bg-white/[0.08] hover:text-white"
              aria-label="Close menu"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        {/* Nav */}
        <nav className="flex-1 overflow-y-auto px-3 py-4" data-lenis-prevent>
          {ADMIN_NAV_GROUPS.map((group) => (
            <div key={group.label} className="mb-5 last:mb-0">
              {compact ? (
                <div className="mx-auto mb-2 h-px w-6 bg-white/10" />
              ) : (
                <p className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-[0.2em] text-white/30">
                  {group.label}
                </p>
              )}
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const badge = item.badge ? counts[item.badge] : 0;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.end}
                      title={compact ? item.label : undefined}
                      onClick={isMobile ? () => setMobileOpen(false) : undefined}
                      className={({ isActive }) =>
                        cx(
                          "group relative flex items-center gap-3 rounded-xl text-sm font-medium transition-all duration-150",
                          compact ? "h-10 justify-center" : "h-10 px-3",
                          isActive
                            ? "bg-white text-black"
                            : "text-white/55 hover:bg-white/[0.06] hover:text-white",
                        )
                      }
                    >
                      {({ isActive }) => (
                        <>
                          <item.icon className="h-[18px] w-[18px] shrink-0" />
                          {!compact && <span className="flex-1 truncate">{item.label}</span>}
                          {badge > 0 &&
                            (compact ? (
                              <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-sky-400 ring-2 ring-black" />
                            ) : (
                              <span
                                className={cx(
                                  "min-w-[20px] rounded-full px-1.5 py-0.5 text-center text-[10px] font-semibold tabular-nums",
                                  isActive ? "bg-black text-white" : "bg-sky-400/15 text-sky-300",
                                )}
                              >
                                {badge > 99 ? "99+" : badge}
                              </span>
                            ))}
                        </>
                      )}
                    </NavLink>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* User */}
        <div className="shrink-0 border-t border-white/[0.06] p-3">
          <div className={cx("flex items-center gap-3 rounded-xl p-2", compact && "justify-center")}>
            <Avatar name={user?.email || "A"} size="sm" />
            {!compact && (
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-medium text-white">{user?.email}</p>
                <p className="text-[10px] uppercase tracking-wider text-white/35">{user?.role || "admin"}</p>
              </div>
            )}
            {!compact && (
              <button
                type="button"
                onClick={handleLogout}
                className="rounded-lg p-2 text-white/40 transition-colors hover:bg-rose-500/10 hover:text-rose-300"
                aria-label="Sign out"
                title="Sign out"
              >
                <LogOut className="h-4 w-4" />
              </button>
            )}
          </div>
          {compact && (
            <button
              type="button"
              onClick={handleLogout}
              className="mt-1 flex h-9 w-full items-center justify-center rounded-lg text-white/40 hover:bg-rose-500/10 hover:text-rose-300"
              aria-label="Sign out"
              title="Sign out"
            >
              <LogOut className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <AdminFeedbackProvider>
      <div className="flex min-h-screen bg-[#070707] text-white">
        {/* Desktop sidebar */}
        <aside
          className={cx(
            "sticky top-0 hidden h-screen shrink-0 border-r border-white/[0.06] bg-black transition-[width] duration-300 lg:block",
            collapsed ? "w-[76px]" : "w-64",
          )}
        >
          {sidebar(false)}
        </aside>

        {/* Mobile drawer */}
        {mobileOpen && (
          <div className="fixed inset-0 z-[120] lg:hidden">
            <div className="admin-fade-in absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
            <aside className="admin-slide-in-left absolute inset-y-0 left-0 w-72 max-w-[85vw] border-r border-white/[0.08] bg-black">
              {sidebar(true)}
            </aside>
          </div>
        )}

        {/* Main column */}
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-40 flex h-16 items-center gap-3 border-b border-white/[0.06] bg-[#070707]/80 px-4 backdrop-blur-xl sm:px-6">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-2 text-white/55 hover:bg-white/[0.08] hover:text-white lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={toggleCollapsed}
              className="hidden rounded-lg p-2 text-white/45 hover:bg-white/[0.08] hover:text-white lg:inline-flex"
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              {collapsed ? <PanelLeftOpen className="h-5 w-5" /> : <PanelLeftClose className="h-5 w-5" />}
            </button>

            <div className="flex min-w-0 items-center gap-1.5 text-sm">
              <span className="hidden text-white/35 sm:inline">Admin</span>
              <ChevronRight className="hidden h-3.5 w-3.5 text-white/20 sm:inline" />
              <span className="truncate font-medium text-white">{pageTitle}</span>
            </div>

            <div className="ml-auto flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPaletteOpen(true)}
                className="flex h-9 items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 text-sm text-white/45 transition-colors hover:border-white/20 hover:text-white sm:w-64"
                aria-label="Quick search"
              >
                <Search className="h-4 w-4" />
                <span className="hidden flex-1 text-left sm:inline">Search…</span>
                <kbd className="hidden rounded-md border border-white/10 px-1.5 text-[10px] text-white/40 sm:inline">Ctrl K</kbd>
              </button>
              <a
                href="/"
                target="_blank"
                rel="noopener noreferrer"
                className="hidden h-9 items-center gap-1.5 rounded-xl px-3 text-sm text-white/45 transition-colors hover:bg-white/[0.06] hover:text-white md:inline-flex"
              >
                View site <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </header>

          <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
            <div key={location.pathname} className="admin-page-in mx-auto w-full max-w-7xl">
              <Outlet />
            </div>
          </main>
        </div>

        {paletteOpen && <CommandPalette onClose={closePalette} />}
      </div>
    </AdminFeedbackProvider>
  );
}
