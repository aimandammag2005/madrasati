import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ArrowRight, CheckCircle2, ShieldCheck, Smartphone, Users } from "lucide-react";
import { Logo, LogoMark } from "@/components/brand/Logo";
import { LoginForm } from "@/components/forms/LoginForm";
import { getSession, safeNextPath } from "@/lib/auth";

export const metadata: Metadata = { title: "تسجيل الدخول" };

export default async function LoginPage({ searchParams }: { searchParams: { next?: string } }) {
  // التحقق الفعلي من الجلسة يتم عبر قاعدة البيانات (وليس مجرد وجود الكوكيز)
  const session = await getSession();
  if (session) redirect(safeNextPath(searchParams.next));

  return (
    <div className="min-h-screen bg-white lg:grid lg:grid-cols-[1.05fr_0.95fr]">
      <aside className="relative hidden overflow-hidden bg-navy-900 lg:flex lg:flex-col lg:justify-between">
        <div className="pointer-events-none absolute inset-0">
          <div className="absolute -right-24 -top-24 h-96 w-96 rounded-full bg-brand-500/15 blur-3xl" />
          <div className="absolute -left-24 bottom-0 h-80 w-80 rounded-full bg-sky-500/10 blur-3xl" />
          <div
            className="absolute inset-0 opacity-[0.05]"
            style={{
              backgroundImage:
                "linear-gradient(to right, white 1px, transparent 1px), linear-gradient(to bottom, white 1px, transparent 1px)",
              backgroundSize: "48px 48px",
            }}
          />
        </div>

        <div className="relative p-10 xl:p-14">
          <Link href="/">
            <Logo light />
          </Link>

          <div className="mt-16 max-w-md">
            <span className="inline-flex items-center gap-2 rounded-full border border-brand-400/20 bg-brand-400/10 px-3 py-1.5 text-[11px] font-bold text-brand-200">
              <ShieldCheck className="h-3.5 w-3.5" />
              منصة آمنة ومعزولة لكل مدرسة
            </span>
            <h2 className="mt-5 text-3xl font-black leading-snug text-white xl:text-4xl">
              كل مدرستك..
              <br />
              <span className="text-brand-300">في لوحة واحدة.</span>
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-slate-300">
              تابع الطلاب والمعلمين والحضور والدرجات والرسوم من أي مكان، مع بوابات مخصصة لكل مستخدم.
            </p>

            <div className="mt-8 space-y-3.5">
              {[
                { icon: Users, text: "بوابات لمدير المدرسة والمعلم والطالب وولي الأمر" },
                { icon: CheckCircle2, text: "حضور ودرجات وواجبات وإشعارات لحظية" },
                { icon: Smartphone, text: "تطبيق Android وiPhone بنفس البيانات" },
              ].map((f) => {
                const Icon = f.icon;
                return (
                  <div key={f.text} className="flex items-start gap-3">
                    <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/10 text-brand-300">
                      <Icon className="h-4 w-4" />
                    </span>
                    <p className="text-sm text-slate-200">{f.text}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="relative m-6 rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur xl:m-10">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-500/20 text-brand-300">
              <ShieldCheck className="h-4 w-4" />
            </span>
            <div>
              <p className="text-sm font-bold text-white">بياناتك محمية ومعزولة</p>
              <p className="mt-1 text-xs leading-relaxed text-slate-300">
                عزل كامل لبيانات كل مدرسة، جلسات موقّعة وآمنة، كلمات مرور مشفّرة، وسجل عمليات إداري
                قابل للمراجعة.
              </p>
            </div>
          </div>
        </div>
      </aside>

      <main className="flex min-h-screen flex-col">
        <div className="flex items-center justify-between border-b border-slate-100 p-4 lg:hidden">
          <Link href="/"><Logo compact /></Link>
          <Link href="/" className="text-xs font-bold text-slate-500">الرئيسية</Link>
        </div>

        <div className="flex flex-1 items-center justify-center px-5 py-10 sm:px-8">
          <div className="w-full max-w-md">
            <div className="mb-8 flex items-center justify-between lg:hidden">
              <LogoMark className="h-10 w-10" />
              <Link href="/register-school" className="text-xs font-bold text-brand-600">
                تسجيل مدرسة جديدة
              </Link>
            </div>
            <LoginForm next={searchParams.next} />
            <div className="mt-8 flex flex-col items-center gap-2 text-center text-xs text-slate-400">
              <p>
                مدرسة جديدة؟{" "}
                <Link href="/register-school" className="font-bold text-brand-600 hover:underline">
                  اطلب الانضمام إلى المنصة
                </Link>
              </p>
              <Link href="/" className="inline-flex items-center gap-1 font-semibold text-slate-400 hover:text-slate-600">
                <ArrowRight className="h-3.5 w-3.5" />
                العودة إلى الصفحة الرئيسية
              </Link>
            </div>
          </div>
        </div>

        <div className="border-t border-slate-100 px-5 py-4 text-center text-[10px] text-slate-400">
          © 2026 مدرستي الذكية · محمي بتشفير الاتصال وحماية كلمات المرور
        </div>
      </main>
    </div>
  );
}
