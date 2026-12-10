import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Plus, Trash2, ClipboardList, MapPin, Clock } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import {
  PageHeader,
  Card,
  Button,
  IconButton,
  SearchInput,
  Badge,
  EmptyState,
  Skeleton,
  Field,
  Input,
  Textarea,
  Select,
} from "../../components/admin/ui";
import Drawer from "../../components/admin/Drawer";
import JobDescription from "../../components/JobDescription";
import { useConfirm, useToast } from "../../components/admin/feedback";

const initialForm = {
  category: "",
  title: "",
  location: "Remote",
  type: "Full-time",
  description: "",
};

const TYPES = ["Full-time", "Part-time", "Contract", "Internship"];

export default function CareerJobs() {
  const { authFetch } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const [params, setParams] = useSearchParams();

  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});
  const [form, setForm] = useState(initialForm);
  const [search, setSearch] = useState(() => params.get("q") || "");
  const formOpen = params.get("new") === "1";

  const loadJobs = useCallback(async () => {
    try {
      const data = await authFetch("/api/admin/careers");
      setCategories(Array.isArray(data) ? data : []);
    } catch (err) {
      toast.error("Couldn't load jobs", err.message);
    } finally {
      setLoading(false);
    }
  }, [authFetch, toast]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- load data on mount
    loadJobs();
  }, [loadJobs]);

  const setFormOpen = (open) => {
    const next = new URLSearchParams(params);
    if (open) next.set("new", "1");
    else next.delete("new");
    setParams(next, { replace: true });
    if (!open) setErrors({});
  };

  const handleChange = (field) => (event) => {
    setForm((prev) => ({ ...prev, [field]: event.target.value }));
    setErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  const handleSubmit = async (event) => {
    event?.preventDefault();
    const nextErrors = {};
    Object.keys(initialForm).forEach((k) => {
      if (!String(form[k]).trim()) nextErrors[k] = "Required";
    });
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;

    setSaving(true);
    try {
      await authFetch("/api/admin/careers", { method: "POST", body: JSON.stringify(form) });
      toast.success("Job published", `${form.title} is live on the Careers page.`);
      setForm(initialForm);
      setFormOpen(false);
      await loadJobs();
    } catch (err) {
      toast.error("Couldn't save the job", err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (role) => {
    const ok = await confirm({
      title: `Delete “${role.title}”?`,
      message: "It will be removed from the public Careers page.",
      danger: true,
    });
    if (!ok) return;
    try {
      await authFetch("/api/admin/careers", { method: "DELETE", body: JSON.stringify({ id: role.id }) });
      toast.success("Job deleted");
      await loadJobs();
    } catch (err) {
      toast.error("Couldn't delete the job", err.message);
    }
  };

  const totalRoles = categories.reduce((sum, cat) => sum + (cat.roles?.length || 0), 0);

  const visible = useMemo(() => {
    const q = search.toLowerCase();
    if (!q) return categories;
    return categories
      .map((cat) => ({
        ...cat,
        roles: (cat.roles || []).filter((r) =>
          [cat.title, r.title, r.location, r.type].some((v) => String(v || "").toLowerCase().includes(q)),
        ),
      }))
      .filter((cat) => cat.roles.length);
  }, [categories, search]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Careers"
        description={`${totalRoles} open roles in ${categories.length} categories on the public Careers page`}
        actions={
          <Button variant="primary" icon={Plus} onClick={() => setFormOpen(true)}>
            New job
          </Button>
        }
      />

      <SearchInput value={search} onChange={setSearch} placeholder="Search roles, categories, locations…" className="max-w-md" />

      {loading ? (
        <div className="space-y-4">
          <Skeleton className="h-36" />
          <Skeleton className="h-36" />
        </div>
      ) : visible.length === 0 ? (
        <Card>
          <EmptyState
            icon={ClipboardList}
            title={categories.length ? "No roles match" : "No open roles yet"}
            description={categories.length ? "Try a different search." : "Post your first job and it'll appear on the Careers page."}
            action={!categories.length && <Button variant="primary" icon={Plus} onClick={() => setFormOpen(true)}>New job</Button>}
          />
        </Card>
      ) : (
        <div className="admin-stagger space-y-4">
          {visible.map((category) => (
            <Card key={category.title} className="p-2">
              <div className="flex items-center justify-between px-3 pb-2 pt-3">
                <h3 className="text-sm font-semibold text-white">{category.title}</h3>
                <Badge>{category.roles.length} role{category.roles.length === 1 ? "" : "s"}</Badge>
              </div>
              <div className="space-y-1">
                {category.roles.map((role) => (
                  <div
                    key={`${category.title}-${role.id}`}
                    className="group flex items-start gap-4 rounded-xl px-3 py-3 transition-colors hover:bg-white/[0.03]"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-white">{role.title}</p>
                      <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-white/45">
                        <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{role.location}</span>
                        <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5" />{role.type}</span>
                      </p>
                      <JobDescription text={role.description} className="mt-2 text-sm text-white/45" />
                    </div>
                    <IconButton
                      icon={Trash2}
                      label={`Delete ${role.title}`}
                      tone="danger"
                      onClick={() => handleDelete(role)}
                      className="sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100"
                    />
                  </div>
                ))}
              </div>
            </Card>
          ))}
        </div>
      )}

      <Drawer
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title="New job opening"
        subtitle="Shown on the public Careers page right after you publish."
        footer={
          <>
            <Button variant="ghost" onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button variant="primary" icon={Plus} loading={saving} onClick={handleSubmit}>
              Publish job
            </Button>
          </>
        }
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <Field label="Category" required error={errors.category} hint="Pick an existing one or type a new name.">
            <Input
              list="career-categories"
              value={form.category}
              onChange={handleChange("category")}
              placeholder="Business Development"
              maxLength={100}
              autoFocus
            />
            <datalist id="career-categories">
              {categories.map((c) => <option key={c.title} value={c.title} />)}
            </datalist>
          </Field>
          <Field label="Role title" required error={errors.title}>
            <Input value={form.title} onChange={handleChange("title")} placeholder="Senior Brand Designer" maxLength={200} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Location" required error={errors.location}>
              <Input value={form.location} onChange={handleChange("location")} placeholder="Remote / Kochi" maxLength={100} />
            </Field>
            <Field label="Type" required>
              <Select value={form.type} onChange={handleChange("type")}>
                {TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
              </Select>
            </Field>
          </div>
          <Field
            label="Description"
            required
            error={errors.description}
            hint="Leave a blank line between paragraphs. Start lines with “- ” for bullet points, and end a line with “:” to make it a heading."
          >
            <Textarea
              value={form.description}
              onChange={handleChange("description")}
              rows={8}
              maxLength={5000}
              placeholder={"Describe the role in a sentence or two.\n\nResponsibilities:\n- Lead brand projects\n- Work with clients\n\nYou'll need:\n- 3+ years of experience"}
            />
          </Field>
          {form.description.trim() && (
            <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-4">
              <p className="mb-2 text-[11px] uppercase tracking-wider text-white/35">Preview on the Careers page</p>
              <JobDescription text={form.description} className="text-sm text-white/60" />
            </div>
          )}
          <button type="submit" className="hidden" />
        </form>
      </Drawer>
    </div>
  );
}
