import Link from "next/link";
import type { Metadata } from "next";
import {
  Bell,
  BellRing,
  Check,
  CheckCheck,
  Trash2,
  Info,
  AlertTriangle,
  Award,
  BookMarked,
  Megaphone,
  Wallet,
  MessageSquare,
  Settings2,
  ChevronLeft,
  Inbox,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/auth";
import {
  markNotificationReadAction,
  markAllNotificationsReadAction,
  deleteNotificationAction,
} from "@/app/actions/notifications";
import { PageHeader } from "@/components/ui/PageHeader";
import { EmptyState } from "@/components/ui/EmptyState";
import { timeAgo } from "@/lib/utils";
import { NOTIFICATION_TYPES } from "@/lib/constants";

export const metadata: Metadata = { title: "الإشعارات" };

const TYPE_ICONS: Record<string, typeof Bell> = {
  INFO: Info,
  ABSENCE: AlertTriangle,
  EXAM: Award,
  HOMEWORK: BookMarked,
  ANNOUNCEMENT: Megaphone,
  FEE: Wallet,
  MESSAGE: MessageSquare,
  SYSTEM: Settings2,
};

export default async function NotificationsPage({
  searchParams,
}: {
  searchParams: { filter?: string; type?: string };
}) {
  const user = await requireSession();

  const filter = searchParams.filter === "unread" ? "unread" : "all";
  const type = searchParams.type && NOTIFICATION_TYPES[searchParams.type] ? searchParams.type : "";

  const [notifications, totalCount, unread] = await Promise.all([
    prisma.notification.findMany({
      where: {
        userId: user.id,
        ...(filter === "unread" ? { read: false } : {}),
        ...(type ? { type } : {}),
      },
      orderBy: { createdAt: "desc" },
      take: 200,
    }),
    prisma.notification.count({ where: { userId: user.id } }),
    prisma.notification.count({ where: { userId: user.id, read: false } }),
  ]);

  const isFiltered = filter === "unread" || Boolean(type);

  return (
    <div className="space-y-6">
      <PageHeader
        title="مركز الإشعارات"
        subtitle={`جميع التنبيهات والإشعارات الخاصة بك${unread > 0 ? ` · لديك ${unread} إشعاراً غير مقروء` : " · لا توجد إشعارات غير مقروءة"}`}
        actions={
          unread > 0 ? (
            <form action={markAllNotificationsReadAction}>
              <button type="submit" className="btn-secondary">
                <CheckCheck className="h-4 w-4" />
                تحديد الكل كمقروء
              </button>
            </form>
          ) : undefined
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="card flex items-center gap-3.5 px-4 py-3.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600"><Bell className="h-5 w-5" /></span>
          <div>
            <p className="text-xl font-black text-slate-900">{totalCount.toLocaleString("en-US")}</p>
            <p className="text-[11px] font-semibold text-slate-400">إجمالي الإشعارات</p>
          </div>
        </div>
        <div className="card flex items-center gap-3.5 px-4 py-3.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 text-rose-600"><BellRing className="h-5 w-5" /></span>
          <div>
            <p className="text-xl font-black text-slate-900">{unread.toLocaleString("en-US")}</p>
            <p className="text-[11px] font-semibold text-slate-400">غير مقروء</p>
          </div>
        </div>
        <div className="card flex items-center gap-3.5 px-4 py-3.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600"><CheckCheck className="h-5 w-5" /></span>
          <div>
            <p className="text-xl font-black text-slate-900">{(totalCount - unread).toLocaleString("en-US")}</p>
            <p className="text-[11px] font-semibold text-slate-400">تمت قراءتها</p>
          </div>
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div className="flex flex-wrap gap-2">
            <Link
              href={type ? `/notifications?type=${type}` : "/notifications"}
              className={`badge ${filter === "all" ? "bg-brand-600 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}
            >
              الكل ({totalCount})
            </Link>
            <Link
              href={type ? `/notifications?filter=unread&type=${type}` : "/notifications?filter=unread"}
              className={`badge ${filter === "unread" ? "bg-brand-600 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}
            >
              غير المقروء ({unread})
            </Link>
          </div>
          <form method="GET" className="flex items-center gap-2">
            {filter === "unread" && <input type="hidden" name="filter" value="unread" />}
            <select name="type" defaultValue={type} className="input !w-44 !py-2 !text-xs">
              <option value="">جميع الأنواع</option>
              {Object.entries(NOTIFICATION_TYPES).map(([code, meta]) => (
                <option key={code} value={code}>{meta.label}</option>
              ))}
            </select>
            <button type="submit" className="btn-secondary btn-sm">تصفية</button>
            {isFiltered && <Link href="/notifications" className="btn-ghost btn-sm">مسح</Link>}
          </form>
        </div>

        {notifications.length === 0 ? (
          <EmptyState
            icon={<Inbox className="h-7 w-7" />}
            title={isFiltered ? "لا توجد إشعارات مطابقة" : "لا توجد إشعارات بعد"}
            description={
              isFiltered
                ? "جرّب تغيير التصفية أو عرض جميع الإشعارات."
                : "ستصلك هنا إشعارات الغياب والدرجات والواجبات والرسوم والإعلانات المدرسية."
            }
            action={isFiltered ? <Link href="/notifications" className="btn-secondary">عرض جميع الإشعارات</Link> : undefined}
          />
        ) : (
          <div className="divide-y divide-slate-100">
            {notifications.map((n) => {
              const meta = NOTIFICATION_TYPES[n.type] ?? NOTIFICATION_TYPES.INFO;
              const Icon = TYPE_ICONS[n.type] ?? Bell;
              return (
                <div
                  key={n.id}
                  className={`flex items-start gap-3.5 px-4 py-4 transition sm:px-5 ${n.read ? "bg-white" : "bg-brand-50/40"}`}
                >
                  <span className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${meta.color}`}>
                    <Icon className="h-5 w-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className={`text-sm ${n.read ? "font-bold text-slate-700" : "font-extrabold text-slate-900"}`}>
                        {n.title}
                      </p>
                      {!n.read && <span className="h-2 w-2 rounded-full bg-rose-500" title="غير مقروء" />}
                      <span className="badge bg-slate-100 text-[10px] text-slate-500">{meta.label}</span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-500">{n.body}</p>
                    <p className="mt-1.5 text-[10px] font-semibold text-slate-400">{timeAgo(n.createdAt)}</p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1.5 sm:flex-row sm:items-center">
                    {n.link && (
                      <Link
                        href={n.link}
                        className="inline-flex items-center gap-0.5 rounded-lg px-2 py-1.5 text-[11px] font-bold text-brand-600 hover:bg-brand-50"
                      >
                        عرض
                        <ChevronLeft className="h-3.5 w-3.5" />
                      </Link>
                    )}
                    {!n.read && (
                      <form action={markNotificationReadAction}>
                        <input type="hidden" name="notificationId" value={n.id} />
                        <button
                          type="submit"
                          className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-bold text-slate-500 hover:bg-slate-100"
                          title="تحديد كمقروء"
                        >
                          <Check className="h-3.5 w-3.5" />
                          مقروء
                        </button>
                      </form>
                    )}
                    <form action={deleteNotificationAction}>
                      <input type="hidden" name="notificationId" value={n.id} />
                      <button
                        type="submit"
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        title="حذف الإشعار"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </form>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
