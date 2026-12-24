import Link from "next/link";
import type { Metadata } from "next";
import {
  Megaphone,
  Plus,
  Trash2,
  Users,
  GraduationCap,
  UserRound,
  HeartHandshake,
  Bell,
  CalendarDays,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireSchoolRole } from "@/lib/auth";
import { createAnnouncementAction, deleteAnnouncementAction } from "@/app/actions/announcements";
import { PageHeader } from "@/components/ui/PageHeader";
import { StateForm } from "@/components/forms/StateForm";
import { ConfirmSubmit } from "@/components/ui/ConfirmSubmit";
import { EmptyState } from "@/components/ui/EmptyState";
import { Alert } from "@/components/ui/Alert";
import { formatDateTime } from "@/lib/utils";
import { AUDIENCES } from "@/lib/constants";

export const metadata: Metadata = { title: "الإعلانات" };

const AUDIENCE_META: Record<string, { icon: typeof Users; classes: string; desc: string }> = {
  ALL: { icon: Users, classes: "bg-brand-50 text-brand-700", desc: "جميع منتسبي المدرسة" },
  TEACHERS: { icon: GraduationCap, classes: "bg-sky-50 text-sky-700", desc: "المعلمون فقط" },
  STUDENTS: { icon: UserRound, classes: "bg-violet-50 text-violet-700", desc: "الطلاب فقط" },
  PARENTS: { icon: HeartHandshake, classes: "bg-amber-50 text-amber-700", desc: "أولياء الأمور فقط" },
};

/** الجماهير المسموح لكل دور برؤيتها */
const VISIBLE_AUDIENCES: Record<string, string[]> = {
  SCHOOL_ADMIN: ["ALL", "TEACHERS", "STUDENTS", "PARENTS"],
  TEACHER: ["ALL", "TEACHERS"],
  ACCOUNTANT: ["ALL"],
  STUDENT: ["ALL", "STUDENTS"],
  PARENT: ["ALL", "PARENTS"],
};

export default async function AnnouncementsPage({
  searchParams,
}: {
  searchParams: { audience?: string };
}) {
  const user = await requireSchoolRole("SCHOOL_ADMIN", "TEACHER", "ACCOUNTANT", "STUDENT", "PARENT");
  const schoolId = user.schoolId;
  const canCreate = user.role === "SCHOOL_ADMIN" || user.role === "TEACHER";
  const canDelete = user.role === "SCHOOL_ADMIN";
  const visible = VISIBLE_AUDIENCES[user.role] ?? ["ALL"];
  const filter = searchParams.audience && visible.includes(searchParams.audience) ? searchParams.audience : "";

  const announcements = await prisma.announcement.findMany({
    where: {
      schoolId,
      audience: filter ? filter : { in: visible },
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  const counts = visible.map((a) => ({
    code: a,
    count: announcements.filter((x) => x.audience === a).length,
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        title="الإعلانات"
        subtitle={
          canCreate
            ? "نشر الإعلانات والتعميمات المدرسية وإشعار الفئة المستهدفة تلقائياً"
            : "آخر الإعلانات والتعميمات الموجهة إليك من إدارة المدرسة"
        }
      />

      {user.role === "TEACHER" && (
        <Alert tone="info">
          <p className="text-xs leading-relaxed">
            يمكنك نشر إعلانات موجهة لجميع منتسبي المدرسة أو للمعلمين فقط. الإعلانات الموجهة للطلاب وأولياء الأمور تنشرها إدارة المدرسة.
          </p>
        </Alert>
      )}

      <div className="flex flex-wrap gap-2">
        <Link
          href="/announcements"
          className={`badge ${!filter ? "bg-brand-600 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"}`}
        >
          جميع الإعلانات
        </Link>
        {visible.map((a) => (
          <Link
            key={a}
            href={`/announcements?audience=${a}`}
            className={`badge ${filter === a ? "bg-brand-600 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"}`}
          >
            {AUDIENCES[a]}
          </Link>
        ))}
      </div>

      <div className={canCreate ? "grid gap-6 xl:grid-cols-3" : "grid gap-6"}>
        <div className={canCreate ? "space-y-6 xl:col-span-2" : "space-y-6"}>
          {announcements.length === 0 ? (
            <div className="card">
              <EmptyState
                icon={<Megaphone className="h-7 w-7" />}
                title={filter ? "لا توجد إعلانات في هذه الفئة" : "لا توجد إعلانات حالياً"}
                description={
                  canCreate
                    ? "انشر أول إعلان من النموذج المجاور، وسيصل إشعار تلقائي للفئة المستهدفة."
                    : "ستظهر هنا الإعلانات والتحميلات الصادرة من إدارة المدرسة."
                }
              />
            </div>
          ) : (
            <div className="space-y-4">
              {announcements.map((a) => {
                const meta = AUDIENCE_META[a.audience] ?? AUDIENCE_META.ALL;
                const Icon = meta.icon;
                return (
                  <article key={a.id} className="card card-pad">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex min-w-0 items-start gap-3">
                        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${meta.classes}`}>
                          <Icon className="h-5 w-5" />
                        </span>
                        <div className="min-w-0">
                          <h2 className="text-sm font-extrabold text-slate-800">{a.title}</h2>
                          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-400">
                            <span className="inline-flex items-center gap-1">
                              <CalendarDays className="h-3.5 w-3.5" />
                              {formatDateTime(a.createdAt)}
                            </span>
                            {a.createdByName && <span>بواسطة: <strong className="font-semibold text-slate-500">{a.createdByName}</strong></span>}
                            <span className={`badge ${meta.classes}`}>{AUDIENCES[a.audience] ?? a.audience}</span>
                          </div>
                        </div>
                      </div>
                      {canDelete && (
                        <form action={deleteAnnouncementAction}>
                          <input type="hidden" name="announcementId" value={a.id} />
                          <ConfirmSubmit
                            message={`سيتم حذف الإعلان «${a.title}» نهائياً. هل أنت متأكد؟`}
                            className="!p-2 text-slate-400 hover:!bg-rose-50 hover:!text-rose-600"
                            title="حذف الإعلان"
                          >
                            <Trash2 className="h-4 w-4" />
                          </ConfirmSubmit>
                        </form>
                      )}
                    </div>
                    <p className="mt-4 whitespace-pre-line border-t border-slate-100 pt-4 text-sm leading-relaxed text-slate-600">
                      {a.body}
                    </p>
                  </article>
                );
              })}
            </div>
          )}
        </div>

        {canCreate && (
          <div className="space-y-5">
            <div className="card card-pad">
              <div className="mb-4 flex items-center gap-2.5">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                  <Plus className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="section-title">إعلان جديد</h2>
                  <p className="muted mt-0.5">سيصل إشعار تلقائي للفئة المستهدفة</p>
                </div>
              </div>
              <StateForm action={createAnnouncementAction} submitLabel="نشر الإعلان" pendingLabel="جارٍ نشر الإعلان...">
                <div className="space-y-3.5">
                  <div>
                    <label className="label" htmlFor="ann-title">عنوان الإعلان *</label>
                    <input id="ann-title" name="title" required className="input" placeholder="مثال: موعد إجازة منتصف الفصل" />
                  </div>
                  <div>
                    <label className="label" htmlFor="ann-body">نص الإعلان *</label>
                    <textarea
                      id="ann-body"
                      name="body"
                      rows={5}
                      required
                      className="input resize-none leading-relaxed"
                      placeholder="اكتب تفاصيل الإعلان والتعليمات المطلوبة..."
                    />
                  </div>
                  <div>
                    <label className="label" htmlFor="ann-audience">الفئة المستهدفة *</label>
                    <select id="ann-audience" name="audience" required className="input" defaultValue="ALL">
                      <option value="ALL">جميع منتسبي المدرسة</option>
                      <option value="TEACHERS">المعلمون فقط</option>
                      {user.role === "SCHOOL_ADMIN" && (
                        <>
                          <option value="STUDENTS">الطلاب فقط</option>
                          <option value="PARENTS">أولياء الأمور فقط</option>
                        </>
                      )}
                    </select>
                    <p className="hint">يُرسل إشعار فوري داخل النظام لكل من تنطبق عليه الفئة المستهدفة.</p>
                  </div>
                </div>
              </StateForm>
            </div>

            <div className="card card-pad">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
                  <Bell className="h-4 w-4" />
                </span>
                <h2 className="section-title">قنوات الوصول</h2>
              </div>
              <p className="mt-3 text-xs leading-relaxed text-slate-500">
                يظهر الإعلان فوراً في صفحة الإعلانات لدى الفئة المستهدفة، ويُرسل إشعار داخل مركز الإشعارات لكل مستخدم مع رابط مباشر للإعلان.
              </p>
              <div className="mt-4 grid grid-cols-2 gap-2 text-center">
                {counts.map((c) => {
                  const m = AUDIENCE_META[c.code] ?? AUDIENCE_META.ALL;
                  return (
                    <div key={c.code} className="rounded-xl bg-slate-50 px-2 py-2.5">
                      <p className="text-lg font-black text-slate-800">{c.count}</p>
                      <p className="text-[10px] font-bold text-slate-500">{AUDIENCES[c.code]}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
