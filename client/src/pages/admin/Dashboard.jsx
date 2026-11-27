import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  Briefcase,
  MessageCircle,
  Inbox,
  Layers,
  ArrowUpRight,
  Plus,
  PenSquare,
  Users,
  ClipboardList,
  LogIn,
  LogOut,
  Activity,
  RefreshCw,
} from "lucide-react";
import { Chart, registerables } from "chart.js";
import { useAuth } from "../../context/AuthContext";
import {
  Card,
  PageHeader,
  SectionTitle,
  Button,
  Badge,
  Avatar,
  Skeleton,
  EmptyState,
  timeAgo,
  cx,
} from "../../components/admin/ui";

Chart.register(...registerables);

// Mono series: told apart by brightness and dash pattern, not hue.
const SERIES = [
  { key: "applications", label: "Applications", color: "#ffffff", dash: [] },
  { key: "chat", label: "Chat enquiries", color: "rgba(255,255,255,0.6)", dash: [6, 4] },
  { key: "contact", label: "Contact enquiries", color: "rgba(255,255,255,0.35)", dash: [2, 3] },
];

const greeting = () => {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
};

const asList = (v) => (Array.isArray(v) ? v : []);

export default function Dashboard() {
  const { authFetch, user } = useAuth();
  const [stats, setStats] = useState(null);
  const [history, setHistory] = useState(null);
  const [activity, setActivity] = useState([]);
  const [apps, setApps] = useState([]);
  const [chats, setChats] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [hidden, setHidden] = useState({});
  const chartRef = useRef(null);
  const chartInstance = useRef(null);

  const load = async () => {
    const [s, h, a, ap, ch] = await Promise.allSettled([
      authFetch("/api/admin/stats"),
      authFetch("/api/admin/stats/history"),
      authFetch("/api/admin/activity"),
      authFetch("/api/admin/applications"),
      authFetch("/api/admin/chat-enquiries"),
    ]);
    const val = (r, fallback) => (r.status === "fulfilled" ? r.value : fallback);
    setStats(val(s, null));
    setHistory(val(h, null));
    setActivity(asList(val(a, [])));
    setApps(asList(val(ap, [])));
    setChats(asList(val(ch, [])));
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- load data on mount
    load().finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once
  }, []);

  const refresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  // Chart
  useEffect(() => {
    if (!chartRef.current || !history) return;
    chartInstance.current?.destroy();

    const ctx = chartRef.current.getContext("2d");
    const fill = ctx.createLinearGradient(0, 0, 0, 240);
    fill.addColorStop(0, "rgba(255,255,255,0.14)");
    fill.addColorStop(1, "rgba(255,255,255,0)");

    chartInstance.current = new Chart(chartRef.current, {
      type: "line",
      data: {
        labels: history.labels,
        datasets: SERIES.map((s, i) => ({
          label: s.label,
          data: (history[s.key] || []).map(Number),
          borderColor: s.color,
          backgroundColor: i === 0 ? fill : "transparent",
          borderDash: s.dash,
          tension: 0.35,
          pointRadius: 0,
          pointHoverRadius: 5,
          pointHoverBackgroundColor: "#000",
          pointHoverBorderColor: s.color,
          pointHoverBorderWidth: 2,
          borderWidth: i === 0 ? 2.5 : 2,
          fill: i === 0,
          hidden: !!hidden[s.key],
        })),
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 600 },
        interaction: { mode: "index", intersect: false },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: "#111",
            titleColor: "#fff",
            bodyColor: "rgba(255,255,255,0.7)",
            borderColor: "rgba(255,255,255,0.12)",
            borderWidth: 1,
            padding: 12,
            cornerRadius: 10,
            boxPadding: 4,
            usePointStyle: true,
          },
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { color: "rgba(255,255,255,0.4)", font: { size: 11 } },
            border: { color: "rgba(255,255,255,0.08)" },
          },
          y: {
            beginAtZero: true,
            grid: { color: "rgba(255,255,255,0.05)" },
            ticks: { color: "rgba(255,255,255,0.35)", font: { size: 11 }, precision: 0 },
            border: { display: false },
          },
        },
      },
    });

    return () => {
      chartInstance.current?.destroy();
      chartInstance.current = null;
    };
  }, [history, hidden]);

  const weekTotal = useMemo(() => {
    if (!history) return 0;
    return SERIES.reduce(
      (sum, s) => sum + (history[s.key] || []).reduce((a, b) => a + Number(b), 0),
      0,
    );
  }, [history]);

  const unreadChats = chats.filter((c) => !c.read).length;
  const newApps = apps.filter((a) => a.status === "new").length;

  const cards = [
    {
      label: "Applications",
      value: stats?.applications ?? 0,
      note: newApps ? `${newApps} awaiting review` : "All reviewed",
      highlight: newApps > 0,
      icon: Briefcase,
      to: "/admin/applications",
    },
    {
      label: "Chat enquiries",
      value: stats?.chatEnquiries ?? 0,
      note: unreadChats ? `${unreadChats} unread` : "Inbox zero",
      highlight: unreadChats > 0,
      icon: MessageCircle,
      to: "/admin/chat-enquiries",
    },
    {
      label: "Contact enquiries",
      value: stats?.contactEnquiries ?? 0,
      note: history ? `${(history.contact || []).reduce((a, b) => a + Number(b), 0)} this week` : "",
      icon: Inbox,
      to: "/admin/contact-enquiries",
    },
    {
      label: "Portfolio projects",
      value: stats?.portfolio ?? 0,
      note: "Live on the website",
      icon: Layers,
      to: "/admin/portfolio",
    },
  ];

  const quickActions = [
    { label: "New project", icon: Layers, to: "/admin/portfolio?new=1" },
    { label: "Write post", icon: PenSquare, to: "/admin/blog?new=1" },
    { label: "Add client", icon: Users, to: "/admin/clients?new=1" },
    { label: "Post a job", icon: ClipboardList, to: "/admin/career-jobs?new=1" },
  ];

  const name = (user?.email || "").split("@")[0];

  return (
    <div className="space-y-8">
      <PageHeader
        title={`${greeting()}${name ? `, ${name}` : ""}`}
        description="Here's what's happening across Adway today."
        actions={
          <Button icon={RefreshCw} onClick={refresh} loading={refreshing} variant="secondary">
            Refresh
          </Button>
        }
      />

      {/* Stat cards */}
      <div className="admin-stagger grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {cards.map((card) => (
          <Link key={card.label} to={card.to} className="group">
            <Card interactive className="relative h-full overflow-hidden p-4 sm:p-5">
              <div className="flex items-start justify-between">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04]">
                  <card.icon className="h-[18px] w-[18px] text-white/70" />
                </div>
                <ArrowUpRight className="h-4 w-4 text-white/25 transition-all group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-white" />
              </div>
              {loading ? (
                <Skeleton className="mt-5 h-9 w-16" />
              ) : (
                <p className="mt-4 text-3xl sm:mt-5 sm:text-4xl font-semibold tracking-tight tabular-nums text-white">
                  {card.value}
                </p>
              )}
              <p className="mt-1 text-sm text-white/50">{card.label}</p>
              {card.note && (
                <p className={cx("mt-3 flex items-center gap-1.5 text-xs", card.highlight ? "text-sky-300" : "text-white/35")}>
                  {card.highlight && <span className="h-1.5 w-1.5 rounded-full bg-sky-400 animate-pulse" />}
                  {card.note}
                </p>
              )}
            </Card>
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        {/* Chart */}
        <Card className="p-5 sm:p-6 xl:col-span-2">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="text-sm font-semibold text-white">Last 7 days</p>
              <p className="mt-0.5 text-xs text-white/40">
                <span className="text-white tabular-nums">{weekTotal}</span> new submissions across all channels
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {SERIES.map((s) => (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => setHidden((h) => ({ ...h, [s.key]: !h[s.key] }))}
                  className={cx(
                    "inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[11px] transition-all",
                    hidden[s.key]
                      ? "border-white/[0.06] text-white/30 line-through"
                      : "border-white/15 text-white/70 hover:border-white/30",
                  )}
                  aria-pressed={!hidden[s.key]}
                >
                  <svg width="16" height="2" aria-hidden="true">
                    <line x1="0" y1="1" x2="16" y2="1" stroke={s.color} strokeWidth="2" strokeDasharray={s.dash.join(" ")} />
                  </svg>
                  {s.label}
                </button>
              ))}
            </div>
          </div>
          <div className="relative mt-6 h-60">
            {loading ? <Skeleton className="h-full w-full" /> : <canvas ref={chartRef} />}
          </div>
        </Card>

        {/* Quick actions */}
        <Card className="p-5 sm:p-6">
          <SectionTitle>Quick actions</SectionTitle>
          <div className="mt-4 grid grid-cols-2 gap-2.5">
            {quickActions.map((a) => (
              <Link
                key={a.label}
                to={a.to}
                className="group flex flex-col gap-3 rounded-xl border border-white/[0.07] bg-white/[0.02] p-4 transition-all hover:-translate-y-0.5 hover:border-white/20 hover:bg-white/[0.05]"
              >
                <div className="flex items-center justify-between">
                  <a.icon className="h-[18px] w-[18px] text-white/60" />
                  <Plus className="h-3.5 w-3.5 text-white/25 transition-transform group-hover:rotate-90 group-hover:text-white" />
                </div>
                <span className="text-sm font-medium text-white/85">{a.label}</span>
              </Link>
            ))}
          </div>
          <Link
            to="/admin/settings"
            className="mt-4 flex items-center justify-between rounded-xl px-1 text-xs text-white/40 transition-colors hover:text-white"
          >
            Site settings <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Latest applications */}
        <Card>
          <div className="px-5 pt-5 sm:px-6">
            <SectionTitle
              action={
                <Link to="/admin/applications" className="text-xs text-white/40 hover:text-white">
                  View all
                </Link>
              }
            >
              Latest applications
            </SectionTitle>
          </div>
          <div className="mt-3 divide-y divide-white/[0.05]">
            {loading ? (
              <div className="space-y-3 p-5"><Skeleton className="h-10" /><Skeleton className="h-10" /><Skeleton className="h-10" /></div>
            ) : apps.length === 0 ? (
              <EmptyState icon={Briefcase} title="No applications yet" />
            ) : (
              apps.slice(0, 5).map((a) => (
                <Link
                  key={a.id}
                  to={`/admin/applications?q=${encodeURIComponent(a.name)}&open=${a.id}`}
                  className="flex items-center gap-3 px-5 py-3 transition-colors hover:bg-white/[0.03] sm:px-6"
                >
                  <Avatar name={a.name} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-white">{a.name}</p>
                    <p className="truncate text-xs text-white/40">{a.position}</p>
                  </div>
                  <Badge tone={a.status}>{a.status}</Badge>
                </Link>
              ))
            )}
          </div>
        </Card>

        {/* Recent activity */}
        <Card>
          <div className="px-5 pt-5 sm:px-6">
            <SectionTitle action={<Activity className="h-4 w-4 text-white/25" />}>Recent activity</SectionTitle>
          </div>
          <div className="mt-3 px-5 pb-5 sm:px-6">
            {loading ? (
              <div className="space-y-3"><Skeleton className="h-8" /><Skeleton className="h-8" /><Skeleton className="h-8" /></div>
            ) : activity.length === 0 ? (
              <EmptyState icon={Activity} title="No activity yet" />
            ) : (
              <ol className="relative space-y-4 border-l border-white/[0.08] pl-5">
                {activity.slice(0, 7).map((item, i) => {
                  const isLogin = String(item.action).includes("login");
                  const isLogout = String(item.action).includes("logout");
                  const Icon = isLogout ? LogOut : isLogin ? LogIn : Activity;
                  return (
                    <li key={i} className="relative">
                      <span className="absolute -left-[27px] flex h-[14px] w-[14px] items-center justify-center rounded-full border border-white/15 bg-[#070707]">
                        <span className={cx("h-1.5 w-1.5 rounded-full", isLogout ? "bg-white/25" : "bg-white")} />
                      </span>
                      <div className="flex items-start justify-between gap-3">
                        <p className="min-w-0 text-sm text-white/55">
                          <Icon className="mr-1.5 inline h-3.5 w-3.5 -translate-y-px text-white/35" />
                          <span className="font-medium text-white/85">{item.user}</span>{" "}
                          {String(item.action).replace(/_/g, " ")}
                        </p>
                        <span className="shrink-0 text-[11px] text-white/30" title={new Date(item.time).toLocaleString()}>
                          {timeAgo(item.time)}
                        </span>
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
