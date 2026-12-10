import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  Plus,
  Trash2,
  Pencil,
  Copy,
  ClipboardList,
  MapPin,
  Clock,
  Save,
  ExternalLink,
  Users,
  Code2,
  Eye,
  GraduationCap,
  Wallet,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import {
  PageHeader,
  Card,
  Button,
  IconButton,
  SearchInput,
  Tabs,
  Badge,
  Toggle,
  EmptyState,
  Skeleton,
  Field,
  Input,
  Textarea,
  Select,
  timeAgo,
  cx,
} from "../../components/admin/ui";
import Drawer from "../../components/admin/Drawer";
import JobDescription from "../../components/JobDescription";
import { useConfirm, useToast } from "../../components/admin/feedback";

const TYPES = ["Full-time", "Part-time", "Contract", "Internship", "Freelance"];
const STATUS_LABELS = { published: "Published", draft: "Draft", closed: "Closed" };
const STATUS_HINTS = {
  published: "Shown on the Careers page and open for applications.",
  draft: "Only visible here. Publish it when it's ready.",
  closed: "Hidden from the website. Keep it to reopen later.",
};
const LIMITS = { title: 200, category: 100, location: 100, experience: 60, salary: 60, summary: 300, description: 8000, slug: 120 };

const EMPTY = {
  title: "",
  category: "",
  location: "",
  type: "Full-time",
  experience: "",
  salary: "",
  summary: "",
  description: "",
  status: "published",
  position: "",
  slug: "",
};

const toForm = (job) =>
  job
    ? {
        title: job.title,
        category: job.category,
        location: job.location,
        type: job.type,
        experience: job.experience,
        salary: job.salary,
        summary: job.summary,
        description: job.description,
        status: job.status,
        position: String(job.position ?? ""),
        slug: job.slug || "",
      }
    : EMPTY;

const slugPreview = (text) =>
  String(text || "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 100);

const STATUS_TONE = { published: "published", draft: "draft", closed: "inactive" };

export default function CareerJobs() {
  const { authFetch } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const [params, setParams] = useSearchParams();

  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [search, setSearch] = useState(() => params.get("q") || "");
  const [statusFilter, setStatusFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");

  // Editor: null closed, "new", or the job being edited
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [original, setOriginal] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [mode, setMode] = useState("write");

  const loadJobs = useCallback(async () => {
    try {
      const data = await authFetch("/api/admin/careers");
      setJobs(Array.isArray(data) ? data : []);
      setLoadError("");
    } catch (err) {
      setLoadError(err.message);
    } finally {
      setLoading(false);
    }
  }, [authFetch]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- load data on mount
    loadJobs();
  }, [loadJobs]);

  /* ── Editor open/close ── */
  const active = editing;
  const isNew = active === "new";

  const clearParams = () => {
    if (!params.get("new") && !params.get("open")) return;
    const next = new URLSearchParams(params);
    next.delete("new");
    next.delete("open");
    setParams(next, { replace: true });
  };

  const openEditor = (job) => {
    const values = toForm(job);
    setEditing(job || "new");
    setForm(values);
    setOriginal(values);
    setErrors({});
    setMode("write");
  };

  // Links like ?new=1 (dashboard "Post a job") or ?open=12 (Ctrl+K) open the editor once jobs load.
  const linkHandled = useRef(false);
  useEffect(() => {
    if (loading || linkHandled.current) return;
    linkHandled.current = true;
    const openId = params.get("open");
    if (params.get("new") === "1") {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time open from a link
      openEditor(null);
    } else if (openId) {
      const job = jobs.find((j) => String(j.id) === openId);
      if (job) openEditor(job);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once, after the first load
  }, [loading]);

  const dirty = JSON.stringify(form) !== JSON.stringify(original);

  const closeEditor = async ({ force = false } = {}) => {
    if (!force && dirty) {
      const ok = await confirm({
        title: "Discard your changes?",
        message: "You have unsaved changes to this job.",
        confirmLabel: "Discard",
        danger: true,
      });
      if (!ok) return;
    }
    setEditing(null);
    clearParams();
  };

  const set =(key) => (e) => {
    const value = e.target.value;
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const validate = () => {
    const next = {};
    if (!form.title.trim()) next.title = "Job title is required";
    if (!form.category.trim()) next.category = "Category is required";
    if (!form.location.trim()) next.location = "Location is required";
    if (form.status === "published" && !form.description.trim()) {
      next.description = "Add a description before publishing (or save as a draft)";
    }
    if (form.position !== "" && !/^\d{1,4}$/.test(form.position)) next.position = "Use a whole number from 0 to 9999";
    setErrors(next);
    if (next.description) setMode("write");
    return Object.keys(next).length === 0;
  };

  const save = async () => {
    if (saving || !validate()) return;
    setSaving(true);
    try {
      const body = { ...form };
      if (body.position === "") delete body.position;
      if (isNew && !body.slug.trim()) delete body.slug;
      if (!isNew && body.slug === original.slug) delete body.slug;

      const saved = await authFetch(isNew ? "/api/admin/careers" : `/api/admin/careers/${active.id}`, {
        method: isNew ? "POST" : "PATCH",
        body: JSON.stringify(body),
      });
      setJobs((prev) => (isNew ? [...prev, saved] : prev.map((j) => (j.id === saved.id ? saved : j))));
      toast.success(
        isNew
          ? saved.status === "published"
            ? "Job published"
            : "Job saved as a draft"
          : "Changes saved",
        saved.status === "published" ? `${saved.title} is live on the Careers page.` : saved.title,
      );
      setEditing(null);
      clearParams();
    } catch (err) {
      toast.error("Couldn't save the job", err.message);
    } finally {
      setSaving(false);
    }
  };

  // Ctrl/⌘ + S saves while the editor is open
  useEffect(() => {
    if (!active) return;
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        save();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  /* ── Row actions ── */
  const setStatus = async (job, status) => {
    const apply = (value) => setJobs((prev) => prev.map((j) => (j.id === job.id ? { ...j, status: value } : j)));
    apply(status);
    try {
      await authFetch(`/api/admin/careers/${job.id}`, { method: "PATCH", body: JSON.stringify({ status }) });
      toast.success(status === "published" ? "Job published" : status === "closed" ? "Job closed" : "Moved to drafts", job.title);
    } catch (err) {
      apply(job.status);
      toast.error("Couldn't change the status", err.message);
    }
  };

  const duplicate = async (job) => {
    try {
      const copy = await authFetch(`/api/admin/careers/${job.id}/duplicate`, { method: "POST" });
      setJobs((prev) => [...prev, copy]);
      toast.success("Draft copy created", copy.title);
      openEditor(copy);
    } catch (err) {
      toast.error("Couldn't duplicate the job", err.message);
    }
  };

  const remove = async (job) => {
    const ok = await confirm({
      title: `Delete “${job.title}”?`,
      message:
        job.applications > 0
          ? `It will be removed from the website. Its ${job.applications} application${job.applications === 1 ? "" : "s"} stay in Applications. To hide it but keep it here, close it instead.`
          : "It will be removed from the website. To hide it but keep it here, close it instead.",
      danger: true,
    });
    if (!ok) return;
    try {
      await authFetch(`/api/admin/careers/${job.id}`, { method: "DELETE" });
      setJobs((prev) => prev.filter((j) => j.id !== job.id));
      if (active && active !== "new" && active.id === job.id) {
        setEditing(null);
        clearParams();
      }
      toast.success("Job deleted", job.title);
    } catch (err) {
      toast.error("Couldn't delete the job", err.message);
    }
  };

  /* ── Filtering ── */
  const counts = useMemo(() => {
    const c = { all: jobs.length, published: 0, draft: 0, closed: 0 };
    jobs.forEach((j) => (c[j.status] = (c[j.status] || 0) + 1));
    return c;
  }, [jobs]);
  const categories = useMemo(() => [...new Set(jobs.map((j) => j.category))].sort(), [jobs]);

  const groups = useMemo(() => {
    const q = search.trim().toLowerCase();
    const shown = jobs
      .filter((j) => statusFilter === "all" || j.status === statusFilter)
      .filter((j) => categoryFilter === "all" || j.category === categoryFilter)
      .filter((j) => !q || [j.title, j.category, j.location, j.type, j.summary].join(" ").toLowerCase().includes(q))
      .sort((a, b) => a.category.localeCompare(b.category) || a.position - b.position || a.id - b.id);
    const map = new Map();
    shown.forEach((j) => map.set(j.category, [...(map.get(j.category) || []), j]));
    return [...map.entries()];
  }, [jobs, search, statusFilter, categoryFilter]);

  const shownCount = groups.reduce((n, [, list]) => n + list.length, 0);
  const slugValue = form.slug || (isNew ? slugPreview(form.title) : "");

  return (
    <div className="space-y-6">
      <PageHeader
        title="Careers"
        description={
          loading || loadError
            ? "Job openings on the Careers page"
            : `${counts.published} live on the Careers page · ${counts.draft} draft${counts.draft === 1 ? "" : "s"} · ${counts.closed} closed`
        }
        actions={
          <>
            <a
              href="/career#openings"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-10 items-center gap-2 rounded-xl px-3 text-sm text-white/60 transition-colors hover:bg-white/[0.06] hover:text-white"
            >
              View on site <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <Button variant="primary" icon={Plus} onClick={() => openEditor(null)}>
              New job
            </Button>
          </>
        }
      />

      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <Tabs
          value={statusFilter}
          onChange={setStatusFilter}
          options={[
            { value: "all", label: "All", count: counts.all },
            { value: "published", label: "Published", count: counts.published },
            { value: "draft", label: "Drafts", count: counts.draft },
            { value: "closed", label: "Closed", count: counts.closed },
          ]}
        />
        <div className="flex flex-col gap-2 sm:flex-row">
          <Select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="sm:w-52" aria-label="Filter by category">
            <option value="all">All categories</option>
            {categories.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </Select>
          <SearchInput value={search} onChange={setSearch} placeholder="Search jobs…" className="sm:w-72" />
        </div>
      </div>

      {loading ? (
        <div className="space-y-4">
          <Skeleton className="h-40" />
          <Skeleton className="h-40" />
        </div>
      ) : loadError ? (
        <Card>
          <EmptyState icon={ClipboardList} title="Couldn't load jobs" description={loadError} action={<Button onClick={loadJobs}>Try again</Button>} />
        </Card>
      ) : shownCount === 0 ? (
        <Card>
          <EmptyState
            icon={ClipboardList}
            title={jobs.length ? "No jobs match" : "No job openings yet"}
            description={jobs.length ? "Try another filter or search." : "Post your first job and it'll appear on the Careers page."}
            action={!jobs.length && <Button variant="primary" icon={Plus} onClick={() => openEditor(null)}>New job</Button>}
          />
        </Card>
      ) : (
        <div className="admin-stagger space-y-4">
          {groups.map(([category, list]) => (
            <Card key={category} className="overflow-hidden">
              <div className="flex items-center justify-between border-b border-white/[0.06] px-4 py-3 sm:px-5">
                <h3 className="text-sm font-semibold text-white">{category}</h3>
                <Badge>{list.length} job{list.length === 1 ? "" : "s"}</Badge>
              </div>
              <ul className="divide-y divide-white/[0.05]">
                {list.map((job) => (
                  <li key={job.id} className="group flex flex-col gap-3 px-4 py-4 transition-colors hover:bg-white/[0.02] sm:flex-row sm:items-center sm:px-5">
                    <button type="button" onClick={() => openEditor(job)} className="min-w-0 flex-1 text-left">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className={cx("font-medium", job.status === "published" ? "text-white" : "text-white/60")}>{job.title}</p>
                        <Badge tone={STATUS_TONE[job.status]}>{STATUS_LABELS[job.status]}</Badge>
                      </div>
                      <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-white/45">
                        <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{job.location}</span>
                        <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5" />{job.type}</span>
                        {job.experience && <span className="flex items-center gap-1"><GraduationCap className="h-3.5 w-3.5" />{job.experience}</span>}
                        {job.salary && <span className="flex items-center gap-1"><Wallet className="h-3.5 w-3.5" />{job.salary}</span>}
                        <span className="text-white/30">Updated {timeAgo(job.updatedAt)}</span>
                      </p>
                      {(job.summary || job.description) && (
                        <p className="mt-1.5 line-clamp-1 text-sm text-white/40">{job.summary || job.description.split("\n")[0]}</p>
                      )}
                    </button>

                    <div className="flex shrink-0 items-center gap-2 sm:gap-3">
                      {job.applications > 0 ? (
                        <Link
                          to={`/admin/applications?q=${encodeURIComponent(job.title)}`}
                          className="flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs text-white/60 transition-colors hover:bg-white/[0.06] hover:text-white"
                          title="See applications for this job"
                        >
                          <Users className="h-3.5 w-3.5" /> {job.applications}
                        </Link>
                      ) : (
                        <span className="flex items-center gap-1.5 px-2 py-1 text-xs text-white/25" title="No applications yet">
                          <Users className="h-3.5 w-3.5" /> 0
                        </span>
                      )}
                      <Toggle
                        checked={job.status === "published"}
                        onChange={(on) => setStatus(job, on ? "published" : job.status === "closed" ? "closed" : "draft")}
                        label={job.status === "published" ? `Unpublish ${job.title}` : `Publish ${job.title}`}
                      />
                      <div className="flex sm:opacity-0 sm:transition-opacity sm:group-hover:opacity-100 sm:focus-within:opacity-100">
                        <IconButton icon={Pencil} label={`Edit ${job.title}`} onClick={() => openEditor(job)} />
                        <IconButton icon={Copy} label={`Duplicate ${job.title}`} onClick={() => duplicate(job)} />
                        {job.status === "published" && (
                          <a
                            href={`/career/${job.slug}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`View ${job.title} on the website`}
                            title="View on website"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-white/45 transition-colors hover:bg-white/[0.08] hover:text-white"
                          >
                            <ExternalLink className="h-4 w-4" />
                          </a>
                        )}
                        <IconButton icon={Trash2} label={`Delete ${job.title}`} tone="danger" onClick={() => remove(job)} />
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </Card>
          ))}
        </div>
      )}

      <Drawer
        open={!!active}
        onClose={() => closeEditor()}
        width="max-w-2xl"
        title={isNew ? "New job" : `Edit ${active?.title || "job"}`}
        subtitle={dirty ? "Unsaved changes · Ctrl + S to save" : isNew ? "Fill in the details, then publish or save a draft." : "Ctrl + S to save"}
        footer={
          <>
            {!isNew && active && (
              <Button variant="danger" icon={Trash2} onClick={() => remove(active)} className="mr-auto">
                Delete
              </Button>
            )}
            <Button variant="ghost" onClick={() => closeEditor()}>Cancel</Button>
            <Button variant="primary" icon={isNew ? Plus : Save} loading={saving} onClick={save}>
              {isNew ? (form.status === "published" ? "Publish job" : "Save job") : "Save changes"}
            </Button>
          </>
        }
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
          noValidate
          className="space-y-5"
        >
          {/* Status */}
          <div>
            <p className="mb-1.5 text-xs font-medium text-white/60">Status</p>
            <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-white/10 p-1">
              {Object.entries(STATUS_LABELS).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setForm((prev) => ({ ...prev, status: value }))}
                  aria-pressed={form.status === value}
                  className={cx(
                    "rounded-lg py-2 text-sm font-medium transition-colors",
                    form.status === value ? "bg-white text-black" : "text-white/55 hover:bg-white/[0.06] hover:text-white",
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
            <p className="mt-1.5 text-xs text-white/40">{STATUS_HINTS[form.status]}</p>
          </div>

          <Field label="Job title" required error={errors.title}>
            <Input value={form.title} onChange={set("title")} maxLength={LIMITS.title} placeholder="e.g. Senior Brand Designer" autoFocus />
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Category" required error={errors.category} hint="Pick one or type a new one.">
              <Input list="career-categories" value={form.category} onChange={set("category")} maxLength={LIMITS.category} placeholder="e.g. Design" />
              <datalist id="career-categories">
                {categories.map((c) => <option key={c} value={c} />)}
              </datalist>
            </Field>
            <Field label="Type" required>
              <Select value={form.type} onChange={set("type")}>
                {[...new Set([...TYPES, form.type])].map((t) => <option key={t} value={t}>{t}</option>)}
              </Select>
            </Field>
            <Field label="Location" required error={errors.location}>
              <Input value={form.location} onChange={set("location")} maxLength={LIMITS.location} placeholder="e.g. Kattappana / Remote" />
            </Field>
            <Field label="Experience">
              <Input value={form.experience} onChange={set("experience")} maxLength={LIMITS.experience} placeholder="e.g. 2–4 years" />
            </Field>
            <Field label="Salary" hint="Optional. Leave empty to hide it.">
              <Input value={form.salary} onChange={set("salary")} maxLength={LIMITS.salary} placeholder="e.g. ₹4–6 LPA" />
            </Field>
            <Field label="Display order" error={errors.position} hint="Lower numbers show first in the category.">
              <Input value={form.position} onChange={set("position")} inputMode="numeric" placeholder={isNew ? "At the end" : ""} />
            </Field>
          </div>

          <Field label="Short summary" hint={`Shown in the job list. ${form.summary.length}/${LIMITS.summary}`}>
            <Input value={form.summary} onChange={set("summary")} maxLength={LIMITS.summary} placeholder="One sentence about the role" />
          </Field>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <p className="text-xs font-medium text-white/60">
                Description{form.status === "published" && <span className="ml-0.5 text-white/40">*</span>}
              </p>
              <div className="flex gap-1">
                {[
                  { value: "write", label: "Write", icon: Code2 },
                  { value: "preview", label: "Preview", icon: Eye },
                ].map((t) => (
                  <button
                    key={t.value}
                    type="button"
                    onClick={() => setMode(t.value)}
                    className={cx(
                      "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors",
                      mode === t.value ? "border-white bg-white text-black" : "border-white/10 text-white/50 hover:text-white",
                    )}
                  >
                    <t.icon className="h-3 w-3" /> {t.label}
                  </button>
                ))}
              </div>
            </div>
            {mode === "write" ? (
              <Textarea
                value={form.description}
                onChange={set("description")}
                rows={14}
                maxLength={LIMITS.description}
                placeholder={"Describe the role in a sentence or two.\n\nResponsibilities:\n- Lead brand projects\n- Work with clients\n\nYou'll need:\n- 3+ years of experience"}
                aria-invalid={!!errors.description}
              />
            ) : (
              <div className="min-h-[300px] rounded-xl border border-white/10 bg-black/40 p-5">
                {form.description.trim() ? (
                  <JobDescription text={form.description} className="text-sm text-white/70" />
                ) : (
                  <p className="text-sm text-white/30">Nothing to preview yet.</p>
                )}
              </div>
            )}
            {errors.description ? (
              <p className="mt-1.5 text-xs text-rose-300">{errors.description}</p>
            ) : (
              <p className="mt-1.5 text-xs text-white/35">
                Blank line = new paragraph · start a line with “- ” for bullets or “1.” for numbers · end a short line with “:” for a heading
              </p>
            )}
          </div>

          <Field
            label="Web address"
            hint={
              isNew
                ? "Made from the title. Change it only if you want a different link."
                : "Changing it breaks links people have already shared."
            }
          >
            <div className="flex items-center overflow-hidden rounded-xl border border-white/10 bg-white/[0.04] focus-within:border-white/30">
              <span className="shrink-0 pl-3.5 text-sm text-white/35">/career/</span>
              <input
                value={form.slug}
                onChange={set("slug")}
                maxLength={LIMITS.slug}
                placeholder={slugValue || "made-from-the-title"}
                className="min-w-0 flex-1 bg-transparent px-1 py-2.5 text-sm text-white placeholder:text-white/30 outline-none"
              />
            </div>
          </Field>
          <button type="submit" className="hidden" />
        </form>
      </Drawer>
    </div>
  );
}
