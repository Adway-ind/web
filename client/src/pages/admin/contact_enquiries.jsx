import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import * as XLSX from "xlsx";
import {
  Inbox,
  Mail,
  Building2,
  Briefcase,
  Wallet,
  RefreshCw,
  Trash2,
  Download,
  Send,
  Copy,
  ChevronRight,
  ArrowLeft,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { getApiUrl } from "../../config/api";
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
  DetailRow,
  Field,
  Input,
  Textarea,
  timeAgo,
  formatDateTime,
  cx,
} from "../../components/admin/ui";
import Drawer from "../../components/admin/Drawer";
import { useConfirm, useToast } from "../../components/admin/feedback";
import { refreshAdminCounts } from "../../components/admin/useAdminCounts";

const WEEK_MS = 7 * 86_400_000;
const idOf = (item) => item._id || item.id;
const dateOf = (item) => item.createdAt || item.created_at;
const lower = (v) => String(v || "").toLowerCase();

export default function ContactEnquiries() {
  const { authFetch } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const [params, setParams] = useSearchParams();

  const [enquiries, setEnquiries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState(() => params.get("q") || "");
  const [range, setRange] = useState("all");
  const openId = params.get("open");

  // Reply composer (inside the side panel)
  const [composing, setComposing] = useState(false);
  const [emailSubject, setEmailSubject] = useState("");
  const [emailMessage, setEmailMessage] = useState("");
  const [sending, setSending] = useState(false);

  const fetchEnquiries = useCallback(async () => {
    try {
      const response = await fetch(getApiUrl("/api/contact-enquiries"), {
        method: "GET",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
      });
      const data = await response.json();
      setEnquiries(Array.isArray(data) ? data : []);
    } catch (error) {
      toast.error("Couldn't load contact enquiries", error.message);
      setEnquiries([]);
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- load data on mount
    fetchEnquiries();
  }, [fetchEnquiries]);

  const refresh = async () => {
    setRefreshing(true);
    await fetchEnquiries();
    setRefreshing(false);
    refreshAdminCounts();
  };

  const setOpen = (id) => {
    const next = new URLSearchParams(params);
    if (id) next.set("open", id);
    else next.delete("open");
    setParams(next, { replace: true });
    setComposing(false);
  };

  const selected = enquiries.find((e) => String(idOf(e)) === String(openId)) || null;

  const deleteEnquiry = async (item) => {
    const ok = await confirm({
      title: "Delete enquiry?",
      message: `The enquiry from ${item.name || item.email} will be removed permanently.`,
      danger: true,
    });
    if (!ok) return;
    const id = idOf(item);
    try {
      const response = await authFetch(`/api/admin/contact-enquiries/${id}`, { method: "DELETE" });
      if (response?.error) throw new Error(response.error);
      setEnquiries((prev) => prev.filter((e) => idOf(e) !== id));
      if (String(openId) === String(id)) setOpen(null);
      toast.success("Enquiry deleted");
      refreshAdminCounts();
    } catch (error) {
      toast.error("Couldn't delete enquiry", error.message);
    }
  };

  const startReply = (item) => {
    setEmailSubject("Re: Your enquiry with Adway");
    setEmailMessage(
      `Hi ${item.name || "there"},\n\nThank you for reaching out to Adway. We've reviewed your enquiry and would love to connect.\n\n`,
    );
    setComposing(true);
  };

  const sendEmail = async () => {
    if (!selected || !emailSubject.trim() || !emailMessage.trim()) return;
    setSending(true);
    try {
      const result = await authFetch("/api/admin/send-email", {
        method: "POST",
        body: JSON.stringify({ to: selected.email, subject: emailSubject, message: emailMessage }),
      });
      if (result?.error) throw new Error(result.error);
      toast.success("Email sent", `Delivered to ${selected.email}`);
      setComposing(false);
    } catch (err) {
      toast.error("Email not sent", err.message || "Check the server's email settings.");
    } finally {
      setSending(false);
    }
  };

  const exportToExcel = () => {
    if (filtered.length === 0) return;
    const rows = filtered.map((item) => ({
      Name: item.name,
      Email: item.email,
      Company: item.company || "",
      Service: item.service || "",
      Budget: item.budget || "",
      Message: item.message,
      Date: dateOf(item),
    }));
    const worksheet = XLSX.utils.json_to_sheet(rows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Contact Enquiries");
    XLSX.writeFile(workbook, `contact-enquiries-${new Date().toISOString().split("T")[0]}.xlsx`);
    toast.success(`Exported ${rows.length} enquiries`);
  };

  const [now] = useState(() => Date.now());
  const thisWeek = (item) => now - new Date(dateOf(item)).getTime() < WEEK_MS;

  const filtered = enquiries.filter((item) => {
      const q = lower(search);
      const matches =
        !q || [item.name, item.email, item.company, item.service].map(lower).some((v) => v.includes(q));
      return matches && (range === "all" || now - new Date(dateOf(item)).getTime() < WEEK_MS);
  });

  const weekCount = enquiries.filter(thisWeek).length;

  const copy = (text, label) =>
    navigator.clipboard?.writeText(text).then(
      () => toast.success(`${label} copied`),
      () => toast.error("Couldn't copy"),
    );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Contact Enquiries"
        description={`${enquiries.length} submissions from the Contact page`}
        actions={
          <>
            <Button icon={Download} onClick={exportToExcel} disabled={filtered.length === 0}>
              Export
            </Button>
            <Button icon={RefreshCw} onClick={refresh} loading={refreshing}>
              Refresh
            </Button>
          </>
        }
      />

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Tabs
          value={range}
          onChange={setRange}
          options={[
            { value: "all", label: "All", count: enquiries.length },
            { value: "week", label: "This week", count: weekCount },
          ]}
        />
        <SearchInput value={search} onChange={setSearch} placeholder="Search name, email, company…" className="lg:w-80" />
      </div>

      <Card className="overflow-hidden">
        {loading ? (
          <ListSkeleton rows={6} />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={Inbox}
            title={enquiries.length ? "Nothing matches" : "No contact enquiries yet"}
            description={enquiries.length ? "Try another search." : "Messages sent from the Contact page appear here."}
          />
        ) : (
          <ul className="admin-stagger divide-y divide-white/[0.05]">
            {filtered.map((item) => {
              const id = idOf(item);
              return (
                <li key={id}>
                  <button
                    type="button"
                    onClick={() => setOpen(id)}
                    className={cx(
                      "group flex w-full items-center gap-4 px-4 py-3.5 text-left transition-colors hover:bg-white/[0.03] sm:px-5",
                      String(openId) === String(id) && "bg-white/[0.04]",
                    )}
                  >
                    <Avatar name={item.name} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-sm font-medium text-white">{item.name}</p>
                        {thisWeek(item) && <Badge tone="new">New</Badge>}
                      </div>
                      <p className="truncate text-xs text-white/45">
                        {item.message ? item.message.slice(0, 90) : item.email}
                      </p>
                    </div>
                    <div className="hidden items-center gap-3 md:flex">
                      {item.service && <Badge>{item.service}</Badge>}
                    </div>
                    <span className="hidden w-24 shrink-0 whitespace-nowrap text-right text-xs text-white/35 sm:block">{timeAgo(dateOf(item))}</span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-white/20 transition-transform group-hover:translate-x-0.5 group-hover:text-white/60" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      <Drawer
        open={!!selected}
        onClose={() => setOpen(null)}
        title={composing ? "Reply by email" : selected?.name}
        subtitle={selected ? (composing ? `To ${selected.name} · ${selected.email}` : formatDateTime(dateOf(selected))) : ""}
        footer={
          selected &&
          (composing ? (
            <>
              <Button variant="ghost" icon={ArrowLeft} onClick={() => setComposing(false)} className="mr-auto">
                Back
              </Button>
              <Button
                variant="primary"
                icon={Send}
                onClick={sendEmail}
                loading={sending}
                disabled={!emailSubject.trim() || !emailMessage.trim()}
              >
                {sending ? "Sending…" : "Send email"}
              </Button>
            </>
          ) : (
            <>
              <Button variant="danger" icon={Trash2} onClick={() => deleteEnquiry(selected)} className="mr-auto">
                Delete
              </Button>
              <Button icon={Copy} onClick={() => copy(selected.email, "Email")}>
                Copy email
              </Button>
              <Button variant="primary" icon={Mail} onClick={() => startReply(selected)}>
                Reply
              </Button>
            </>
          ))
        }
      >
        {selected &&
          (composing ? (
            <div className="space-y-4">
              <Field label="To">
                <Input value={selected.email} readOnly className="text-white/60" />
              </Field>
              <Field label="Subject" required>
                <Input value={emailSubject} onChange={(e) => setEmailSubject(e.target.value)} placeholder="Email subject…" />
              </Field>
              <Field label="Message" required hint="Sent through the Adway admin email account.">
                <Textarea
                  value={emailMessage}
                  onChange={(e) => setEmailMessage(e.target.value)}
                  rows={12}
                  placeholder="Write your message…"
                  autoFocus
                />
              </Field>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="divide-y divide-white/[0.06]">
                <DetailRow icon={Mail} label="Email">
                  <a href={`mailto:${selected.email}`} className="hover:underline">{selected.email}</a>
                </DetailRow>
                <DetailRow icon={Building2} label="Company">{selected.company || "Personal / N/A"}</DetailRow>
                <div className="grid grid-cols-2 gap-x-4">
                  <DetailRow icon={Briefcase} label="Service">{selected.service || "General enquiry"}</DetailRow>
                  <DetailRow icon={Wallet} label="Budget">{selected.budget}</DetailRow>
                </div>
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-wider text-white/35">Message</p>
                <p className="mt-2 whitespace-pre-wrap rounded-xl border border-white/[0.07] bg-white/[0.02] p-4 text-sm leading-relaxed text-white/80">
                  {selected.message || "No message provided."}
                </p>
              </div>
            </div>
          ))}
      </Drawer>
    </div>
  );
}
