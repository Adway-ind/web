import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  MessageCircle,
  Mail,
  MailOpen,
  Phone,
  Building2,
  Trash2,
  Copy,
  ChevronRight,
  Wallet,
  CalendarClock,
  Briefcase,
  Layers,
  CheckCheck,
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
  Avatar,
  EmptyState,
  ListSkeleton,
  DetailRow,
  timeAgo,
  formatDateTime,
  cx,
} from "../../components/admin/ui";
import Drawer from "../../components/admin/Drawer";
import { useConfirm, useToast } from "../../components/admin/feedback";
import { refreshAdminCounts } from "../../components/admin/useAdminCounts";

const lower = (v) => String(v || "").toLowerCase();

export default function ChatEnquiries() {
  const { authFetch } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const [params, setParams] = useSearchParams();

  const [enquiries, setEnquiries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState(() => params.get("q") || "");
  const [filter, setFilter] = useState("all");
  const openId = params.get("open");

  const fetchEnquiries = useCallback(() => {
    authFetch("/api/admin/chat-enquiries")
      .then((data) => setEnquiries(Array.isArray(data) ? data : []))
      .catch((err) => toast.error("Couldn't load chat enquiries", err.message))
      .finally(() => setLoading(false));
  }, [authFetch, toast]);

  useEffect(() => {
    fetchEnquiries();
  }, [fetchEnquiries]);

  const setOpen = (id) => {
    const next = new URLSearchParams(params);
    if (id) next.set("open", id);
    else next.delete("open");
    setParams(next, { replace: true });
  };

  const selected = enquiries.find((e) => String(e.id) === String(openId)) || null;

  const toggleRead = useCallback(
    async (id, { silent = false } = {}) => {
      try {
        const updated = await authFetch(`/api/admin/chat-enquiries/${id}/read`, { method: "PATCH" });
        setEnquiries((prev) => prev.map((e) => (e.id === id ? updated : e)));
        if (!silent) toast.success(updated?.read ? "Marked as read" : "Marked as unread");
        refreshAdminCounts();
      } catch (err) {
        toast.error("Couldn't update enquiry", err.message);
      }
    },
    [authFetch, toast],
  );

  // Opening an unread enquiry marks it read.
  const openEnquiry = (enquiry) => {
    setOpen(enquiry.id);
    if (!enquiry.read) toggleRead(enquiry.id, { silent: true });
  };

  const markAllRead = async () => {
    const unread = enquiries.filter((e) => !e.read);
    await Promise.allSettled(unread.map((e) => toggleRead(e.id, { silent: true })));
    toast.success(`Marked ${unread.length} as read`);
  };

  const deleteEnquiry = async (enquiry) => {
    const ok = await confirm({
      title: "Delete enquiry?",
      message: `The chat enquiry from ${enquiry.contact?.name || "this visitor"} will be removed permanently.`,
      danger: true,
    });
    if (!ok) return;
    try {
      await authFetch(`/api/admin/chat-enquiries/${enquiry.id}`, { method: "DELETE" });
      setEnquiries((prev) => prev.filter((e) => e.id !== enquiry.id));
      if (String(openId) === String(enquiry.id)) setOpen(null);
      toast.success("Enquiry deleted");
      refreshAdminCounts();
    } catch (err) {
      toast.error("Couldn't delete enquiry", err.message);
    }
  };

  const unreadCount = enquiries.filter((e) => !e.read).length;

  const filtered = useMemo(
    () =>
      enquiries.filter((e) => {
        const q = lower(search);
        const matches =
          !q ||
          [e.contact?.name, e.contact?.email, e.contact?.phone, e.service, e.projectType, e.contact?.business]
            .map(lower)
            .some((v) => v.includes(q));
        const matchFilter = filter === "all" || (filter === "unread" ? !e.read : e.read);
        return matches && matchFilter;
      }),
    [enquiries, search, filter],
  );

  const copy = (text, label) =>
    navigator.clipboard?.writeText(text).then(
      () => toast.success(`${label} copied`),
      () => toast.error("Couldn't copy"),
    );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Chat Enquiries"
        description={`${enquiries.length} enquiries from the website chat assistant`}
        meta={unreadCount > 0 && <Badge tone="new" dot>{unreadCount} unread</Badge>}
        actions={
          unreadCount > 0 && (
            <Button icon={CheckCheck} onClick={markAllRead}>
              Mark all read
            </Button>
          )
        }
      />

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Tabs
          value={filter}
          onChange={setFilter}
          options={[
            { value: "all", label: "All", count: enquiries.length },
            { value: "unread", label: "Unread", count: unreadCount },
            { value: "read", label: "Read", count: enquiries.length - unreadCount },
          ]}
        />
        <SearchInput value={search} onChange={setSearch} placeholder="Search name, service, email…" className="lg:w-80" />
      </div>

      <Card className="overflow-hidden">
        {loading ? (
          <ListSkeleton rows={6} />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={MessageCircle}
            title={enquiries.length ? "Nothing matches" : "No chat enquiries yet"}
            description={enquiries.length ? "Try another search or filter." : "Enquiries collected by the website chatbot appear here."}
          />
        ) : (
          <ul className="admin-stagger divide-y divide-white/[0.05]">
            {filtered.map((e) => (
              <li key={e.id} className="group relative">
                <button
                  type="button"
                  onClick={() => openEnquiry(e)}
                  className={cx(
                    "flex w-full items-center gap-4 px-4 py-3.5 pr-24 text-left transition-colors hover:bg-white/[0.03] sm:px-5 sm:pr-28",
                    String(openId) === String(e.id) && "bg-white/[0.04]",
                  )}
                >
                  <div className="relative">
                    <Avatar name={e.contact?.name} />
                    {!e.read && (
                      <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-sky-400 ring-2 ring-[#0b0b0b]" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className={cx("truncate text-sm", e.read ? "font-medium text-white/70" : "font-semibold text-white")}>
                        {e.contact?.name || "Visitor"}
                      </p>
                      {e.contact?.business && (
                        <span className="hidden truncate text-xs text-white/35 sm:inline">· {e.contact.business}</span>
                      )}
                    </div>
                    <p className="truncate text-xs text-white/45">
                      {[e.service, e.projectType, e.budget].filter(Boolean).join(" · ")}
                    </p>
                  </div>
                  <span className="hidden w-24 shrink-0 whitespace-nowrap text-right text-xs text-white/35 sm:block">{timeAgo(e.createdAt)}</span>
                </button>
                {/* Hover actions */}
                <div className="absolute right-3 top-1/2 flex -translate-y-1/2 items-center gap-0.5 sm:right-4">
                  <IconButton
                    icon={e.read ? Mail : MailOpen}
                    label={e.read ? "Mark unread" : "Mark read"}
                    onClick={() => toggleRead(e.id)}
                    className="opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100"
                  />
                  <IconButton
                    icon={Trash2}
                    label="Delete"
                    tone="danger"
                    onClick={() => deleteEnquiry(e)}
                    className="opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100"
                  />
                  <ChevronRight className="ml-1 hidden h-4 w-4 text-white/20 sm:block" />
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Drawer
        open={!!selected}
        onClose={() => setOpen(null)}
        title={selected?.contact?.name || "Visitor"}
        subtitle={selected ? `${selected.service || "Enquiry"} · ${formatDateTime(selected.createdAt)}` : ""}
        footer={
          selected && (
            <>
              <Button variant="danger" icon={Trash2} onClick={() => deleteEnquiry(selected)} className="mr-auto">
                Delete
              </Button>
              <Button icon={selected.read ? Mail : MailOpen} onClick={() => toggleRead(selected.id)}>
                {selected.read ? "Mark unread" : "Mark read"}
              </Button>
              {selected.contact?.email && (
                <Button variant="primary" icon={Mail} onClick={() => (window.location.href = `mailto:${selected.contact.email}`)}>
                  Reply
                </Button>
              )}
            </>
          )
        }
      >
        {selected && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-2">
              {[
                { icon: Briefcase, label: "Service", value: selected.service },
                { icon: Layers, label: "Project type", value: selected.projectType },
                { icon: Wallet, label: "Budget", value: selected.budget },
                { icon: CalendarClock, label: "Timeline", value: selected.timeline },
              ].map((f) => (
                <div key={f.label} className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-3">
                  <f.icon className="h-4 w-4 text-white/35" />
                  <p className="mt-2 text-[11px] uppercase tracking-wider text-white/35">{f.label}</p>
                  <p className="mt-0.5 text-sm text-white">{f.value || "—"}</p>
                </div>
              ))}
            </div>

            <div className="divide-y divide-white/[0.06]">
              <DetailRow icon={Mail} label="Email">
                {selected.contact?.email && (
                  <span className="flex items-center gap-2">
                    <a href={`mailto:${selected.contact.email}`} className="hover:underline">{selected.contact.email}</a>
                    <IconButton icon={Copy} label="Copy email" className="h-6 w-6" onClick={() => copy(selected.contact.email, "Email")} />
                  </span>
                )}
              </DetailRow>
              <DetailRow icon={Phone} label="Phone">
                {selected.contact?.phone && (
                  <span className="flex items-center gap-2">
                    <a href={`tel:${selected.contact.phone}`} className="hover:underline">{selected.contact.phone}</a>
                    <IconButton icon={Copy} label="Copy phone" className="h-6 w-6" onClick={() => copy(selected.contact.phone, "Phone")} />
                  </span>
                )}
              </DetailRow>
              <DetailRow icon={Building2} label="Business">{selected.contact?.business}</DetailRow>
            </div>

            <div>
              <p className="text-[11px] uppercase tracking-wider text-white/35">Project summary</p>
              <p className="mt-2 whitespace-pre-wrap rounded-xl border border-white/[0.07] bg-white/[0.02] p-4 text-sm leading-relaxed text-white/75">
                {selected.contact?.requirements || "No additional requirements provided."}
              </p>
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}
