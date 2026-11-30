import {
  LayoutDashboard,
  Briefcase,
  ClipboardList,
  MessageCircle,
  Inbox,
  Users,
  UsersRound,
  PenSquare,
  Layers,
  Settings,
} from "lucide-react";

// Sidebar + Ctrl+K page list. `badge` names a key from useAdminCounts().
export const ADMIN_NAV_GROUPS = [
  {
    label: "Overview",
    items: [{ to: "/admin", icon: LayoutDashboard, label: "Dashboard", end: true }],
  },
  {
    label: "Inbox",
    items: [
      { to: "/admin/applications", icon: Briefcase, label: "Applications", badge: "applications" },
      { to: "/admin/chat-enquiries", icon: MessageCircle, label: "Chat Enquiries", badge: "chat" },
      { to: "/admin/contact-enquiries", icon: Inbox, label: "Contact Enquiries", badge: "contact" },
    ],
  },
  {
    label: "Content",
    items: [
      { to: "/admin/portfolio", icon: Layers, label: "Portfolio" },
      { to: "/admin/blog", icon: PenSquare, label: "Blog" },
      { to: "/admin/clients", icon: Users, label: "Clients" },
      { to: "/admin/team", icon: UsersRound, label: "Team" },
      { to: "/admin/career-jobs", icon: ClipboardList, label: "Careers" },
    ],
  },
  {
    label: "System",
    items: [{ to: "/admin/settings", icon: Settings, label: "Settings" }],
  },
];

export const ADMIN_NAV = ADMIN_NAV_GROUPS.flatMap((g) => g.items);

export function titleForPath(pathname) {
  const match = [...ADMIN_NAV]
    .sort((a, b) => b.to.length - a.to.length)
    .find((n) => (n.end ? pathname === n.to : pathname.startsWith(n.to)));
  if (pathname.startsWith("/admin/messages")) return "Messages";
  return match?.label || "Admin";
}
