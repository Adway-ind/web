import { useCallback, useEffect, useState } from "react";
import { useAuth } from "../../context/AuthContext";

const REFRESH_MS = 60_000;
const WEEK_MS = 7 * 86_400_000;

/*
  Sidebar badge counts, refreshed every minute and whenever an admin page
  fires `window.dispatchEvent(new Event("admin:refresh-counts"))`.
  - applications: status "new"
  - chat: unread chat enquiries
  - contact: contact enquiries from the last 7 days (they have no read flag)
*/
export default function useAdminCounts() {
  const { authFetch, token } = useAuth();
  const [counts, setCounts] = useState({});

  const load = useCallback(async () => {
    if (!token) return;
    const [apps, chat, contact] = await Promise.allSettled([
      authFetch("/api/admin/applications"),
      authFetch("/api/admin/chat-enquiries"),
      authFetch("/api/contact-enquiries"),
    ]);
    const list = (r) => (r.status === "fulfilled" && Array.isArray(r.value) ? r.value : []);
    setCounts({
      applications: list(apps).filter((a) => a.status === "new").length,
      chat: list(chat).filter((e) => !e.read).length,
      contact: list(contact).filter(
        (e) => Date.now() - new Date(e.createdAt || e.created_at).getTime() < WEEK_MS,
      ).length,
    });
  }, [authFetch, token]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- load data on mount
    load();
    const id = setInterval(() => {
      if (document.visibilityState === "visible") load();
    }, REFRESH_MS);
    const onRefresh = () => load();
    window.addEventListener("admin:refresh-counts", onRefresh);
    window.addEventListener("focus", onRefresh);
    return () => {
      clearInterval(id);
      window.removeEventListener("admin:refresh-counts", onRefresh);
      window.removeEventListener("focus", onRefresh);
    };
  }, [load]);

  return counts;
}

export const refreshAdminCounts = () =>
  window.dispatchEvent(new Event("admin:refresh-counts"));
