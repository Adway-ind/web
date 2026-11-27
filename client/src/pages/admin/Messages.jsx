import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { MessageSquare, Trash2, Mail, MailOpen, ChevronRight } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import {
  PageHeader,
  Card,
  Button,
  SearchInput,
  Tabs,
  Avatar,
  Badge,
  EmptyState,
  ListSkeleton,
  timeAgo,
  formatDateTime,
  cx,
} from "../../components/admin/ui";
import Drawer from "../../components/admin/Drawer";
import { useConfirm, useToast } from "../../components/admin/feedback";

const lower = (v) => String(v || "").toLowerCase();

export default function Messages() {
  const { authFetch } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const [params, setParams] = useSearchParams();

  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState(() => params.get("q") || "");
  const [filter, setFilter] = useState("all");
  const openId = params.get("open");

  const fetchMsgs = useCallback(() => {
    authFetch("/api/admin/messages")
      .then((data) => setMessages(Array.isArray(data) ? data : []))
      .catch((err) => toast.error("Couldn't load messages", err.message))
      .finally(() => setLoading(false));
  }, [authFetch, toast]);

  useEffect(() => {
    fetchMsgs();
  }, [fetchMsgs]);

  const setOpen = (id) => {
    const next = new URLSearchParams(params);
    if (id) next.set("open", id);
    else next.delete("open");
    setParams(next, { replace: true });
  };

  const selected = messages.find((m) => String(m.id) === String(openId)) || null;

  const toggleRead = async (id, silent = false) => {
    try {
      const updated = await authFetch(`/api/admin/messages/${id}/read`, { method: "PATCH" });
      setMessages((prev) => prev.map((m) => (m.id === id ? updated : m)));
      if (!silent) toast.success(updated?.read ? "Marked as read" : "Marked as unread");
    } catch (err) {
      toast.error("Couldn't update message", err.message);
    }
  };

  const openMessage = (msg) => {
    setOpen(msg.id);
    if (!msg.read) toggleRead(msg.id, true);
  };

  const deleteMsg = async (msg) => {
    const ok = await confirm({
      title: "Delete message?",
      message: `The message from ${msg.name} will be removed permanently.`,
      danger: true,
    });
    if (!ok) return;
    try {
      await authFetch(`/api/admin/messages/${msg.id}`, { method: "DELETE" });
      setMessages((prev) => prev.filter((m) => m.id !== msg.id));
      if (String(openId) === String(msg.id)) setOpen(null);
      toast.success("Message deleted");
    } catch (err) {
      toast.error("Couldn't delete message", err.message);
    }
  };

  const unreadCount = messages.filter((m) => !m.read).length;
  const filtered = messages.filter((m) => {
    const q = lower(search);
    const matches = !q || [m.name, m.email, m.subject, m.message].map(lower).some((v) => v.includes(q));
    return matches && (filter === "all" || (filter === "unread" ? !m.read : m.read));
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Messages"
        description={`${messages.length} messages`}
        meta={unreadCount > 0 && <Badge tone="new" dot>{unreadCount} unread</Badge>}
      />

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Tabs
          value={filter}
          onChange={setFilter}
          options={[
            { value: "all", label: "All", count: messages.length },
            { value: "unread", label: "Unread", count: unreadCount },
            { value: "read", label: "Read", count: messages.length - unreadCount },
          ]}
        />
        <SearchInput value={search} onChange={setSearch} placeholder="Search messages…" className="lg:w-80" />
      </div>

      <Card className="overflow-hidden">
        {loading ? (
          <ListSkeleton rows={5} />
        ) : filtered.length === 0 ? (
          <EmptyState icon={MessageSquare} title={messages.length ? "Nothing matches" : "No messages yet"} />
        ) : (
          <ul className="admin-stagger divide-y divide-white/[0.05]">
            {filtered.map((msg) => (
              <li key={msg.id}>
                <button
                  type="button"
                  onClick={() => openMessage(msg)}
                  className={cx(
                    "group flex w-full items-center gap-4 px-4 py-3.5 text-left transition-colors hover:bg-white/[0.03] sm:px-5",
                    String(openId) === String(msg.id) && "bg-white/[0.04]",
                  )}
                >
                  <div className="relative">
                    <Avatar name={msg.name} />
                    {!msg.read && (
                      <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-sky-400 ring-2 ring-[#0b0b0b]" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className={cx("truncate text-sm", msg.read ? "font-medium text-white/70" : "font-semibold text-white")}>
                      {msg.name}
                      {msg.subject && <span className="font-normal text-white/45"> · {msg.subject}</span>}
                    </p>
                    <p className="truncate text-xs text-white/45">{msg.message}</p>
                  </div>
                  <span className="hidden w-24 shrink-0 whitespace-nowrap text-right text-xs text-white/35 sm:block">{timeAgo(msg.createdAt)}</span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-white/20 group-hover:text-white/60" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Drawer
        open={!!selected}
        onClose={() => setOpen(null)}
        title={selected?.subject || selected?.name}
        subtitle={selected ? `${selected.name} · ${selected.email} · ${formatDateTime(selected.createdAt)}` : ""}
        footer={
          selected && (
            <>
              <Button variant="danger" icon={Trash2} onClick={() => deleteMsg(selected)} className="mr-auto">
                Delete
              </Button>
              <Button icon={selected.read ? Mail : MailOpen} onClick={() => toggleRead(selected.id)}>
                {selected.read ? "Mark unread" : "Mark read"}
              </Button>
              <Button variant="primary" icon={Mail} onClick={() => (window.location.href = `mailto:${selected.email}`)}>
                Reply
              </Button>
            </>
          )
        }
      >
        {selected && (
          <p className="whitespace-pre-wrap text-sm leading-relaxed text-white/80">{selected.message}</p>
        )}
      </Drawer>
    </div>
  );
}
