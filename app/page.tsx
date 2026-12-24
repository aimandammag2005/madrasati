import Link from "next/link";
import {
  ArrowLeft,
  BadgeCheck,
  BarChart3,
  Bell,
  BookOpen,
  Building2,
  CalendarDays,
  Check,
  ChevronLeft,
  ClipboardCheck,
  CreditCard,
  FileBarChart,
  GraduationCap,
  Layers,
  LockKeyhole,
  Minus,
  School,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { Logo, LogoMark } from "@/components/brand/Logo";
import { PLANS, PLAN_FEATURE_MATRIX } from "@/lib/constants";

const features = [
  {
    icon: Building2,
    title: "منصة متعددة المدارس",
    text: "حساب مستقل وبيانات معزولة لكل مدرسة، مع لوحة مركزية لمدير المنصة لإدارة الاشتراكات والتفعيل.",
    tone: "bg-brand-50 text-brand-600",
  },
  {
    icon: LayoutDashboardIcon,
    title: "لوحة لكل مستخدم",
    text: "واجهات مخصصة لمدير المدرسة والمعلم والطالب وولي الأمر والمحاسب — كلٌ يرى ما يحتاجه فقط.",
    tone: "bg-sky-50 text-sky-600",
  },
  {
    icon: ClipboardCheck,
    title: "حضور وغياب ذكي",
    text: "تسجيل الحضور بالصف، تنبيه أولياء الأمور فور الغياب، وتقارير حضور وغياب تفصيلية.",
    tone: "bg-amber-50 text-amber-600",
  },
  {
    icon: BookOpen,
    title: "اختبارات ودرجات",
    text: "إنشاء الاختبارات، إدخال الدرجات، نشر النتائج، وتحليل الأداء الدراسي لكل طالب وصف.",
    tone: "bg-violet-50 text-violet-600",
  },
  {
    icon: Wallet,
    title: "رسوم وفواتير ومصروفات",
    text: "خطط رسوم، فواتير تلقائية، دفعات جزئية، إيصالات، وتقارير مالية دقيقة للمحاسب والإدارة.",
    tone: "bg-emerald-50 text-emerald-600",
  },
  {
    icon: Bell,
    title: "مركز إشعارات موحد",
    text: "غياب، نتائج، واجبات، إعلانات، واستحقاق رسوم — إشعارات داخلية مع جاهزية SMS وواتساب.",
    tone: "bg-rose-50 text-rose-600",
  },
];

const portals = [
  {
    icon: School,
    title: "مدير المدرسة",
    text: "لوحة إدارة ومتابعة شاملة",
    points: ["الطلاب والمعلمون والفصول", "الحضور والأداء الدراسي", "الحسابات والتقارير"],
    tone: "from-brand-600 to-brand-800",
  },
  {
    icon: GraduationCap,
    title: "المعلم",
    text: "كل أدوات الصف في مكان واحد",
    points: ["الجدول الدراسي", "الحضور والدرجات", "الواجبات والاختبارات"],
    tone: "from-sky-600 to-sky-800",
  },
  {
    icon: Users,
    title: "الطالب",
    text: "بوابة تعلّم شخصية",
    points: ["الواجبات والجدول", "النتائج والدرجات", "إشعارات المدرسة"],
    tone: "from-violet-600 to-violet-800",
  },
  {
    icon: ShieldCheck,
    title: "ولي الأمر",
    text: "متابعة أبنائه أولاً بأول",
    points: ["الحضور والغياب", "النتائج والرسوم", "إشعارات المدرسة"],
    tone: "from-amber-500 to-amber-700",
  },
];

const steps = [
  { num: "01", title: "طلب انضمام المدرسة", text: "تقدم المدرسة بطلب التسجيل، ويعتمده مدير المنصة ويُفعّل اشتراكها." },
  { num: "02", title: "تهيئة المدرسة", text: "يضيف مدير المدرسة المراحل والصفوف والمواد والمعلمين والطلاب." },
  { num: "03", title: "العمل اليومي", text: "يسجّل المعلم الحضور والدرجات والواجبات، ويتابع الطالب وولي الأمر كل شيء." },
  { num: "04", title: "المتابعة والتقارير", text: "لوحات تحليلية وتقارير قابلة للطباعة والتصدير تدعم قرارات الإدارة." },
];

const security = [
  "عزل كامل لبيانات كل مدرسة",
  "صلاحيات دقيقة لكل دور",
  "تشفير كلمات المرور وجلسات آمنة",
  "سجل عمليات إداري قابل للمراجعة",
  "نسخ احتياطي دوري للبيانات",
  "إمكانية إيقاف أي حساب فوراً",
];

function LayoutDashboardIcon(props: React.ComponentProps<typeof Sparkles>) {
  return (
    <svg {...props} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="7" height="9" rx="1" />
      <rect x="14" y="3" width="7" height="5" rx="1" />
      <rect x="14" y="12" width="7" height="9" rx="1" />
      <rect x="3" y="16" width="7" height="5" rx="1" />
    </svg>
  );
}

function HeroMock() {
  return (
    <div className="relative mx-auto w-full max-w-[560px]">
      <div className="absolute -inset-6 rounded-[2.5rem] bg-brand-400/10 blur-2xl" />
      <div className="relative overflow-hidden rounded-3xl border border-white/15 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-4 py-2.5">
          <div className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
            <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
          </div>
          <p className="text-[10px] font-bold text-slate-400">app.madrasati.sa/dashboard</p>
          <LogoMark className="h-5 w-5" />
        </div>
        <div className="flex bg-slate-50">
          <div className="w-24 shrink-0 bg-navy-900 p-3">
            <div className="mb-4 flex items-center gap-1.5">
              <LogoMark className="h-5 w-5" />
              <span className="text-[7px] font-bold text-white">مدرستي</span>
            </div>
            {["الرئيسية", "الطلاب", "المعلمون", "الحضور", "الدرجات", "الرسوم"].map((item, i) => (
              <div
                key={item}
                className={`mb-1 rounded-md px-1.5 py-1 text-[7px] font-semibold ${
                  i === 0 ? "bg-brand-500/25 text-brand-200" : "text-slate-400"
                }`}
              >
                {item}
              </div>
            ))}
          </div>
          <div className="flex-1 p-3.5">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <p className="text-[9px] font-extrabold text-slate-800">لوحة تحكم المدرسة</p>
                <p className="text-[6px] text-slate-400">الفصل الدراسي الثاني 1448هـ</p>
              </div>
              <div className="flex gap-1">
                <span className="h-4 w-4 rounded-full bg-slate-200" />
                <span className="h-4 w-4 rounded-full bg-slate-200" />
              </div>
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {[
                { label: "الطلاب", value: "1,250", color: "bg-brand-50 text-brand-600" },
                { label: "المعلمون", value: "85", color: "bg-sky-50 text-sky-600" },
                { label: "الفصول", value: "48", color: "bg-violet-50 text-violet-600" },
                { label: "الرسوم", value: "1.2M", color: "bg-amber-50 text-amber-600" },
              ].map((s) => (
                <div key={s.label} className="rounded-lg border border-slate-100 bg-white p-1.5">
                  <div className={`mb-1 h-3 w-3 rounded ${s.color}`} />
                  <p className="text-[9px] font-extrabold text-slate-800">{s.value}</p>
                  <p className="text-[6px] text-slate-400">{s.label}</p>
                </div>
              ))}
            </div>
            <div className="mt-2 grid grid-cols-5 gap-1.5">
              <div className="col-span-3 rounded-lg border border-slate-100 bg-white p-2">
                <div className="mb-1 flex items-center justify-between">
                  <p className="text-[7px] font-bold text-slate-700">الحضور الأسبوعي</p>
                  <p className="text-[6px] text-brand-600">92%</p>
                </div>
                <div className="flex h-16 items-end gap-1">
                  {[55, 70, 48, 85, 92, 74, 88].map((h, i) => (
                    <div
                      key={i}
                      className={`flex-1 rounded-t ${i === 4 ? "bg-brand-500" : "bg-brand-100"}`}
                      style={{ height: `${h}%` }}
                    />
                  ))}
                </div>
              </div>
              <div className="col-span-2 rounded-lg border border-slate-100 bg-white p-2">
                <p className="mb-1.5 text-[7px] font-bold text-slate-700">توزيع الطلاب</p>
                <div className="flex items-center gap-2">
                  <div className="h-12 w-12 rounded-full bg-[conic-gradient(#10b981_0_55%,#38bdf8_55%_80%,#a78bfa_80%_100%)]">
                    <div className="m-2 h-8 w-8 rounded-full bg-white" />
                  </div>
                  <div className="space-y-1 text-[6px] text-slate-500">
                    <p>ابتدائي 55%</p>
                    <p>متوسط 25%</p>
                    <p>ثانوي 20%</p>
                  </div>
                </div>
              </div>
            </div>
            <div className="mt-2 rounded-lg border border-slate-100 bg-white p-2">
              <p className="mb-1 text-[7px] font-bold text-slate-700">أحدث الطلاب</p>
              {[
                ["طالب ١", "الصف الخامس - أ", "حاضر"],
                ["طالبة ٢", "الصف الخامس - ب", "حاضر"],
                ["طالب ٣", "الصف الخامس - أ", "غائب"],
              ].map(([name, cls, status]) => (
                <div key={name} className="flex items-center justify-between border-t border-slate-50 py-1 first:border-0">
                  <div className="flex items-center gap-1">
                    <span className="flex h-3.5 w-3.5 items-center justify-center rounded-full bg-slate-100 text-[5px] font-bold text-slate-500">
                      {name[0]}
                    </span>
                    <span className="text-[6px] font-semibold text-slate-600">{name}</span>
                  </div>
                  <span className="text-[5px] text-slate-400">{cls}</span>
                  <span
                    className={`rounded-full px-1 py-0.5 text-[5px] font-bold ${
                      status === "حاضر" ? "bg-emerald-50 text-emerald-600" : "bg-rose-50 text-rose-600"
                    }`}
                  >
                    {status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="absolute -right-5 top-24 hidden w-44 rounded-2xl border border-white/10 bg-navy-800/95 p-3 shadow-2xl backdrop-blur sm:block">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-rose-500/20 text-rose-300">
            <Bell className="h-3.5 w-3.5" />
          </span>
          <div>
            <p className="text-[9px] font-bold text-white">تم تسجيل غياب</p>
            <p className="text-[7px] text-slate-400">طالب — الصف الخامس أ</p>
          </div>
        </div>
        <div className="mt-2 flex items-center gap-2 border-t border-white/10 pt-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-500/20 text-brand-300">
            <Check className="h-3.5 w-3.5" />
          </span>
          <div>
            <p className="text-[9px] font-bold text-white">تم نشر النتيجة</p>
            <p className="text-[7px] text-slate-400">الرياضيات — 86/100</p>
          </div>
        </div>
      </div>

      <div className="absolute -bottom-5 -left-4 hidden items-center gap-2 rounded-2xl border border-slate-100 bg-white px-3.5 py-2.5 shadow-xl sm:flex">
        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
          <BadgeCheck className="h-4 w-4" />
        </span>
        <div>
          <p className="text-[9px] font-extrabold text-slate-800">نسبة الحضور اليوم</p>
          <p className="text-[7px] text-slate-400">94% من إجمالي الطلاب</p>
        </div>
      </div>
    </div>
  );
}

export default function HomePage() {
  return (
    <div className="min-h-screen bg-white">
      <header className="sticky top-0 z-40 border-b border-slate-100 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-20 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Logo />
          <nav className="hidden items-center gap-7 text-sm font-semibold text-slate-600 lg:flex">
            <a href="#features" className="transition hover:text-brand-600">المزايا</a>
            <a href="#portals" className="transition hover:text-brand-600">البوابات</a>
            <a href="#how" className="transition hover:text-brand-600">كيف تعمل</a>
            <a href="#pricing" className="transition hover:text-brand-600">الباقات</a>
            <a href="#security" className="transition hover:text-brand-600">الأمان</a>
          </nav>
          <div className="flex items-center gap-2">
            <Link href="/login" className="hidden items-center gap-1.5 rounded-xl px-3.5 py-2.5 text-sm font-bold text-slate-600 transition hover:bg-slate-100 sm:inline-flex">
              تسجيل الدخول
              <ChevronLeft className="h-4 w-4" />
            </Link>
            <Link href="/register-school" className="btn-primary">
              <School className="h-4 w-4" />
              <span className="hidden sm:inline">اطلب انضمام مدرستك</span>
              <span className="sm:hidden">انضم إلينا</span>
            </Link>
          </div>
        </div>
      </header>

      <section className="relative overflow-hidden bg-navy-900">
        <div className="pointer-events-none absolute inset-0">
          <div className="absolute -right-32 -top-40 h-[480px] w-[480px] rounded-full bg-brand-500/15 blur-3xl" />
          <div className="absolute -left-40 bottom-0 h-[420px] w-[420px] rounded-full bg-sky-500/10 blur-3xl" />
          <div
            className="absolute inset-0 opacity-[0.06]"
            style={{
              backgroundImage:
                "linear-gradient(to right, white 1px, transparent 1px), linear-gradient(to bottom, white 1px, transparent 1px)",
              backgroundSize: "56px 56px",
            }}
          />
        </div>

        <div className="relative mx-auto grid max-w-7xl gap-14 px-4 pb-24 pt-16 sm:px-6 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:px-8 lg:pb-28 lg:pt-20">
          <div>
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-brand-400/25 bg-brand-400/10 px-3.5 py-1.5 text-xs font-bold text-brand-200">
              <Sparkles className="h-3.5 w-3.5" />
              منصة سعودية متكاملة لإدارة المدارس
            </div>
            <h1 className="text-4xl font-black leading-[1.15] tracking-tight text-white sm:text-5xl lg:text-[3.4rem]">
              منصة واحدة.
              <br />
              <span className="bg-gradient-to-l from-brand-300 via-brand-400 to-emerald-200 bg-clip-text text-transparent">
                مئات المدارس.
              </span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-300 sm:text-lg">
              مدرستي الذكية تجمع إدارة الطلاب والمعلمين والحضور والاختبارات والرسوم والتقارير في
              منصة واحدة آمنة، مع بوابات مخصصة لكل مستخدم وتطبيق للهاتف.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link href="/register-school" className="inline-flex items-center gap-2 rounded-xl bg-brand-500 px-6 py-3.5 text-sm font-extrabold text-white shadow-lg shadow-brand-900/40 transition hover:bg-brand-400">
                ابدأ الآن بمدرستك
                <ArrowLeft className="h-4 w-4" />
              </Link>
              <Link href="/login" className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/5 px-6 py-3.5 text-sm font-bold text-white transition hover:bg-white/10">
                تسجيل الدخول
              </Link>
            </div>
            <div className="mt-10 grid max-w-lg grid-cols-2 gap-x-6 gap-y-5 border-t border-white/10 pt-7 sm:grid-cols-4">
              {[
                ["سحابي", "بدون تنصيب"],
                ["عربي", "واجهة RTL أصلية"],
                ["آمن", "عزل بيانات المدارس"],
                ["جوال", "تطبيق Android و iPhone"],
              ].map(([value, label]) => (
                <div key={label}>
                  <p className="text-2xl font-extrabold text-white">{value}</p>
                  <p className="mt-0.5 text-[11px] text-slate-400">{label}</p>
                </div>
              ))}
            </div>
          </div>
          <HeroMock />
        </div>
      </section>

      <section className="border-b border-slate-100 bg-white py-6">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-x-8 gap-y-3 px-4 text-xs font-bold text-slate-400 sm:text-sm">
          <span className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-brand-500" /> بيانات معزولة لكل مدرسة</span>
          <span className="hidden h-4 w-px bg-slate-200 sm:block" />
          <span className="flex items-center gap-2"><Smartphone className="h-4 w-4 text-brand-500" /> تطبيق Android وiPhone</span>
          <span className="hidden h-4 w-px bg-slate-200 sm:block" />
          <span className="flex items-center gap-2"><FileBarChart className="h-4 w-4 text-brand-500" /> تقارير PDF وExcel</span>
          <span className="hidden h-4 w-px bg-slate-200 sm:block" />
          <span className="flex items-center gap-2"><CreditCard className="h-4 w-4 text-brand-500" /> اشتراكات شهرية وسنوية</span>
        </div>
      </section>

      <section id="features" className="bg-slate-50 py-20 lg:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <span className="badge bg-brand-50 text-brand-700">المزايا</span>
            <h2 className="mt-4 text-3xl font-black tracking-tight text-slate-900 sm:text-4xl">
              كل ما تحتاجه المدرسة في نظام واحد
            </h2>
            <p className="mt-4 text-slate-500">
              من تسجيل الطالب حتى التقرير المالي — بدون ملفات Excel متفرقة أو أنظمة لا تتحدث مع بعضها.
            </p>
          </div>
          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((f) => {
              const Icon = f.icon;
              return (
                <div key={f.title} className="group card card-pad transition hover:-translate-y-0.5 hover:shadow-xl">
                  <div className={`stat-icon ${f.tone}`}>
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 text-base font-extrabold text-slate-800">{f.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-500">{f.text}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section id="portals" className="bg-white py-20 lg:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:items-center">
            <div>
              <span className="badge bg-sky-50 text-sky-700">بوابات مخصصة</span>
              <h2 className="mt-4 text-3xl font-black tracking-tight text-slate-900 sm:text-4xl">
                لكل مستخدم واجهته المناسبة
              </h2>
              <p className="mt-4 leading-relaxed text-slate-500">
                لا يرى المستخدم إلا ما يخصه. مدير المدرسة يدير، المعلم يعلّم، الطالب يتعلم، وولي الأمر
                يتابع — كل ذلك من نفس المنصة وبصلاحيات دقيقة.
              </p>
              <div className="mt-6 space-y-3">
                {["صلاحيات مستقلة لكل دور", "بيانات الطلاب محمية", "تجربة عربية أصلية RTL"].map((t) => (
                  <div key={t} className="flex items-center gap-2 text-sm font-semibold text-slate-600">
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-brand-50 text-brand-600">
                      <Check className="h-3 w-3" />
                    </span>
                    {t}
                  </div>
                ))}
              </div>
              <Link href="/login" className="btn-primary mt-8">
                الدخول إلى المنصة
                <ArrowLeft className="h-4 w-4" />
              </Link>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {portals.map((p) => {
                const Icon = p.icon;
                return (
                  <div key={p.title} className={`relative overflow-hidden rounded-2xl bg-gradient-to-br ${p.tone} p-5 text-white shadow-lg`}>
                    <div className="absolute -left-6 -top-6 h-24 w-24 rounded-full bg-white/10" />
                    <div className="relative">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/20">
                        <Icon className="h-5 w-5" />
                      </div>
                      <h3 className="mt-3.5 text-lg font-extrabold">{p.title}</h3>
                      <p className="text-xs text-white/70">{p.text}</p>
                      <ul className="mt-3.5 space-y-1.5 text-xs text-white/85">
                        {p.points.map((point) => (
                          <li key={point} className="flex items-center gap-1.5">
                            <span className="h-1 w-1 rounded-full bg-white/60" />
                            {point}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      <section id="how" className="border-y border-slate-100 bg-slate-50 py-20 lg:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <span className="badge bg-violet-50 text-violet-700">كيف تعمل</span>
            <h2 className="mt-4 text-3xl font-black tracking-tight text-slate-900 sm:text-4xl">
              من الموافقة إلى الانطلاق في 4 خطوات
            </h2>
          </div>
          <div className="mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
            {steps.map((s, i) => (
              <div key={s.num} className="relative card card-pad">
                <span className="text-3xl font-black text-brand-100">{s.num}</span>
                <h3 className="mt-2 text-base font-extrabold text-slate-800">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-500">{s.text}</p>
                {i < steps.length - 1 && (
                  <span className="absolute -left-2.5 top-1/2 hidden h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-300 lg:flex">
                    <ChevronLeft className="h-3 w-3" />
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="pricing" className="bg-white py-20 lg:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <span className="badge bg-amber-50 text-amber-700">الباقات</span>
            <h2 className="mt-4 text-3xl font-black tracking-tight text-slate-900 sm:text-4xl">
              باقات تناسب كل مدرسة
            </h2>
            <p className="mt-4 text-slate-500">
              ابدأ بالباقة التي تحتاجها اليوم، وارتقِ عندما تكبر مدرستك. الأسعار سنوية لكل مدرسة.
            </p>
          </div>
          <div className="mt-12 grid gap-6 lg:grid-cols-3">
            {PLANS.map((plan) => {
              const popular = "popular" in plan && plan.popular;
              return (
                <div
                  key={plan.code}
                  className={`relative rounded-2xl border p-6 ${
                    popular
                      ? "border-brand-500 bg-gradient-to-b from-brand-50/70 to-white shadow-xl ring-1 ring-brand-500"
                      : "border-slate-200 bg-white shadow-card"
                  }`}
                >
                  {popular && (
                    <span className="absolute -top-3 right-6 rounded-full bg-brand-600 px-3 py-1 text-[11px] font-bold text-white shadow">
                      الأكثر اختياراً
                    </span>
                  )}
                  <h3 className="text-lg font-extrabold text-slate-800">{plan.name}</h3>
                  <p className="mt-1 text-xs text-slate-500">{plan.tagline}</p>
                  <div className="mt-5 flex items-end gap-1.5">
                    <span className="text-4xl font-black text-slate-900">{plan.price.toLocaleString("en-US")}</span>
                    <span className="mb-1 text-xs font-semibold text-slate-400">ر.س / {plan.period}</span>
                  </div>
                  <Link
                    href={`/register-school?plan=${plan.code}`}
                    className={`mt-5 flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-extrabold transition ${
                      popular
                        ? "bg-brand-600 text-white hover:bg-brand-700"
                        : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    اختر الباقة
                    <ArrowLeft className="h-4 w-4" />
                  </Link>
                  <ul className="mt-6 space-y-3 text-sm">
                    {plan.features.map((f) => (
                      <li key={f} className="flex items-start gap-2 text-slate-600">
                        <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-600">
                          <Check className="h-2.5 w-2.5" />
                        </span>
                        {f}
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>

          <div className="mt-12 overflow-hidden rounded-2xl border border-slate-200">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50">
                  <th className="px-4 py-3.5 text-right text-xs font-bold text-slate-500">الميزة</th>
                  <th className="px-3 py-3.5 text-center text-xs font-bold text-slate-500">الأساسية</th>
                  <th className="bg-brand-50/60 px-3 py-3.5 text-center text-xs font-bold text-brand-700">الاحترافية</th>
                  <th className="px-3 py-3.5 text-center text-xs font-bold text-slate-500">المتقدمة</th>
                </tr>
              </thead>
              <tbody>
                {PLAN_FEATURE_MATRIX.map((row) => (
                  <tr key={row.feature} className="border-t border-slate-100">
                    <td className="px-4 py-3 font-semibold text-slate-600">{row.feature}</td>
                    {(["BASIC", "PRO", "ENTERPRISE"] as const).map((code) => {
                      const val = row[code];
                      return (
                        <td key={code} className={`px-3 py-3 text-center ${code === "PRO" ? "bg-brand-50/40" : ""}`}>
                          {val === true ? (
                            <Check className="mx-auto h-4 w-4 text-brand-600" />
                          ) : val === false ? (
                            <X className="mx-auto h-4 w-4 text-slate-300" />
                          ) : (
                            <span className="text-[11px] font-bold text-amber-600">{val}</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-4 text-center text-xs text-slate-400">
            * عدد الطلاب وحدود الاستخدام تُحدد عند إطلاق المشروع، ويمكن تخصيص عرض للمجمعات التعليمية.
          </p>
        </div>
      </section>

      <section id="security" className="bg-navy-900 py-20 lg:py-24">
        <div className="mx-auto grid max-w-7xl gap-12 px-4 sm:px-6 lg:grid-cols-2 lg:items-center lg:px-8">
          <div>
            <span className="badge bg-brand-500/15 text-brand-300 ring-1 ring-brand-400/20">الأمان أولاً</span>
            <h2 className="mt-4 text-3xl font-black tracking-tight text-white sm:text-4xl">
              بيانات أطفالك.. أمانة لا تُساوم
            </h2>
            <p className="mt-4 leading-relaxed text-slate-300">
              بنينا المنصة من الأساس لتعزل بيانات كل مدرسة، وتمنح كل مستخدم أقل صلاحيات يحتاجها،
              مع تسجيل كامل للعمليات الإدارية ونسخ احتياطي دوري.
            </p>
            <div className="mt-7 grid gap-3 sm:grid-cols-2">
              {security.map((s) => (
                <div key={s} className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-white/5 px-3.5 py-3 text-xs font-semibold text-slate-200">
                  <LockKeyhole className="h-4 w-4 shrink-0 text-brand-300" />
                  {s}
                </div>
              ))}
            </div>
          </div>
          <div className="relative">
            <div className="rounded-3xl border border-white/10 bg-gradient-to-br from-white/10 to-white/[0.02] p-7 backdrop-blur">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-500/20 text-brand-300">
                  <ShieldCheck className="h-6 w-6" />
                </div>
                <div>
                  <p className="font-extrabold text-white">حماية متعددة الطبقات</p>
                  <p className="text-xs text-slate-400">عزل البيانات · الصلاحيات · التشفير</p>
                </div>
              </div>
              <div className="mt-6 space-y-4">
                {[
                  ["عزل بيانات المدارس", "99.9%"],
                  ["تغطية سجل العمليات", "100%"],
                  ["نسخ احتياطي دوري", "يومي"],
                ].map(([label, value]) => (
                  <div key={label}>
                    <div className="mb-1.5 flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-300">{label}</span>
                      <span className="font-extrabold text-brand-300">{value}</span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                      <div className="h-full w-full rounded-full bg-gradient-to-l from-brand-400 to-brand-600" />
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-6 flex items-center gap-2 rounded-xl bg-navy-950/50 px-3.5 py-3 text-[11px] text-slate-400 ring-1 ring-white/5">
                <LockKeyhole className="h-3.5 w-3.5 text-brand-400" />
                تشفير الاتصال TLS، وكلمات مرور مشفرة بـ bcrypt.
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="bg-white py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-l from-brand-700 via-brand-600 to-emerald-500 px-6 py-12 text-center text-white shadow-2xl sm:px-12">
            <div className="pointer-events-none absolute inset-0 opacity-10" style={{ backgroundImage: "radial-gradient(circle at 20% 20%, white 1px, transparent 1px)", backgroundSize: "24px 24px" }} />
            <div className="relative">
              <h2 className="text-3xl font-black tracking-tight sm:text-4xl">جاهز لتنقل مدرستك إلى مستوى آخر؟</h2>
              <p className="mx-auto mt-3 max-w-xl text-sm text-white/85">
                انضم إلى منصة مدرستي الذكية وابدأ بإدارة مدرستك من مكان واحد — بدون تنصيب، وبسرعة.
              </p>
              <div className="mt-7 flex flex-wrap justify-center gap-3">
                <Link href="/register-school" className="inline-flex items-center gap-2 rounded-xl bg-white px-6 py-3.5 text-sm font-extrabold text-brand-700 shadow transition hover:bg-brand-50">
                  اطلب انضمام مدرستك
                  <ArrowLeft className="h-4 w-4" />
                </Link>
                <Link href="/login" className="inline-flex items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-6 py-3.5 text-sm font-bold text-white transition hover:bg-white/20">
                  تسجيل الدخول
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-100 bg-slate-50 py-10">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-5 px-4 sm:px-6 md:flex-row lg:px-8">
          <Logo compact />
          <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-semibold text-slate-500">
            <a href="#features" className="hover:text-brand-600">المزايا</a>
            <a href="#pricing" className="hover:text-brand-600">الباقات</a>
            <a href="#security" className="hover:text-brand-600">الأمان</a>
            <Link href="/register-school" className="hover:text-brand-600">طلب انضمام</Link>
            <Link href="/login" className="hover:text-brand-600">تسجيل الدخول</Link>
          </div>
          <p className="text-[11px] text-slate-400">© 2026 مدرستي الذكية — جميع الحقوق محفوظة</p>
        </div>
      </footer>
    </div>
  );
}
