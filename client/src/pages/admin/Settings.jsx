import { useEffect, useMemo, useState } from "react";
import { Save, ShieldCheck, Key, Globe, Timer, Gauge, RotateCcw, Keyboard } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { PageHeader, Card, Button, Field, Input, Skeleton, Badge } from "../../components/admin/ui";
import { useToast } from "../../components/admin/feedback";

const EMPTY = { siteName: "", contactEmail: "" };

export default function Settings() {
  const { authFetch, user } = useAuth();
  const toast = useToast();
  const [settings, setSettings] = useState(EMPTY);
  const [original, setOriginal] = useState(EMPTY);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    authFetch("/api/admin/settings")
      .then((data) => {
        const next = { ...EMPTY, ...(data || {}) };
        setSettings(next);
        setOriginal(next);
      })
      .catch((err) => toast.error("Couldn't load settings", err.message))
      .finally(() => setLoading(false));
  }, [authFetch, toast]);

  const dirty = useMemo(
    () => Object.keys(EMPTY).some((k) => (settings[k] || "") !== (original[k] || "")),
    [settings, original],
  );

  const emailInvalid = settings.contactEmail && !/^\S+@\S+\.\S+$/.test(settings.contactEmail);

  const handleSave = async (e) => {
    e?.preventDefault();
    if (emailInvalid) return;
    setSaving(true);
    try {
      await authFetch("/api/admin/settings", { method: "PATCH", body: JSON.stringify(settings) });
      setOriginal(settings);
      toast.success("Settings saved");
    } catch (err) {
      toast.error("Couldn't save settings", err.message);
    } finally {
      setSaving(false);
    }
  };

  // Ctrl/⌘ + S saves
  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        if (dirty && !saving) handleSave();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const security = [
    { icon: Key, label: "Authentication", value: "JWT + bcrypt (12 salt rounds)" },
    { icon: Timer, label: "Session timeout", value: "2 hours" },
    { icon: Gauge, label: "Rate limiting", value: "10 login attempts / 15 min" },
  ];

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader title="Settings" description="Site configuration and account security" />

      <Card>
        <form onSubmit={handleSave}>
          <div className="flex items-center gap-3 border-b border-white/[0.06] p-5 sm:p-6">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04]">
              <Globe className="h-[18px] w-[18px] text-white/70" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-white">Site</h2>
              <p className="text-xs text-white/40">General website configuration</p>
            </div>
            {dirty && <Badge tone="pending" className="ml-auto">Unsaved changes</Badge>}
          </div>

          <div className="grid gap-4 p-5 sm:grid-cols-2 sm:p-6">
            {loading ? (
              <>
                <Skeleton className="h-16" />
                <Skeleton className="h-16" />
              </>
            ) : (
              <>
                <Field label="Site name">
                  <Input
                    value={settings.siteName || ""}
                    onChange={(e) => setSettings({ ...settings, siteName: e.target.value })}
                    placeholder="Adway Creations"
                  />
                </Field>
                <Field label="Contact email" error={emailInvalid ? "Enter a valid email address" : undefined}>
                  <Input
                    type="email"
                    value={settings.contactEmail || ""}
                    onChange={(e) => setSettings({ ...settings, contactEmail: e.target.value })}
                    placeholder="hello@adwaycreations.com"
                  />
                </Field>
              </>
            )}
          </div>

          <div className="flex items-center justify-between gap-3 border-t border-white/[0.06] px-5 py-4 sm:px-6">
            <p className="hidden items-center gap-1.5 text-xs text-white/35 sm:flex">
              <Keyboard className="h-3.5 w-3.5" /> Ctrl + S to save
            </p>
            <div className="ml-auto flex gap-2">
              <Button variant="ghost" icon={RotateCcw} disabled={!dirty || saving} onClick={() => setSettings(original)}>
                Discard
              </Button>
              <Button type="submit" variant="primary" icon={Save} loading={saving} disabled={!dirty || emailInvalid}>
                Save changes
              </Button>
            </div>
          </div>
        </form>
      </Card>

      <Card>
        <div className="flex items-center gap-3 border-b border-white/[0.06] p-5 sm:p-6">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04]">
            <ShieldCheck className="h-[18px] w-[18px] text-white/70" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-white">Security</h2>
            <p className="text-xs text-white/40">Authentication and session details</p>
          </div>
        </div>
        <div className="divide-y divide-white/[0.05]">
          <div className="flex items-center justify-between gap-3 px-5 py-4 sm:px-6">
            <div className="min-w-0">
              <p className="text-sm text-white/80">Signed in as</p>
              <p className="truncate text-xs text-white/40">{user?.email}</p>
            </div>
            <Badge>{user?.role || "admin"}</Badge>
          </div>
          {security.map((row) => (
            <div key={row.label} className="flex items-center justify-between gap-3 px-5 py-4 sm:px-6">
              <div className="flex items-center gap-3">
                <row.icon className="h-4 w-4 text-white/35" />
                <div>
                  <p className="text-sm text-white/80">{row.label}</p>
                  <p className="text-xs text-white/40">{row.value}</p>
                </div>
              </div>
              <span className="flex items-center gap-1.5 text-xs text-emerald-300">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> Active
              </span>
            </div>
          ))}
        </div>
      </Card>

      <Card className="border-rose-500/15 bg-rose-500/[0.03] p-5 sm:p-6">
        <h2 className="text-sm font-semibold text-rose-300">Admin password</h2>
        <p className="mt-1.5 text-sm text-white/45">
          To change it, update the <code className="rounded bg-white/[0.06] px-1.5 py-0.5 text-xs text-white/70">ADMIN_PASS</code> environment
          variable on the server and restart it.
        </p>
      </Card>
    </div>
  );
}
