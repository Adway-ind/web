import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import * as XLSX from "xlsx";
import {
  Plus,
  Pencil,
  Trash2,
  Download,
  Star,
  Layers,
  LayoutGrid,
  List,
  ImagePlus,
  X,
  Save,
  AlertTriangle,
  Image as ImageIcon,
  ExternalLink,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { API } from "../../config/api";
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
  cx,
} from "../../components/admin/ui";
import Drawer from "../../components/admin/Drawer";
import ImageDrop from "../../components/admin/ImageDrop";
import { useConfirm, useToast } from "../../components/admin/feedback";

const CATEGORIES = ["Brand Strategy", "Visual Identity", "Digital Design", "Motion Graphics"];
const HOMEPAGE_FEATURED_LIMIT = 6;
const VIEW_KEY = "adway-admin-portfolio-view";

const resolveImageUrl = (url) => {
  if (!url) return "";
  if (/^(?:https?:|blob:|data:)/.test(url)) return url;
  return `${API}${url}`;
};

const toTags = (tags) =>
  Array.isArray(tags)
    ? tags
    : typeof tags === "string"
      ? tags.split(",").map((t) => t.trim()).filter(Boolean)
      : [];

const slugify = (s) =>
  String(s || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

const emptyForm = () => ({
  title: "",
  slug: "",
  category: "Brand Strategy",
  tags: "",
  year: new Date().getFullYear().toString(),
  client: "",
  desc: "",
  challenge: "",
  result: "",
  featured: false,
});

const readView = () => {
  try {
    return localStorage.getItem(VIEW_KEY) || "grid";
  } catch {
    return "grid";
  }
};

export default function AdminPortfolio() {
  const { authFetch } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const [params, setParams] = useSearchParams();

  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState(() => params.get("q") || "");
  const [category, setCategory] = useState("all");
  const [view, setView] = useState(readView);

  // Editor
  const [editing, setEditing] = useState(() => (params.get("new") === "1" ? "new" : null));
  const [formData, setFormData] = useState(emptyForm);
  const [slugTouched, setSlugTouched] = useState(false);
  const [coverFile, setCoverFile] = useState(null);
  const [gallery, setGallery] = useState([]); // [{ url, file? }]
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const galleryInputRef = useRef(null);
  const [galleryDrag, setGalleryDrag] = useState(false);

  const fetchProjects = useCallback(() => {
    authFetch("/api/admin/portfolio")
      .then((data) => setProjects(Array.isArray(data) ? data : []))
      .catch((err) => toast.error("Couldn't load projects", err.message))
      .finally(() => setLoading(false));
  }, [authFetch, toast]);

  useEffect(() => {
    fetchProjects();
  }, [fetchProjects]);

  // Free blob URLs for new gallery files when they're dropped from state.
  useEffect(
    () => () => gallery.forEach((g) => g.file && URL.revokeObjectURL(g.url)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const changeView = (v) => {
    setView(v);
    try {
      localStorage.setItem(VIEW_KEY, v);
    } catch {
      /* not remembered */
    }
  };

  const openEditor = (project) => {
    setEditing(project || "new");
    setCoverFile(null);
    setErrors({});
    setSlugTouched(!!project?.slug);
    setGallery(
      (Array.isArray(project?.images) ? project.images : String(project?.images || "").split(","))
        .map((u) => String(u).trim())
        .filter(Boolean)
        .map((url) => ({ url })),
    );
    setFormData(
      project
        ? {
            title: project.title || "",
            slug: project.slug || "",
            category: project.category || "Brand Strategy",
            tags: toTags(project.tags).join(", "),
            year: project.year || "",
            client: project.client || "",
            desc: project.desc || "",
            challenge: project.challenge || "",
            result: project.result || "",
            featured: !!project.featured,
          }
        : emptyForm(),
    );
  };

  const closeEditor = () => {
    setEditing(null);
    if (params.get("new")) {
      const next = new URLSearchParams(params);
      next.delete("new");
      setParams(next, { replace: true });
    }
  };

  const set = (name) => (e) => {
    const value = e.target.value;
    setFormData((prev) => {
      const next = { ...prev, [name]: value };
      if (name === "title" && !slugTouched) next.slug = slugify(value);
      return next;
    });
    setErrors((prev) => ({ ...prev, [name]: undefined }));
  };

  const addGalleryFiles = (fileList) => {
    const files = Array.from(fileList || []).filter((f) => f.type.startsWith("image/"));
    if (!files.length) return;
    setGallery((prev) => [...prev, ...files.map((file) => ({ file, url: URL.createObjectURL(file) }))]);
  };

  const removeGalleryItem = (index) => {
    setGallery((prev) => {
      const item = prev[index];
      if (item?.file) URL.revokeObjectURL(item.url);
      return prev.filter((_, i) => i !== index);
    });
  };

  const handleSubmit = async (e) => {
    e?.preventDefault();
    const nextErrors = {};
    ["title", "year", "client", "desc"].forEach((k) => {
      if (!String(formData[k]).trim()) nextErrors[k] = "Required";
    });
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) {
      toast.error("Fill in the required fields");
      return;
    }

    const isNew = editing === "new";
    setSaving(true);
    try {
      const form = new FormData();
      ["title", "slug", "category", "desc", "year", "client", "challenge", "result", "tags"].forEach((k) =>
        form.append(k, formData[k]),
      );
      form.append("featured", formData.featured ? 1 : 0);
      if (coverFile) form.append("coverImage", coverFile);
      form.append("existingImages", JSON.stringify(gallery.filter((g) => !g.file).map((g) => g.url)));
      gallery.filter((g) => g.file).forEach((g) => form.append("galleryImages", g.file));

      const result = await authFetch(isNew ? "/api/admin/portfolio" : `/api/admin/portfolio/${editing.id}`, {
        method: isNew ? "POST" : "PATCH",
        body: form,
      });

      if (result && typeof result === "object" && result.id) {
        setProjects((prev) => (isNew ? [result, ...prev] : prev.map((p) => (p.id === editing.id ? result : p))));
      } else {
        fetchProjects();
      }
      toast.success(isNew ? "Project created" : "Project saved", formData.title);
      closeEditor();
    } catch (err) {
      toast.error("Couldn't save project", err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (project) => {
    const ok = await confirm({
      title: `Delete “${project.title}”?`,
      message: "The project and its gallery will be removed from the website.",
      danger: true,
    });
    if (!ok) return;
    try {
      await authFetch(`/api/admin/portfolio/${project.id}`, { method: "DELETE" });
      setProjects((prev) => prev.filter((p) => p.id !== project.id));
      if (editing && editing !== "new" && editing.id === project.id) closeEditor();
      toast.success("Project deleted");
    } catch (err) {
      toast.error("Couldn't delete project", err.message);
    }
  };

  const handleToggleFeatured = async (project) => {
    const newFeatured = project.featured ? 0 : 1;
    setProjects((prev) => prev.map((p) => (p.id === project.id ? { ...p, featured: newFeatured } : p)));
    try {
      const form = new FormData();
      form.append("featured", newFeatured);
      const result = await authFetch(`/api/admin/portfolio/${project.id}`, { method: "PATCH", body: form });
      if (result && typeof result === "object" && result.id) {
        setProjects((prev) => prev.map((p) => (p.id === project.id ? result : p)));
      }
      toast.success(newFeatured ? "Featured on the home page" : "Removed from the home page", project.title);
    } catch (err) {
      setProjects((prev) => prev.map((p) => (p.id === project.id ? { ...p, featured: project.featured } : p)));
      toast.error("Couldn't update featured status", err.message);
    }
  };

  const exportToExcel = () => {
    if (projects.length === 0) return;
    const sheetData = projects.map((project) => ({
      ID: project.id || "",
      Title: project.title || "",
      Slug: project.slug || "",
      Category: project.category || "",
      Client: project.client || "",
      Year: project.year || "",
      Featured: project.featured ? "Yes" : "No",
      Description: project.desc || "",
      Challenge: project.challenge || "",
      Result: project.result || "",
      Tags: toTags(project.tags).join(", "),
      "Cover Image URL": resolveImageUrl(project.image),
      "Gallery URLs": Array.isArray(project.images)
        ? project.images.map((url) => resolveImageUrl(url)).join(", ")
        : project.images || "",
    }));
    const worksheet = XLSX.utils.json_to_sheet(sheetData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Portfolio Projects");
    worksheet["!cols"] = Object.keys(sheetData[0]).map((key) => ({
      wch: Math.min(Math.max(key.length, ...sheetData.map((row) => (row[key] ? row[key].toString().length : 0))) + 3, 50),
    }));
    XLSX.writeFile(workbook, `portfolio_export_${new Date().toISOString().split("T")[0]}.xlsx`);
    toast.success(`Exported ${projects.length} projects`);
  };

  const featuredCount = projects.filter((p) => p.featured).length;
  const categoryCounts = useMemo(() => {
    const c = {};
    projects.forEach((p) => {
      c[p.category] = (c[p.category] || 0) + 1;
    });
    return c;
  }, [projects]);

  const filtered = projects.filter((p) => {
    const q = search.toLowerCase();
    const matches = !q || [p.title, p.category, p.client].some((v) => String(v || "").toLowerCase().includes(q));
    const matchCat = category === "all" || (category === "featured" ? p.featured : p.category === category);
    return matches && matchCat;
  });

  const isNew = editing === "new";

  return (
    <div className="space-y-6">
      <PageHeader
        title="Portfolio"
        description={`${projects.length} projects · ${featuredCount} featured on the home page`}
        actions={
          <>
            <Button icon={Download} onClick={exportToExcel} disabled={!projects.length}>
              Export
            </Button>
            <Button variant="primary" icon={Plus} onClick={() => openEditor(null)}>
              New project
            </Button>
          </>
        }
      />

      {featuredCount > HOMEPAGE_FEATURED_LIMIT && (
        <div className="admin-pop-in flex items-start gap-3 rounded-2xl border border-amber-400/20 bg-amber-400/[0.06] p-4 text-sm text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            {featuredCount} projects are featured, but the home page only shows the newest {HOMEPAGE_FEATURED_LIMIT}.
            Un-feature some so you control which ones appear.
          </p>
        </div>
      )}

      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <Tabs
          value={category}
          onChange={setCategory}
          options={[
            { value: "all", label: "All", count: projects.length },
            { value: "featured", label: "★ Featured", count: featuredCount },
            ...CATEGORIES.map((c) => ({ value: c, label: c, count: categoryCounts[c] || 0 })),
          ]}
        />
        <div className="flex items-center gap-2">
          <SearchInput value={search} onChange={setSearch} placeholder="Search title, client…" className="flex-1 xl:w-72" />
          <div className="flex rounded-xl border border-white/10 p-0.5">
            {[
              { v: "grid", icon: LayoutGrid, label: "Grid view" },
              { v: "list", icon: List, label: "List view" },
            ].map(({ v, icon: Icon, label }) => (
              <button
                key={v}
                type="button"
                onClick={() => changeView(v)}
                aria-label={label}
                aria-pressed={view === v}
                className={cx(
                  "flex h-9 w-9 items-center justify-center rounded-[10px] transition-colors",
                  view === v ? "bg-white text-black" : "text-white/45 hover:text-white",
                )}
              >
                <Icon className="h-4 w-4" />
              </button>
            ))}
          </div>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="aspect-[4/3] rounded-2xl" />)}
        </div>
      ) : filtered.length === 0 ? (
        <Card>
          <EmptyState
            icon={Layers}
            title={projects.length ? "No projects match" : "No projects yet"}
            description={projects.length ? "Try another search or category." : "Add your first project to the portfolio."}
            action={!projects.length && <Button variant="primary" icon={Plus} onClick={() => openEditor(null)}>New project</Button>}
          />
        </Card>
      ) : view === "grid" ? (
        <div className="admin-stagger grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((project) => (
            <Card key={project.id} interactive className="group overflow-hidden">
              <button
                type="button"
                onClick={() => openEditor(project)}
                className="relative block aspect-[4/3] w-full overflow-hidden bg-white/[0.03]"
                aria-label={`Edit ${project.title}`}
              >
                {project.image ? (
                  <img
                    src={resolveImageUrl(project.image)}
                    alt=""
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center">
                    <ImageIcon className="h-8 w-8 text-white/15" />
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/10 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 p-4 text-left">
                  <p className="text-[11px] uppercase tracking-[0.18em] text-white/55">{project.category}</p>
                  <p className="mt-1 truncate text-lg font-semibold text-white">{project.title}</p>
                  <p className="truncate text-xs text-white/55">
                    {project.client}
                    {project.year ? ` · ${project.year}` : ""}
                  </p>
                </div>
                <span className="absolute right-3 top-3 flex items-center gap-1 rounded-full bg-black/60 px-2 py-1 text-[10px] text-white/70 opacity-0 backdrop-blur transition-opacity group-hover:opacity-100">
                  <Pencil className="h-3 w-3" /> Edit
                </span>
              </button>
              <div className="flex items-center gap-1 px-3 py-2">
                <button
                  type="button"
                  onClick={() => handleToggleFeatured(project)}
                  className={cx(
                    "flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium transition-colors",
                    project.featured ? "text-white" : "text-white/40 hover:text-white",
                  )}
                  aria-pressed={!!project.featured}
                  title={project.featured ? "Remove from home page" : "Feature on home page"}
                >
                  <Star className={cx("h-4 w-4 transition-transform active:scale-125", project.featured && "fill-white")} />
                  {project.featured ? "Featured" : "Feature"}
                </button>
                <div className="ml-auto flex">
                  {project.slug && (
                    <a
                      href={`/portfolio/${project.slug}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-white/45 hover:bg-white/[0.08] hover:text-white"
                      aria-label="View on website"
                      title="View on website"
                    >
                      <ExternalLink className="h-4 w-4" />
                    </a>
                  )}
                  <IconButton icon={Trash2} label={`Delete ${project.title}`} tone="danger" onClick={() => handleDelete(project)} />
                </div>
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <Card className="overflow-hidden">
          <ul className="admin-stagger divide-y divide-white/[0.05]">
            {filtered.map((project) => (
              <li key={project.id} className="group flex items-center gap-4 px-4 py-3 hover:bg-white/[0.03] sm:px-5">
                <button type="button" onClick={() => openEditor(project)} className="flex min-w-0 flex-1 items-center gap-4 text-left">
                  <div className="h-12 w-16 shrink-0 overflow-hidden rounded-lg border border-white/[0.07] bg-white/[0.04]">
                    {project.image && <img src={resolveImageUrl(project.image)} alt="" className="h-full w-full object-cover" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-white">{project.title}</p>
                    <p className="truncate text-xs text-white/40">
                      {[project.category, project.client, project.year].filter(Boolean).join(" · ")}
                    </p>
                  </div>
                  <div className="hidden flex-wrap gap-1 lg:flex">
                    {toTags(project.tags).slice(0, 3).map((t) => <Badge key={t}>{t}</Badge>)}
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => handleToggleFeatured(project)}
                  className={cx("rounded-lg p-2 transition-colors", project.featured ? "text-white" : "text-white/30 hover:text-white")}
                  aria-pressed={!!project.featured}
                  aria-label={project.featured ? "Remove from home page" : "Feature on home page"}
                  title={project.featured ? "Remove from home page" : "Feature on home page"}
                >
                  <Star className={cx("h-4 w-4", project.featured && "fill-white")} />
                </button>
                <div className="flex sm:opacity-0 sm:transition-opacity sm:group-hover:opacity-100">
                  <IconButton icon={Pencil} label="Edit" onClick={() => openEditor(project)} />
                  <IconButton icon={Trash2} label="Delete" tone="danger" onClick={() => handleDelete(project)} />
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Drawer
        open={!!editing}
        onClose={closeEditor}
        width="max-w-2xl"
        title={isNew ? "New project" : `Edit ${editing?.title || "project"}`}
        subtitle={isNew ? "Add a case study to the portfolio." : "Changes go live right after saving."}
        footer={
          <>
            {!isNew && editing && (
              <Button variant="danger" icon={Trash2} onClick={() => handleDelete(editing)} className="mr-auto">
                Delete
              </Button>
            )}
            <Button variant="ghost" onClick={closeEditor}>Cancel</Button>
            <Button variant="primary" icon={isNew ? Plus : Save} loading={saving} onClick={handleSubmit}>
              {isNew ? "Create project" : "Save changes"}
            </Button>
          </>
        }
      >
        <form onSubmit={handleSubmit} className="space-y-5">
          <Field label="Cover image" hint={!isNew ? "Leave as is to keep the current cover." : undefined}>
            <ImageDrop
              file={coverFile}
              existingUrl={isNew ? "" : resolveImageUrl(editing?.image)}
              onChange={setCoverFile}
              aspect="aspect-[16/9]"
            />
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Project title" required error={errors.title}>
              <Input value={formData.title} onChange={set("title")} placeholder="e.g. Lumina Cosmetics" autoFocus />
            </Field>
            <Field label="Slug" hint={formData.slug ? `/portfolio/${formData.slug}` : "Generated from the title"}>
              <Input
                value={formData.slug}
                onChange={(e) => {
                  setSlugTouched(true);
                  set("slug")(e);
                }}
                placeholder="lumina-cosmetics"
              />
            </Field>
            <Field label="Category" required>
              <Select value={formData.category} onChange={set("category")}>
                {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </Select>
            </Field>
            <Field label="Year" required error={errors.year}>
              <Input value={formData.year} onChange={set("year")} placeholder="2026" inputMode="numeric" />
            </Field>
            <Field label="Client" required error={errors.client} className="sm:col-span-2">
              <Input value={formData.client} onChange={set("client")} placeholder="e.g. Lumina Beauty Inc." />
            </Field>
          </div>

          <Field label="Tags" hint="Comma-separated">
            <Input value={formData.tags} onChange={set("tags")} placeholder="Logo Design, Packaging, Typography" />
            {formData.tags && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {toTags(formData.tags).map((t) => <Badge key={t}>{t}</Badge>)}
              </div>
            )}
          </Field>

          <Field label="Description" required error={errors.desc}>
            <Textarea value={formData.desc} onChange={set("desc")} rows={3} placeholder="Short summary of the project…" />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="The challenge">
              <Textarea value={formData.challenge} onChange={set("challenge")} rows={4} placeholder="What was the problem?" />
            </Field>
            <Field label="The result">
              <Textarea value={formData.result} onChange={set("result")} rows={4} placeholder="What was the outcome?" />
            </Field>
          </div>

          <Field label={`Gallery (${gallery.length})`}>
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setGalleryDrag(true);
              }}
              onDragLeave={() => setGalleryDrag(false)}
              onDrop={(e) => {
                e.preventDefault();
                setGalleryDrag(false);
                addGalleryFiles(e.dataTransfer.files);
              }}
              className={cx(
                "grid grid-cols-3 gap-2 rounded-xl border border-dashed p-2 transition-colors sm:grid-cols-4",
                galleryDrag ? "border-white bg-white/[0.06]" : "border-white/15",
              )}
            >
              {gallery.map((g, i) => (
                <div key={`${g.url}-${i}`} className="group/img relative aspect-square overflow-hidden rounded-lg bg-white/[0.04]">
                  <img src={resolveImageUrl(g.url)} alt="" className="h-full w-full object-cover" />
                  {g.file && (
                    <span className="absolute left-1.5 top-1.5 rounded bg-white px-1.5 py-0.5 text-[9px] font-semibold uppercase text-black">
                      New
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => removeGalleryItem(i)}
                    aria-label="Remove image"
                    className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-black/70 text-white/80 opacity-100 backdrop-blur transition-opacity hover:bg-rose-500 hover:text-white sm:opacity-0 sm:group-hover/img:opacity-100"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() => galleryInputRef.current?.click()}
                className="flex aspect-square flex-col items-center justify-center gap-1 rounded-lg border border-white/10 bg-white/[0.02] text-white/45 transition-colors hover:border-white/30 hover:text-white"
              >
                <ImagePlus className="h-5 w-5" />
                <span className="text-[11px]">Add images</span>
              </button>
              <input
                ref={galleryInputRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => {
                  addGalleryFiles(e.target.files);
                  e.target.value = "";
                }}
              />
            </div>
            <span className="mt-1.5 block text-xs text-white/35">Drag several images in at once.</span>
          </Field>

          <div className="flex items-center justify-between gap-4 rounded-xl border border-white/[0.08] bg-white/[0.02] p-4">
            <div>
              <p className="text-sm font-medium text-white">Feature on home page</p>
              <p className="mt-0.5 text-xs text-white/45">
                Shows in the home page projects section ({featuredCount}/{HOMEPAGE_FEATURED_LIMIT} used).
              </p>
            </div>
            <Toggle
              checked={!!formData.featured}
              onChange={(v) => setFormData((p) => ({ ...p, featured: v }))}
              label="Feature on home page"
            />
          </div>
          <button type="submit" className="hidden" />
        </form>
      </Drawer>
    </div>
  );
}
