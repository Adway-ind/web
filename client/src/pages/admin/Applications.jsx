import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import * as XLSX from "xlsx";
import {
  Briefcase,
  Download,
  CalendarDays,
  Clock,
  Globe2,
  Link as LinkIcon,
  Mail,
  Phone,
  Trash2,
  FileText,
  Copy,
  ChevronRight,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { buildApiUrl } from "../../config/api";
import {
  PageHeader,
  Card,
  Button,
  IconButton,
  SearchInput,
  Tabs,
  Badge,
  Avatar,
  EmptyState,
  ListSkeleton,
  DetailRow,
  timeAgo,
  cx,
} from "../../components/admin/ui";
import Drawer from "../../components/admin/Drawer";
import { useConfirm, useToast } from "../../components/admin/feedback";
import { refreshAdminCounts } from "../../components/admin/useAdminCounts";

const STATUS_OPTIONS = ["new", "reviewed", "shortlisted", "rejected", "hired"];

const getResumeUrl = (resume) => {
  if (!resume) return "";
  if (/^https?:\/\//i.test(resume)) return resume;
  return buildApiUrl(resume);
};
const getApplicationDate = (app) => app.createdAt || app.created_at || "";
const getExperience = (app) => app.experience || app.experience_years || "";
const getStartDate = (app) => app.startDate || app.start_date || app.earliest_start_date || "";
const formatDate = (value, fallback = "Not provided") => {
  if (!value) return fallback;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return fallback;
  return date.toLocaleDateString();
};

export default function Applications() {
  const { authFetch } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const [params, setParams] = useSearchParams();

  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState(() => params.get("q") || "");
  const [filterStatus, setFilterStatus] = useState("all");
  const openId = params.get("open");

  const fetchApps = useCallback(() => {
    authFetch("/api/admin/applications")
      .then((data) => setApplications(Array.isArray(data) ? data : []))
      .catch((err) => toast.error("Couldn't load applications", err.message))
      .finally(() => setLoading(false));
  }, [authFetch, toast]);

  useEffect(() => {
    fetchApps();
  }, [fetchApps]);

  const setOpen = (id) => {
    const next = new URLSearchParams(params);
    if (id) next.set("open", id);
    else next.delete("open");
    setParams(next, { replace: true });
  };

  const selected = applications.find((a) => String(a.id) === String(openId)) || null;

  const updateStatus = async (id, status) => {
    const before = applications;
    setApplications((prev) => prev.map((a) => (a.id === id ? { ...a, status } : a)));
    try {
      const updated = await authFetch(`/api/admin/applications/${id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      if (updated && updated.id) {
        setApplications((prev) => prev.map((a) => (a.id === id ? updated : a)));
      }
      toast.success(`Marked as ${status}`);
      refreshAdminCounts();
    } catch (err) {
      setApplications(before);
      toast.error("Couldn't update status", err.message);
    }
  };

  const deleteApp = async (app) => {
    const ok = await confirm({
      title: "Delete application?",
      message: `${app.name}'s application and its details will be removed. This can't be undone.`,
      danger: true,
    });
    if (!ok) return;
    try {
      await authFetch(`/api/admin/applications/${app.id}`, { method: "DELETE" });
      setApplications((prev) => prev.filter((a) => a.id !== app.id));
      if (String(openId) === String(app.id)) setOpen(null);
      toast.success("Application deleted");
      refreshAdminCounts();
    } catch (err) {
      toast.error("Couldn't delete application", err.message);
    }
  };

  const counts = useMemo(() => {
    const c = { all: applications.length };
    STATUS_OPTIONS.forEach((s) => {
      c[s] = applications.filter((a) => a.status === s).length;
    });
    return c;
  }, [applications]);

  const filtered = applications.filter((a) => {
    const q = search.toLowerCase();
    const matchSearch =
      !q ||
      a.name?.toLowerCase().includes(q) ||
      a.email?.toLowerCase().includes(q) ||
      a.position?.toLowerCase().includes(q);
    const matchStatus = filterStatus === "all" || a.status === filterStatus;
    return matchSearch && matchStatus;
  });

  const handleExportExcel = () => {
    if (filtered.length === 0) return;

    const excelData = filtered.map((app) => ({
      "Application ID": app.id,
      "Applicant Name": app.name,
      "Email Address": app.email,
      "Phone Number": app.phone || "N/A",
      "Position Applied": app.position,
      "Years of Experience": getExperience(app) || "N/A",
      "Earliest Start Date": formatDate(getStartDate(app), "N/A"),
      "Current Status": String(app.status || "").toUpperCase(),
      "Submission Date": formatDate(getApplicationDate(app), "N/A"),
      "Portfolio Link": app.portfolio || "N/A",
      "LinkedIn Profile": app.linkedin || "N/A",
      "Cover Note Summary": app.coverNote || "No cover note provided",
    }));

    const worksheet = XLSX.utils.json_to_sheet(excelData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Applications List");
    worksheet["!cols"] = Object.keys(excelData[0]).map((key) => ({
      wch: Math.max(...excelData.map((row) => row[key]?.toString().length || 0), key.length) + 3,
    }));
    XLSX.writeFile(workbook, `Applications_Export_${new Date().toISOString().split("T")[0]}.xlsx`);
    toast.success(`Exported ${filtered.length} applications`);
  };

  const copy = (text, label) => {
    navigator.clipboard?.writeText(text).then(
      () => toast.success(`${label} copied`),
      () => toast.error("Couldn't copy"),
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Applications"
        description={`${applications.length} total · ${counts.new || 0} waiting for review`}
        actions={
          <Button icon={Download} onClick={handleExportExcel} disabled={filtered.length === 0}>
            Export ({filtered.length})
          </Button>
        }
      />

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Tabs
          value={filterStatus}
          onChange={setFilterStatus}
          options={[
            { value: "all", label: "All", count: counts.all },
            ...STATUS_OPTIONS.map((s) => ({ value: s, label: s, count: counts[s] })),
          ]}
        />
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search name, email or position…"
          className="lg:w-80"
        />
      </div>

      <Card className="overflow-hidden">
        {loading ? (
          <ListSkeleton rows={6} />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={Briefcase}
            title={applications.length ? "No matching applications" : "No applications yet"}
            description={applications.length ? "Try a different search or status." : "New job applications from the Careers page show up here."}
          />
        ) : (
          <ul className="admin-stagger divide-y divide-white/[0.05]">
            {filtered.map((app) => (
              <li key={app.id}>
                <button
                  type="button"
                  onClick={() => setOpen(app.id)}
                  className={cx(
                    "group flex w-full items-center gap-4 px-4 py-3.5 text-left transition-colors hover:bg-white/[0.03] sm:px-5",
                    String(openId) === String(app.id) && "bg-white/[0.04]",
                  )}
                >
                  <div className="relative">
                    <Avatar name={app.name} />
                    {app.status === "new" && (
                      <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-sky-400 ring-2 ring-[#0b0b0b]" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className={cx("truncate text-sm", app.status === "new" ? "font-semibold text-white" : "font-medium text-white/85")}>
                      {app.name}
                    </p>
                    <p className="truncate text-xs text-white/45">
                      {app.position}
                      <span className="hidden sm:inline"> · {app.email}</span>
                    </p>
                  </div>
                  <div className="hidden items-center gap-4 text-xs text-white/35 md:flex">
                    {getExperience(app) && (
                      <span className="flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" /> {getExperience(app)}
                      </span>
                    )}
                    {app.resume && (
                      <span className="flex items-center gap-1">
                        <FileText className="h-3.5 w-3.5" /> CV
                      </span>
                    )}
                    <span className="w-24 whitespace-nowrap text-right">{timeAgo(getApplicationDate(app))}</span>
                  </div>
                  <Badge tone={app.status}>{app.status}</Badge>
                  <ChevronRight className="h-4 w-4 shrink-0 text-white/20 transition-transform group-hover:translate-x-0.5 group-hover:text-white/60" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Drawer
        open={!!selected}
        onClose={() => setOpen(null)}
        title={selected?.name}
        subtitle={selected ? `Applied for ${selected.position} · ${timeAgo(getApplicationDate(selected))}` : ""}
        headerExtra={
          selected && (
            <div className="flex flex-wrap gap-1.5">
              {STATUS_OPTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => selected.status !== s && updateStatus(selected.id, s)}
                  className={cx(
                    "rounded-full border px-3 py-1 text-xs font-medium capitalize transition-all",
                    selected.status === s
                      ? "border-white bg-white text-black"
                      : "border-white/10 text-white/50 hover:border-white/30 hover:text-white",
                  )}
                  aria-pressed={selected.status === s}
                >
                  {s}
                </button>
              ))}
            </div>
          )
        }
        footer={
          selected && (
            <>
              <Button variant="danger" icon={Trash2} onClick={() => deleteApp(selected)} className="mr-auto">
                Delete
              </Button>
              <Button icon={Mail} onClick={() => (window.location.href = `mailto:${selected.email}`)}>
                Email
              </Button>
              {selected.resume && (
                <a
                  href={getResumeUrl(selected.resume)}
                  target="_blank"
                  rel="noopener noreferrer"
                  download
                  className="inline-flex h-10 items-center gap-2 rounded-xl bg-white px-4 text-sm font-medium text-black transition-colors hover:bg-white/85"
                >
                  <Download className="h-4 w-4" /> Resume
                </a>
              )}
            </>
          )
        }
      >
        {selected && (
          <div className="divide-y divide-white/[0.06]">
            <DetailRow icon={Mail} label="Email">
              <span className="flex items-center gap-2">
                <a href={`mailto:${selected.email}`} className="hover:underline">{selected.email}</a>
                <IconButton icon={Copy} label="Copy email" onClick={() => copy(selected.email, "Email")} className="h-6 w-6" />
              </span>
            </DetailRow>
            <DetailRow icon={Phone} label="Phone">
              {selected.phone && <a href={`tel:${selected.phone}`} className="hover:underline">{selected.phone}</a>}
            </DetailRow>
            <div className="grid grid-cols-2 gap-x-4">
              <DetailRow icon={Clock} label="Experience">{getExperience(selected)}</DetailRow>
              <DetailRow icon={CalendarDays} label="Earliest start">
                {getStartDate(selected) && formatDate(getStartDate(selected))}
              </DetailRow>
            </div>
            <DetailRow icon={Globe2} label="Portfolio">
              {selected.portfolio && (
                <a href={selected.portfolio} target="_blank" rel="noopener noreferrer" className="break-all underline-offset-4 hover:underline">
                  {selected.portfolio}
                </a>
              )}
            </DetailRow>
            <DetailRow icon={LinkIcon} label="LinkedIn">
              {selected.linkedin && (
                <a href={selected.linkedin} target="_blank" rel="noopener noreferrer" className="break-all underline-offset-4 hover:underline">
                  {selected.linkedin}
                </a>
              )}
            </DetailRow>
            <div className="py-4">
              <p className="text-[11px] uppercase tracking-wider text-white/35">Cover note</p>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-white/75">
                {selected.coverNote || "No cover note provided."}
              </p>
            </div>
            <DetailRow icon={CalendarDays} label="Submitted">
              {formatDate(getApplicationDate(selected))}
            </DetailRow>
          </div>
        )}
      </Drawer>
    </div>
  );
}
