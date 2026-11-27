import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Plus, Trash2, Pencil, Save, PenSquare, Image as ImageIcon, Eye, Code2 } from "lucide-react";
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
  ListSkeleton,
  Field,
  Input,
  Textarea,
  timeAgo,
  cx,
} from "../../components/admin/ui";
import Drawer from "../../components/admin/Drawer";
import ImageDrop from "../../components/admin/ImageDrop";
import { useConfirm, useToast } from "../../components/admin/feedback";

const initialForm = {
  title: "",
  excerpt: "",
  content: "",
  author: "Adway Team",
  category: "",
  tags: "",
  published: false,
};

const coverUrl = (blog) => (blog?.coverImage ? `${API}${blog.coverImage}` : "");
const wordCount = (html) =>
  String(html || "")
    .replace(/<[^>]*>/g, " ")
    .split(/\s+/)
    .filter(Boolean).length;

// Preview runs in a sandboxed frame with no scripts.
const previewDoc = (form) => `<!doctype html><html><head><meta charset="utf-8">
<style>body{margin:0;padding:28px;background:#0a0a0a;color:#e5e5e5;font:16px/1.7 Montserrat,Inter,system-ui,sans-serif}
h1{font-size:30px;line-height:1.2;color:#fff;margin:0 0 6px}h2,h3{color:#fff}a{color:#fff}
img{max-width:100%;border-radius:12px}.meta{color:#888;font-size:13px;margin-bottom:24px}
blockquote{border-left:2px solid #444;margin:0;padding-left:16px;color:#aaa}</style></head>
<body><h1>${(form.title || "Untitled").replace(/</g, "&lt;")}</h1>
<div class="meta">${(form.author || "").replace(/</g, "&lt;")}${form.category ? " · " + form.category.replace(/</g, "&lt;") : ""}</div>
${form.content || "<p style='color:#666'>Nothing to preview yet.</p>"}</body></html>`;

export default function AdminBlog() {
  const { authFetch } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const [params, setParams] = useSearchParams();

  const [blogs, setBlogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState(() => params.get("q") || "");
  const [filter, setFilter] = useState("all");

  const [editing, setEditing] = useState(() => (params.get("new") === "1" ? "new" : null));
  const [form, setForm] = useState(initialForm);
  const [coverFile, setCoverFile] = useState(null);
  const [errors, setErrors] = useState({});
  const [mode, setMode] = useState("write");

  const loadBlogs = useCallback(async () => {
    try {
      const data = await authFetch("/api/admin/blogs");
      setBlogs(Array.isArray(data) ? data : []);
    } catch (err) {
      toast.error("Couldn't load posts", err.message);
    } finally {
      setLoading(false);
    }
  }, [authFetch, toast]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- load data on mount
    loadBlogs();
  }, [loadBlogs]);

  const openEditor = (blog) => {
    setEditing(blog || "new");
    setForm(
      blog
        ? {
            title: blog.title || "",
            excerpt: blog.excerpt || "",
            content: blog.content || "",
            author: blog.author || "Adway Team",
            category: blog.category || "",
            tags: blog.tags || "",
            published: !!blog.published,
          }
        : initialForm,
    );
    setCoverFile(null);
    setErrors({});
    setMode("write");
  };

  const closeEditor = () => {
    setEditing(null);
    if (params.get("new")) {
      const next = new URLSearchParams(params);
      next.delete("new");
      setParams(next, { replace: true });
    }
  };

  const set = (field) => (e) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }));
    setErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  const handleSubmit = async (e) => {
    e?.preventDefault();
    const nextErrors = {};
    if (!form.title.trim()) nextErrors.title = "Title is required";
    if (!form.content.trim()) nextErrors.content = "Content is required";
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) {
      setMode("write");
      return;
    }

    const isNew = editing === "new";
    setSaving(true);
    try {
      const formData = new FormData();
      Object.entries(form).forEach(([k, v]) => {
        formData.append(k, k === "published" ? (v ? "1" : "0") : v);
      });
      if (coverFile) formData.append("coverImage", coverFile);

      await authFetch(isNew ? "/api/admin/blogs" : `/api/admin/blogs/${editing.id}`, {
        method: isNew ? "POST" : "PATCH",
        body: formData,
      });
      toast.success(
        isNew ? (form.published ? "Post published" : "Draft saved") : "Post updated",
        form.title,
      );
      closeEditor();
      await loadBlogs();
    } catch (err) {
      toast.error("Couldn't save the post", err.message);
    } finally {
      setSaving(false);
    }
  };

  // Ctrl/⌘ + S saves while the editor is open
  useEffect(() => {
    if (!editing) return;
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        if (!saving) handleSubmit();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const handleDelete = async (blog) => {
    const ok = await confirm({
      title: `Delete “${blog.title}”?`,
      message: "The post will be removed from the blog permanently.",
      danger: true,
    });
    if (!ok) return;
    try {
      await authFetch(`/api/admin/blogs/${blog.id}`, { method: "DELETE" });
      setBlogs((prev) => prev.filter((b) => b.id !== blog.id));
      if (editing && editing !== "new" && editing.id === blog.id) closeEditor();
      toast.success("Post deleted");
    } catch (err) {
      toast.error("Couldn't delete the post", err.message);
    }
  };

  const handleTogglePublish = async (blog) => {
    const next = !blog.published;
    setBlogs((prev) => prev.map((b) => (b.id === blog.id ? { ...b, published: next } : b)));
    try {
      const formData = new FormData();
      formData.append("published", next ? "1" : "0");
      await authFetch(`/api/admin/blogs/${blog.id}`, { method: "PATCH", body: formData });
      toast.success(next ? "Post is live" : "Moved to drafts", blog.title);
    } catch (err) {
      setBlogs((prev) => prev.map((b) => (b.id === blog.id ? { ...b, published: !next } : b)));
      toast.error("Couldn't change status", err.message);
    }
  };

  const liveCount = blogs.filter((b) => b.published).length;
  const visible = useMemo(() => {
    const q = search.toLowerCase();
    return blogs.filter((b) => {
      const matches = !q || [b.title, b.category, b.tags].some((v) => String(v || "").toLowerCase().includes(q));
      const matchFilter = filter === "all" || (filter === "live" ? b.published : !b.published);
      return matches && matchFilter;
    });
  }, [blogs, search, filter]);

  const isNew = editing === "new";
  const words = wordCount(form.content);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Blog"
        description={`${blogs.length} posts · ${liveCount} live`}
        actions={
          <Button variant="primary" icon={Plus} onClick={() => openEditor(null)}>
            New post
          </Button>
        }
      />

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Tabs
          value={filter}
          onChange={setFilter}
          options={[
            { value: "all", label: "All", count: blogs.length },
            { value: "live", label: "Live", count: liveCount },
            { value: "draft", label: "Drafts", count: blogs.length - liveCount },
          ]}
        />
        <SearchInput value={search} onChange={setSearch} placeholder="Search title, category, tags…" className="lg:w-80" />
      </div>

      <Card className="overflow-hidden">
        {loading ? (
          <ListSkeleton rows={5} />
        ) : visible.length === 0 ? (
          <EmptyState
            icon={PenSquare}
            title={blogs.length ? "No posts match" : "No blog posts yet"}
            description={blogs.length ? "Try another search or filter." : "Write your first post to start the blog."}
            action={!blogs.length && <Button variant="primary" icon={Plus} onClick={() => openEditor(null)}>New post</Button>}
          />
        ) : (
          <ul className="admin-stagger divide-y divide-white/[0.05]">
            {visible.map((blog) => (
              <li key={blog.id} className="group flex items-center gap-4 px-4 py-3 transition-colors hover:bg-white/[0.03] sm:px-5">
                <button type="button" onClick={() => openEditor(blog)} className="flex min-w-0 flex-1 items-center gap-4 text-left">
                  <div className="h-12 w-20 shrink-0 overflow-hidden rounded-lg border border-white/[0.07] bg-white/[0.04]">
                    {blog.coverImage ? (
                      <img src={coverUrl(blog)} alt="" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center">
                        <ImageIcon className="h-4 w-4 text-white/20" />
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-white">{blog.title}</p>
                    <p className="mt-0.5 truncate text-xs text-white/40">
                      {[blog.category, blog.author, timeAgo(blog.created_at)].filter(Boolean).join(" · ")}
                    </p>
                  </div>
                </button>
                <div className="flex shrink-0 items-center gap-3">
                  <span className="hidden text-xs text-white/40 sm:inline">{blog.published ? "Live" : "Draft"}</span>
                  <Toggle
                    checked={!!blog.published}
                    onChange={() => handleTogglePublish(blog)}
                    label={blog.published ? `Unpublish ${blog.title}` : `Publish ${blog.title}`}
                  />
                  <div className="flex sm:opacity-0 sm:transition-opacity sm:group-hover:opacity-100">
                    <IconButton icon={Pencil} label="Edit" onClick={() => openEditor(blog)} />
                    <IconButton icon={Trash2} label="Delete" tone="danger" onClick={() => handleDelete(blog)} />
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Drawer
        open={!!editing}
        onClose={closeEditor}
        width="max-w-3xl"
        title={isNew ? "New post" : "Edit post"}
        subtitle={`${words} words · ${Math.max(1, Math.round(words / 200))} min read · Ctrl + S to save`}
        headerExtra={
          <div className="flex items-center gap-1.5">
            {[
              { value: "write", label: "Write", icon: Code2 },
              { value: "preview", label: "Preview", icon: Eye },
            ].map((t) => (
              <button
                key={t.value}
                type="button"
                onClick={() => setMode(t.value)}
                className={cx(
                  "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-all",
                  mode === t.value ? "border-white bg-white text-black" : "border-white/10 text-white/50 hover:text-white",
                )}
              >
                <t.icon className="h-3.5 w-3.5" /> {t.label}
              </button>
            ))}
          </div>
        }
        footer={
          <>
            {!isNew && editing && (
              <Button variant="danger" icon={Trash2} onClick={() => handleDelete(editing)} className="mr-auto">
                Delete
              </Button>
            )}
            <label className="mr-auto flex items-center gap-2.5 text-sm text-white/60 sm:mr-0">
              <Toggle checked={form.published} onChange={(v) => setForm((p) => ({ ...p, published: v }))} label="Published" />
              {form.published ? <Badge tone="published">Live</Badge> : <Badge tone="draft">Draft</Badge>}
            </label>
            <Button variant="primary" icon={Save} loading={saving} onClick={handleSubmit}>
              {isNew ? (form.published ? "Publish" : "Save draft") : "Save changes"}
            </Button>
          </>
        }
      >
        {mode === "preview" ? (
          <iframe
            title="Post preview"
            sandbox=""
            srcDoc={previewDoc(form)}
            className="h-[70vh] w-full rounded-xl border border-white/[0.07] bg-[#0a0a0a]"
          />
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            <Field label="Title" required error={errors.title}>
              <Input value={form.title} onChange={set("title")} placeholder="Enter post title" className="text-base" autoFocus />
            </Field>
            <Field label="Cover image">
              <ImageDrop file={coverFile} existingUrl={isNew ? "" : coverUrl(editing)} onChange={setCoverFile} aspect="aspect-[21/9]" />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Category">
                <Input
                  list="blog-categories"
                  value={form.category}
                  onChange={set("category")}
                  placeholder="e.g. Branding"
                />
                <datalist id="blog-categories">
                  {[...new Set(blogs.map((b) => b.category).filter(Boolean))].map((c) => <option key={c} value={c} />)}
                </datalist>
              </Field>
              <Field label="Author">
                <Input value={form.author} onChange={set("author")} placeholder="Author name" />
              </Field>
            </div>
            <Field label="Tags" hint="Comma-separated, e.g. branding, design, marketing">
              <Input value={form.tags} onChange={set("tags")} placeholder="branding, design" />
              {form.tags && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {form.tags.split(",").map((t) => t.trim()).filter(Boolean).map((t) => <Badge key={t}>{t}</Badge>)}
                </div>
              )}
            </Field>
            <Field label="Excerpt" hint={`${form.excerpt.length}/200 · shown on the blog listing`}>
              <Textarea value={form.excerpt} onChange={set("excerpt")} rows={2} className="min-h-0" placeholder="A short summary" />
            </Field>
            <Field label="Content" required error={errors.content} hint="HTML is supported. Use Preview to check how it looks.">
              <Textarea
                value={form.content}
                onChange={set("content")}
                rows={16}
                className="font-mono text-xs leading-relaxed"
                placeholder="<p>Write your post here…</p>"
              />
            </Field>
            <button type="submit" className="hidden" />
          </form>
        )}
      </Drawer>
    </div>
  );
}
