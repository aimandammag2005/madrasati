import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight, CheckCircle2, ShieldCheck, Sparkles } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { RegisterForm } from "@/components/forms/RegisterForm";

export const metadata: Metadata = { title: "طلب انضمام مدرسة" };

export default function RegisterSchoolPage({ searchParams }: { searchParams: { plan?: string } }) {
  const plan = ["BASIC", "PRO", "ENTERPRISE"].includes(searchParams.plan ?? "")
    ? searchParams.plan!
    : "PRO";

  return (
    <div className="min-h-screen bg-slate-100">
      <header className="border-b border-slate-200/80 bg-white">
        <div className="mx-auto flex h-18 max-w-5xl items-center justify-between px-4 py-4 sm:px-6">
          <Link href="/"><Logo compact /></Link>
          <Link href="/login" className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-brand-600">
            لديك حساب؟
            <span className="text-brand-600">تسجيل الدخول</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:py-14">
        <div className="mx-auto mb-8 max-w-2xl text-center">
          <span className="badge bg-brand-50 text-brand-700 ring-1 ring-brand-100">
            <Sparkles className="h-3 w-3" />
            انضم إلى مدرستي الذكية
          </span>
          <h1 className="mt-4 text-3xl font-black tracking-tight text-slate-900 sm:text-4xl">
            اطلب انضمام مدرستك
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-slate-500">
            املأ البيانات التالية وسيراجع فريق المنصة طلبك. بعد الموافقة يصبح حساب مدير المدرسة
            جاهزاً لإضافة المعلمين والطلاب والبدء فوراً.
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-[1fr_320px] lg:items-start">
          <RegisterForm defaultPlan={plan} />

          <aside className="space-y-4 lg:sticky lg:top-6">
            <div className="card card-pad">
              <h3 className="text-sm font-extrabold text-slate-800">ماذا يحدث بعد الإرسال؟</h3>
              <div className="mt-4 space-y-4">
                {[
                  ["مراجعة الطلب", "تتحقق إدارة المنصة من بيانات المدرسة."],
                  ["تفعيل الاشتراك", "يتم تفعيل حساب المدرسة والباقة المختارة."],
                  ["بدء الإعداد", "يدخل مدير المدرسة ويضيف المعلمين والطلاب."],
                ].map(([title, text], i) => (
                  <div key={title} className="flex gap-3">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-50 text-[11px] font-extrabold text-brand-600">
                      {i + 1}
                    </span>
                    <div>
                      <p className="text-xs font-bold text-slate-700">{title}</p>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-slate-400">{text}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl bg-navy-900 p-5 text-white">
              <div className="flex items-center gap-2 text-brand-300">
                <ShieldCheck className="h-4 w-4" />
                <span className="text-xs font-bold">خصوصيتك محمية</span>
              </div>
              <p className="mt-2.5 text-[11px] leading-relaxed text-slate-300">
                بيانات المدرسة والطلاب معزولة تماماً عن باقي المدارس، وكلمة المرور مشفرة. لن يتم
                مشاركة بياناتك مع أي طرف ثالث.
              </p>
              <ul className="mt-3 space-y-1.5 text-[11px] text-slate-300">
                {["عزل بيانات كل مدرسة", "صلاحيات دقيقة", "نسخ احتياطي دوري"].map((t) => (
                  <li key={t} className="flex items-center gap-1.5">
                    <CheckCircle2 className="h-3 w-3 text-brand-400" />
                    {t}
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-[11px] leading-relaxed text-amber-800">
              <p className="font-bold">ملاحظة</p>
              <p className="mt-1">
                التسجيل مجاني الآن، والدفع يتم بعد اعتماد الطلب. للاستفسار عن الباقات والمجمعات
                التعليمية تواصل مع إدارة المنصة.
              </p>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
