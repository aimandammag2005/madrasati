"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  LayoutDashboard,
  Building2,
  CreditCard,
  BarChart3,
  Users,
  GraduationCap,
  BookOpen,
  CalendarDays,
  ClipboardCheck,
  BookMarked,
  Wallet,
  ReceiptText,
  TrendingDown,
  Megaphone,
  Bell,
  FileBarChart,
  Settings,
  ShieldCheck,
  UserCircle,
  LogOut,
  Menu,
  X,
  Search,
  ChevronDown,
  Layers,
  Award,
  NotebookPen,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import { Logo, LogoMark } from "@/components/brand/Logo";
import { Avatar } from "@/components/ui/Avatar";
import { ROLE_LABELS, PLAN_MAP } from "@/lib/constants";
import { cn } from "@/lib/utils";
import type { SessionUser } from "@/lib/auth";
import { logoutAction } from "@/app/actions/auth";

type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  badge?: number;
};

type NavSection = { title: string; items: NavItem[] };

function getNav(role: string, unread: number): NavSection[] {
  const notifications: NavItem = { href: "/notifications", label: "الإشعارات", icon: Bell, badge: unread };
  const profile: NavItem = { href: "/profile", label: "الملف الشخصي", icon: UserCircle };

  switch (role) {
    case "PLATFORM_ADMIN":
      return [
        { title: "الرئيسية", items: [{ href: "/dashboard", label: "لوحة المنصة", icon: LayoutDashboard }] },
        {
          title: "إدارة المنصة",
          items: [
            { href: "/platform/schools", label: "المدارس", icon: Building2 },
            { href: "/platform/subscriptions", label: "الاشتراكات", icon: CreditCard },
            { href: "/platform/reports", label: "تقارير المنصة", icon: BarChart3 },
          ],
        },
        { title: "الحساب", items: [notifications, profile] },
      ];
    case "SCHOOL_ADMIN":
      return [
        { title: "الرئيسية", items: [{ href: "/dashboard", label: "لوحة التحكم", icon: LayoutDashboard }] },
        {
          title: "إدارة المدرسة",
          items: [
            { href: "/students", label: "الطلاب", icon: Users },
            { href: "/teachers", label: "المعلمون", icon: GraduationCap },
            { href: "/academics", label: "الفصول والمواد", icon: Layers },
            { href: "/timetable", label: "الجدول الدراسي", icon: CalendarDays },
          ],
        },
        {
          title: "العملية التعليمية",
          items: [
            { href: "/attendance", label: "الحضور والغياب", icon: ClipboardCheck },
            { href: "/exams", label: "الاختبارات والدرجات", icon: BookOpen },
            { href: "/homework", label: "الواجبات", icon: BookMarked },
            { href: "/announcements", label: "الإعلانات", icon: Megaphone },
          ],
        },
        {
          title: "المالية والتقارير",
          items: [
            { href: "/fees", label: "الرسوم والفواتير", icon: Wallet },
            { href: "/expenses", label: "المصروفات", icon: TrendingDown },
            { href: "/reports", label: "التقارير", icon: FileBarChart },
          ],
        },
        {
          title: "النظام",
          items: [
            notifications,
            { href: "/audit", label: "سجل العمليات", icon: ShieldCheck },
            { href: "/settings", label: "الإعدادات", icon: Settings },
            profile,
          ],
        },
      ];
    case "ACCOUNTANT":
      return [
        { title: "الرئيسية", items: [{ href: "/dashboard", label: "لوحة التحكم", icon: LayoutDashboard }] },
        {
          title: "المالية",
          items: [
            { href: "/fees", label: "الرسوم والفواتير", icon: Wallet },
            { href: "/expenses", label: "المصروفات", icon: TrendingDown },
            { href: "/reports", label: "التقارير المالية", icon: FileBarChart },
          ],
        },
        { title: "الحساب", items: [notifications, profile] },
      ];
    case "TEACHER":
      return [
        { title: "الرئيسية", items: [{ href: "/dashboard", label: "لوحة المعلم", icon: LayoutDashboard }] },
        {
          title: "العملية التعليمية",
          items: [
            { href: "/timetable", label: "جدولي الدراسي", icon: CalendarDays },
            { href: "/attendance", label: "الحضور والغياب", icon: ClipboardCheck },
            { href: "/exams", label: "الاختبارات والدرجات", icon: BookOpen },
            { href: "/homework", label: "الواجبات", icon: BookMarked },
            { href: "/announcements", label: "الإعلانات", icon: Megaphone },
            { href: "/reports", label: "تقارير فصولي", icon: FileBarChart },
          ],
        },
        { title: "الحساب", items: [notifications, profile] },
      ];
    case "STUDENT":
      return [
        { title: "الرئيسية", items: [{ href: "/dashboard", label: "بوابتي", icon: LayoutDashboard }] },
        {
          title: "التعلم",
          items: [
            { href: "/timetable", label: "جدولي", icon: CalendarDays },
            { href: "/homework", label: "واجباتي", icon: NotebookPen },
            { href: "/results", label: "نتائجي", icon: Award },
            { href: "/fees", label: "رسومي", icon: ReceiptText },
          ],
        },
        { title: "الحساب", items: [notifications, profile] },
      ];
    case "PARENT":
      return [
        { title: "الرئيسية", items: [{ href: "/dashboard", label: "لوحة ولي الأمر", icon: LayoutDashboard }] },
        {
          title: "متابعة الأبناء",
          items: [
            { href: "/children", label: "أبنائي", icon: Users },
            { href: "/attendance", label: "الحضور والغياب", icon: ClipboardCheck },
            { href: "/results", label: "النتائج", icon: Award },
            { href: "/fees", label: "الرسوم", icon: ReceiptText },
          ],
        },
        { title: "الحساب", items: [notifications, profile] },
      ];
    default:
      return [{ title: "الرئيسية", items: [{ href: "/dashboard", label: "لوحة التحكم", icon: LayoutDashboard }] }];
  }
}

export function AppShell({
  user,
  unread,
  children,
}: {
  user: SessionUser;
  unread: number;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const nav = getNav(user.role, unread);
  const plan = user.schoolPlan ? PLAN_MAP[user.schoolPlan] : null;
  const canSearch = ["SCHOOL_ADMIN", "ACCOUNTANT", "PLATFORM_ADMIN"].includes(user.role);
  const searchTarget = user.role === "PLATFORM_ADMIN" ? "/platform/schools" : "/students";
  const searchPlaceholder = user.role === "PLATFORM_ADMIN" ? "ابحث عن مدرسة..." : "ابحث عن طالب...";

  useEffect(() => {
    setSidebarOpen(false);
    setMenuOpen(false);
  }, [pathname]);

  return (
    <div className="min-h-screen bg-slate-100">
      {sidebarOpen && (
        <button
          type="button"
          aria-label="إغلاق القائمة"
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-40 bg-navy-950/60 backdrop-blur-sm lg:hidden"
        />
      )}

      <aside
        className={cn(
          "fixed inset-y-0 right-0 z-50 flex w-72 flex-col bg-gradient-to-b from-navy-900 via-navy-900 to-navy-950 shadow-2xl transition-transform duration-300 lg:translate-x-0",
          sidebarOpen ? "translate-x-0" : "translate-x-full"
        )}
      >
        <div className="flex items-center justify-between px-5 pb-4 pt-6">
          <Link href="/dashboard" className="flex items-center gap-2.5">
            <Logo light />
          </Link>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white lg:hidden"
            aria-label="إغلاق"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mx-4 mb-4 rounded-xl border border-white/10 bg-white/5 px-3.5 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-500/20 text-brand-300">
              {user.role === "PLATFORM_ADMIN" ? <Building2 className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-bold text-white">
                {user.role === "PLATFORM_ADMIN" ? "إدارة المنصة" : user.schoolName}
              </p>
              <p className="mt-0.5 text-[10px] text-slate-400">
                {user.role === "PLATFORM_ADMIN" ? "جميع المدارس المشتركة" : plan?.name ?? "باقة المدرسة"}
              </p>
            </div>
            {plan && (
              <span className="rounded-full bg-brand-500/15 px-2 py-0.5 text-[10px] font-bold text-brand-300 ring-1 ring-brand-400/20">
                {plan.name.replace("الباقة ", "")}
              </span>
            )}
          </div>
        </div>

        <nav className="flex-1 space-y-5 overflow-y-auto px-3 pb-4">
          {nav.map((section) => (
            <div key={section.title}>
              <p className="mb-1.5 px-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                {section.title}
              </p>
              <div className="space-y-0.5">
                {section.items.map((item) => {
                  const active =
                    pathname === item.href ||
                    (item.href !== "/dashboard" && pathname.startsWith(`${item.href}/`));
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={cn("nav-link", active && "nav-link-active")}
                    >
                      <Icon className="h-[18px] w-[18px] shrink-0" />
                      <span className="flex-1">{item.label}</span>
                      {item.badge ? (
                        <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500 px-1.5 text-[10px] font-bold text-white">
                          {item.badge > 99 ? "99+" : item.badge}
                        </span>
                      ) : null}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="border-t border-white/10 p-3">
          <div className="flex items-center gap-2.5 rounded-xl px-2 py-2">
            <Avatar name={user.name} size="sm" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-bold text-white">{user.name}</p>
              <p className="truncate text-[10px] text-slate-400">{ROLE_LABELS[user.role] ?? user.role}</p>
            </div>
            <form action={logoutAction}>
              <button
                type="submit"
                className="rounded-lg p-2 text-slate-400 transition hover:bg-rose-500/15 hover:text-rose-300"
                title="تسجيل الخروج"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </form>
          </div>
        </div>
      </aside>

      <div className="lg:pr-72">
        <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur no-print">
          <div className="flex h-16 items-center gap-3 px-4 sm:px-6">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-xl p-2 text-slate-500 hover:bg-slate-100 lg:hidden"
              aria-label="فتح القائمة"
            >
              <Menu className="h-5 w-5" />
            </button>

            <div className="hidden items-center gap-2 md:flex">
              <LogoMark className="h-8 w-8 lg:hidden" />
              <div>
                <p className="text-sm font-extrabold text-slate-800">مرحباً، {user.name.split(" ")[0]} 👋</p>
                <p className="text-[11px] text-slate-400">
                  {user.role === "PLATFORM_ADMIN" ? "نظرة عامة على أداء المنصة" : user.schoolName}
                </p>
              </div>
            </div>

            <div className="flex-1" />

            {canSearch && (
              <form action={searchTarget} className="relative hidden w-64 xl:block">
                <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  name="q"
                  placeholder={searchPlaceholder}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pr-9 pl-3 text-sm outline-none transition focus:border-brand-400 focus:bg-white focus:ring-4 focus:ring-brand-50"
                />
              </form>
            )}

            <Link
              href="/notifications"
              className="relative rounded-xl border border-slate-200 bg-white p-2.5 text-slate-500 transition hover:border-brand-200 hover:text-brand-600"
              title="الإشعارات"
            >
              <Bell className="h-[18px] w-[18px]" />
              {unread > 0 && (
                <span className="absolute -left-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-bold text-white ring-2 ring-white">
                  {unread > 9 ? "9+" : unread}
                </span>
              )}
            </Link>

            <div className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                className="flex items-center gap-2 rounded-xl border border-transparent p-1 transition hover:border-slate-200 hover:bg-slate-50"
              >
                <Avatar name={user.name} size="sm" />
                <div className="hidden text-right sm:block">
                  <p className="max-w-[120px] truncate text-xs font-bold text-slate-800">{user.name}</p>
                  <p className="text-[10px] text-slate-400">{ROLE_LABELS[user.role] ?? user.role}</p>
                </div>
                <ChevronDown className="hidden h-4 w-4 text-slate-400 sm:block" />
              </button>

              {menuOpen && (
                <>
                  <button
                    type="button"
                    className="fixed inset-0 z-40 cursor-default"
                    aria-label="إغلاق القائمة"
                    onClick={() => setMenuOpen(false)}
                  />
                  <div className="absolute left-0 top-full z-50 mt-2 w-60 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
                    <div className="border-b border-slate-100 bg-slate-50/70 px-4 py-3">
                      <p className="text-sm font-bold text-slate-800">{user.name}</p>
                      <p className="mt-0.5 text-xs text-slate-400" dir="ltr">
                        {user.email}
                      </p>
                    </div>
                    <div className="p-1.5">
                      <Link
                        href="/profile"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50"
                      >
                        <UserCircle className="h-4 w-4" />
                        الملف الشخصي
                      </Link>
                      {user.role === "SCHOOL_ADMIN" && (
                        <Link
                          href="/settings"
                          onClick={() => setMenuOpen(false)}
                          className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50"
                        >
                          <Settings className="h-4 w-4" />
                          إعدادات المدرسة
                        </Link>
                      )}
                      <form action={logoutAction}>
                        <button
                          type="submit"
                          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-right text-sm font-semibold text-rose-600 hover:bg-rose-50"
                        >
                          <LogOut className="h-4 w-4" />
                          تسجيل الخروج
                        </button>
                      </form>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1500px] p-4 sm:p-6 lg:p-8">{children}</main>

        <footer className="mx-auto flex w-full max-w-[1500px] flex-col items-center justify-between gap-2 px-4 pb-6 text-[11px] text-slate-400 sm:flex-row sm:px-6 lg:px-8 no-print">
          <p>© 2026 مدرستي الذكية — جميع الحقوق محفوظة</p>
          <p>منصة إدارة المدارس المتكاملة · الإصدار 1.0</p>
        </footer>
      </div>
    </div>
  );
}
