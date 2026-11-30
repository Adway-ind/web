import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Plus, Trash2, Pencil, Save, UsersRound, ExternalLink, EyeOff, UserRound } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { API } from "../../config/api";
import {
  PageHeader,
  Card,
  Button,
  IconButton,
  SearchInput,
  Badge,
  Toggle,
  EmptyState,
  Skeleton,
  Field,
  Input,
  cx,
} from "../../components/admin/ui";
import Drawer from "../../components/admin/Drawer";
import ImageDrop from "../../components/admin/ImageDrop";
import { useConfirm, useToast } from "../../components/admin/feedback";

const MAX_PHOTO_BYTES = 10 * 1024 * 1024;
const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];
const EMPTY_FORM = { name: "", role: "", position: "", visible: true };

const photoUrl = (member) => (member?.photo ? `${API}${member.photo}` : "");
const byOrder = (a, b) => a.position - b.position || a.id - b.id;

export default function AdminTeam() {
  const { authFetch } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const [params, setParams] = useSearchParams();

  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [search, setSearch] = useState(() => params.get("q") || "");

  // Drawer form: null = closed, "new" = create, object = edit
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [photoFile, setPhotoFile] = useState(null);
  const [removePhoto, setRemovePhoto] = useState(false);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const loadTeam = useCallback(async () => {
    try {
      const data = await authFetch("/api/admin/team");
      setMembers(Array.isArray(data) ? data : []);
      setLoadError("");
    } catch (err) {
      setLoadError(err.message);
    } finally {
      setLoading(false);
    }
  }, [authFetch]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- load data on mount
    loadTeam();
  }, [loadTeam]);

  const openForm = (member) => {
    setEditing(member || "new");
    setForm(
      member
        ? {
            name: member.name,
            role: member.role,
            position: String(member.position),
            visible: member.visible,
          }
        : EMPTY_FORM,
    );
    setPhotoFile(null);
    setRemovePhoto(false);
    setErrors({});
  };

  // Quick links (?new=1) open the form straight away.
  const isNew = editing === "new" || (!editing && params.get("new") === "1");
  const formOpen = !!editing || isNew;
  const current = isNew ? null : editing;

  const closeForm = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setPhotoFile(null);
    setRemovePhoto(false);
    setErrors({});
    if (params.get("new")) {
      const next = new URLSearchParams(params);
      next.delete("new");
      setParams(next, { replace: true });
    }
  };

  const setField = (key) => (e) => {
    const { value } = e.target;
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const pickPhoto = (file) => {
    if (file && !PHOTO_TYPES.includes(file.type)) {
      setErrors((prev) => ({ ...prev, photo: "Use a JPG, PNG or WebP photo" }));
      return;
    }
    if (file && file.size > MAX_PHOTO_BYTES) {
      setErrors((prev) => ({ ...prev, photo: "The photo must be smaller than 10 MB" }));
      return;
    }
    setPhotoFile(file);
    if (file) setRemovePhoto(false);
    setErrors((prev) => ({ ...prev, photo: undefined }));
  };

  const handleSubmit = async (e) => {
    e?.preventDefault();
    if (saving) return;

    const nextErrors = {};
    if (!form.name.trim()) nextErrors.name = "Name is required";
    if (!form.role.trim()) nextErrors.role = "Role is required";
    if (form.position !== "" && !/^\d{1,4}$/.test(form.position)) {
      nextErrors.position = "Use a whole number from 0 to 9999";
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;

    setSaving(true);
    try {
      const body = new FormData();
      body.append("name", form.name.trim());
      body.append("role", form.role.trim());
      body.append("position", form.position);
      body.append("visible", form.visible ? "1" : "0");
      if (photoFile) body.append("photo", photoFile);
      else if (removePhoto) body.append("removePhoto", "1");

      const saved = await authFetch(isNew ? "/api/admin/team" : `/api/admin/team/${current.id}`, {
        method: isNew ? "POST" : "PATCH",
        body,
      });
      setMembers((prev) =>
        (isNew ? [...prev, saved] : prev.map((m) => (m.id === saved.id ? saved : m))).sort(byOrder),
      );
      toast.success(isNew ? "Team member added" : "Team member updated", saved.name);
      closeForm();
    } catch (err) {
      toast.error(isNew ? "Couldn't add team member" : "Couldn't save changes", err.message);
    } finally {
      setSaving(false);
    }
  };

  const toggleVisible = async (member) => {
    const visible = !member.visible;
    const apply = (value) =>
      setMembers((prev) => prev.map((m) => (m.id === member.id ? { ...m, visible: value } : m)));
    apply(visible);
    try {
      const body = new FormData();
      body.append("visible", visible ? "1" : "0");
      await authFetch(`/api/admin/team/${member.id}`, { method: "PATCH", body });
      toast.success(visible ? "Shown on the website" : "Hidden from the website", member.name);
    } catch (err) {
      apply(member.visible);
      toast.error("Couldn't change visibility", err.message);
    }
  };

  const handleDelete = async (member) => {
    const ok = await confirm({
      title: `Delete ${member.name}?`,
      message:
        "Their details and photo will be deleted permanently. To take them off the website but keep their details, hide them instead.",
      danger: true,
    });
    if (!ok) return;
    try {
      await authFetch(`/api/admin/team/${member.id}`, { method: "DELETE" });
      setMembers((prev) => prev.filter((m) => m.id !== member.id));
      if (current?.id === member.id) closeForm();
      toast.success("Team member deleted", member.name);
    } catch (err) {
      toast.error("Couldn't delete team member", err.message);
    }
  };

  const query = search.trim().toLowerCase();
  const shown = members.filter((m) => !query || `${m.name} ${m.role}`.toLowerCase().includes(query));
  const visibleCount = members.filter((m) => m.visible).length;
  const existingPhoto = removePhoto ? "" : photoUrl(current);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Team"
        description={
          loading || loadError
            ? "The people shown on the About page"
            : `${members.length} ${members.length === 1 ? "member" : "members"} · ${visibleCount} shown on the About page`
        }
        actions={
          <>
            <a
              href="/about#team"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-10 items-center gap-2 rounded-xl px-3 text-sm text-white/60 transition-colors hover:bg-white/[0.06] hover:text-white"
            >
              View on site <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <Button variant="primary" icon={Plus} onClick={() => openForm(null)}>
              Add member
            </Button>
          </>
        }
      />

      <SearchInput value={search} onChange={setSearch} placeholder="Search name or role…" className="max-w-md" />

      {loading ? (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="aspect-[4/5] rounded-2xl" />
          ))}
        </div>
      ) : loadError ? (
        <Card>
          <EmptyState
            icon={UsersRound}
            title="Couldn't load the team"
            description={loadError}
            action={<Button onClick={loadTeam}>Try again</Button>}
          />
        </Card>
      ) : shown.length === 0 ? (
        <Card>
          <EmptyState
            icon={UsersRound}
            title={members.length ? "No one matches" : "No team members yet"}
            description={
              members.length ? "Try another name or role." : "Add people to show the team section on the About page."
            }
            action={
              !members.length && (
                <Button variant="primary" icon={Plus} onClick={() => openForm(null)}>
                  Add member
                </Button>
              )
            }
          />
        </Card>
      ) : (
        <div className="admin-stagger grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-4">
          {shown.map((member) => (
            <Card key={member.id} interactive className="group overflow-hidden">
              <button
                type="button"
                onClick={() => openForm(member)}
                aria-label={`Edit ${member.name}`}
                className="relative flex aspect-square w-full items-center justify-center overflow-hidden bg-white/[0.04]"
              >
                {member.photo ? (
                  <img
                    src={photoUrl(member)}
                    alt=""
                    className={cx(
                      "h-full w-full object-contain transition duration-500 group-hover:scale-[1.03]",
                      !member.visible && "opacity-40 grayscale",
                    )}
                  />
                ) : (
                  <UserRound className="h-12 w-12 text-white/20" />
                )}
                {!member.visible && (
                  <Badge tone="inactive" className="absolute left-3 top-3 bg-black/70">
                    <EyeOff className="h-3 w-3" /> Hidden
                  </Badge>
                )}
              </button>
              <div className="border-t border-white/[0.06] p-3">
                <p className="truncate text-sm font-medium text-white">{member.name}</p>
                <p className="truncate text-xs text-white/45">{member.role}</p>
                <div className="mt-3 flex items-center justify-between">
                  <Toggle
                    checked={member.visible}
                    onChange={() => toggleVisible(member)}
                    label={`Show ${member.name} on the website`}
                  />
                  <div className="flex">
                    <IconButton icon={Pencil} label={`Edit ${member.name}`} onClick={() => openForm(member)} />
                    <IconButton
                      icon={Trash2}
                      label={`Delete ${member.name}`}
                      tone="danger"
                      onClick={() => handleDelete(member)}
                    />
                  </div>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Drawer
        open={formOpen}
        onClose={closeForm}
        title={isNew ? "Add team member" : `Edit ${current?.name || ""}`}
        subtitle="Changes appear on the About page as soon as you save."
        footer={
          <>
            {current && (
              <Button variant="danger" icon={Trash2} onClick={() => handleDelete(current)} className="mr-auto">
                Delete
              </Button>
            )}
            <Button variant="ghost" onClick={closeForm}>
              Cancel
            </Button>
            <Button variant="primary" icon={isNew ? Plus : Save} loading={saving} onClick={handleSubmit}>
              {isNew ? "Add member" : "Save changes"}
            </Button>
          </>
        }
      >
        <form onSubmit={handleSubmit} noValidate className="space-y-5">
          {/* A plain block, not <Field>: a <label> around a file picker would also react to clicks. */}
          <div>
            <p className="mb-1.5 text-xs font-medium text-white/60">Photo</p>
            <ImageDrop
              file={photoFile}
              existingUrl={existingPhoto}
              onChange={pickPhoto}
              aspect="aspect-square"
              fit="object-contain"
              className="mx-auto max-w-[280px]"
              hint="Square works best · JPG, PNG or WebP · up to 10 MB"
            />
            {errors.photo && (
              <p role="alert" className="mt-2 text-center text-xs text-rose-300">
                {errors.photo}
              </p>
            )}
            {!photoFile && current?.photo && (
              <div className="mt-2 text-center">
                <button
                  type="button"
                  onClick={() => setRemovePhoto((value) => !value)}
                  className="rounded-md px-2 py-1 text-xs text-white/50 transition-colors hover:bg-white/[0.06] hover:text-white"
                >
                  {removePhoto ? "Keep current photo" : "Remove photo"}
                </button>
              </div>
            )}
          </div>

          <Field label="Name" required error={errors.name}>
            <Input
              value={form.name}
              onChange={setField("name")}
              maxLength={100}
              placeholder="e.g. Priya Nair"
              autoFocus
            />
          </Field>
          <Field label="Role" required error={errors.role}>
            <Input value={form.role} onChange={setField("role")} maxLength={100} placeholder="e.g. Motion Designer" />
          </Field>
          <Field
            label="Display order"
            error={errors.position}
            hint={isNew ? "Lower numbers show first. Leave empty to add at the end." : "Lower numbers show first."}
          >
            <Input
              value={form.position}
              onChange={setField("position")}
              inputMode="numeric"
              placeholder={isNew ? "At the end" : String(current?.position ?? "")}
            />
          </Field>

          <div className="flex items-center justify-between gap-4 rounded-xl border border-white/[0.08] bg-white/[0.02] p-4">
            <div>
              <p className="text-sm font-medium text-white">Show on website</p>
              <p className="mt-0.5 text-xs text-white/45">Turn off to hide this person without deleting them.</p>
            </div>
            <Toggle
              checked={form.visible}
              onChange={(visible) => setForm((prev) => ({ ...prev, visible }))}
              label="Show on website"
            />
          </div>
          <button type="submit" className="hidden" />
        </form>
      </Drawer>
    </div>
  );
}
