import { requireSession } from "@/lib/auth";
import { unreadCount } from "@/lib/notifications";
import { AppShell } from "@/components/layout/AppShell";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await requireSession();
  const unread = await unreadCount(user.id);
  return (
    <AppShell user={user} unread={unread}>
      {children}
    </AppShell>
  );
}
