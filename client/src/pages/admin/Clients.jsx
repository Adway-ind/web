import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Plus, Trash2, Pencil, Users, Save } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { API } from "../../config/api";
import {
  PageHeader,
  Card,
  Button,
  IconButton,
  SearchInput,
  EmptyState,
  Skeleton,
  Field,
  Input,
} from "../../components/admin/ui";
import Drawer from "../../components/admin/Drawer";
import ImageDrop from "../../components/admin/ImageDrop";
import { useConfirm, useToast } from "../../components/admin/feedback";

const logoUrl = (client) => (client?.logo ? `${API}${client.logo}` : "");

export default function AdminClients() {
  const { authFetch } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const [params, setParams] = useSearchParams();

  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState(() => params.get("q") || "");

  // Drawer form: editing === null → closed, "new" → create, object → edit
  const [editing, setEditing] = useState(() => (params.get("new") === "1" ? "new" : null));
  const [name, setName] = useState("");
  const [position, setPosition] = useState("");
  const [logoFile, setLogoFile] = useState(null);
  const [nameError, setNameError] = useState("");

  const loadClients = useCallback(async () => {
    try {
      const data = await authFetch("/api/admin/clients");
      setClients(Array.isArray(data) ? data : []);
    } catch (err) {
      toast.error("Couldn't load clients", err.message);
    } finally {
      setLoading(false);
    }
  }, [authFetch, toast]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- load data on mount
    loadClients();
  }, [loadClients]);

  const openForm = (client) => {
    setEditing(client || "new");
    setName(client?.name || "");
    setPosition(client?.position?.toString() || "");
    setLogoFile(null);
    setNameError("");
  };

  const closeForm = () => {
    setEditing(null);
    if (params.get("new")) {
      const next = new URLSearchParams(params);
      next.delete("new");
      setParams(next, { replace: true });
    }
  };

  const handleSubmit = async (e) => {
    e?.preventDefault();
    if (!name.trim()) {
      setNameError("Client name is required");
      return;
    }
    const isNew = editing === "new";
    setSaving(true);
    try {
      const formData = new FormData();
      formData.append("name", name.trim());
      if (position !== "") formData.append("position", position);
      if (logoFile) formData.append("logo", logoFile);

      await authFetch(isNew ? "/api/admin/clients" : `/api/admin/clients/${editing.id}`, {
        method: isNew ? "POST" : "PATCH",
        body: formData,
      });
      toast.success(isNew ? "Client added" : "Client updated", name.trim());
      closeForm();
      await loadClients();
    } catch (err) {
      toast.error(isNew ? "Couldn't add client" : "Couldn't update client", err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (client) => {
    const ok = await confirm({
      title: `Delete ${client.name}?`,
      message: "Their logo will be removed from the website.",
      danger: true,
    });
    if (!ok) return;
    try {
      await authFetch(`/api/admin/clients/${client.id}`, { method: "DELETE" });
      setClients((prev) => prev.filter((c) => c.id !== client.id));
      if (editing && editing !== "new" && editing.id === client.id) closeForm();
      toast.success("Client deleted");
    } catch (err) {
      toast.error("Couldn't delete client", err.message);
    }
  };

  const visible = useMemo(() => {
    const q = search.toLowerCase();
    return clients.filter((c) => !q || String(c.name || "").toLowerCase().includes(q));
  }, [clients, search]);

  const isNew = editing === "new";

  return (
    <div className="space-y-6">
      <PageHeader
        title="Clients"
        description={`${clients.length} client logos shown on the website`}
        actions={
          <Button variant="primary" icon={Plus} onClick={() => openForm(null)}>
            Add client
          </Button>
        }
      />

      <SearchInput value={search} onChange={setSearch} placeholder="Search clients…" className="max-w-md" />

      {loading ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {Array.from({ length: 10 }, (_, i) => <Skeleton key={i} className="aspect-[4/3] rounded-2xl" />)}
        </div>
      ) : visible.length === 0 ? (
        <Card>
          <EmptyState
            icon={Users}
            title={clients.length ? "No clients match" : "No clients yet"}
            description={clients.length ? "Try another name." : "Add client logos to show them on the website."}
            action={!clients.length && <Button variant="primary" icon={Plus} onClick={() => openForm(null)}>Add client</Button>}
          />
        </Card>
      ) : (
        <div className="admin-stagger grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {visible.map((client) => (
            <Card key={client.id} interactive className="group relative overflow-hidden">
              <button
                type="button"
                onClick={() => openForm(client)}
                className="flex aspect-[4/3] w-full items-center justify-center p-6"
                aria-label={`Edit ${client.name}`}
              >
                {client.logo ? (
                  <img src={logoUrl(client)} alt={client.name} className="max-h-full max-w-full object-contain transition-transform duration-300 group-hover:scale-105" />
                ) : (
                  <span className="text-3xl font-semibold text-white/25">{client.name?.charAt(0)?.toUpperCase()}</span>
                )}
              </button>
              <div className="flex items-center gap-2 border-t border-white/[0.06] px-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-white">{client.name}</p>
                  <p className="text-[11px] text-white/35">Order {client.position ?? "—"}</p>
                </div>
                <div className="flex sm:opacity-0 sm:transition-opacity sm:group-hover:opacity-100">
                  <IconButton icon={Pencil} label={`Edit ${client.name}`} onClick={() => openForm(client)} />
                  <IconButton icon={Trash2} label={`Delete ${client.name}`} tone="danger" onClick={() => handleDelete(client)} />
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Drawer
        open={!!editing}
        onClose={closeForm}
        title={isNew ? "Add client" : `Edit ${editing?.name || "client"}`}
        subtitle={isNew ? "The logo appears in the clients strip on the website." : "Changes go live right after saving."}
        footer={
          <>
            {!isNew && editing && (
              <Button variant="danger" icon={Trash2} onClick={() => handleDelete(editing)} className="mr-auto">
                Delete
              </Button>
            )}
            <Button variant="ghost" onClick={closeForm}>Cancel</Button>
            <Button variant="primary" icon={isNew ? Plus : Save} loading={saving} onClick={handleSubmit}>
              {isNew ? "Add client" : "Save changes"}
            </Button>
          </>
        }
      >
        <form onSubmit={handleSubmit} className="space-y-5">
          <Field label="Logo">
            <ImageDrop
              file={logoFile}
              existingUrl={isNew ? "" : logoUrl(editing)}
              onChange={setLogoFile}
              aspect="aspect-[16/9]"
              fit="object-contain"
              hint="PNG with a transparent background works best"
            />
          </Field>
          <Field label="Client name" required error={nameError}>
            <Input
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setNameError("");
              }}
              placeholder="e.g. Nexora"
              autoFocus
            />
          </Field>
          <Field label="Display order" hint="Lower numbers show first. Leave empty to add at the end.">
            <Input type="number" value={position} onChange={(e) => setPosition(e.target.value)} placeholder="Auto" />
          </Field>
          <button type="submit" className="hidden" />
        </form>
      </Drawer>
    </div>
  );
}
