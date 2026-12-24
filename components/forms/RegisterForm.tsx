"use client";

import Link from "next/link";
import { useFormState } from "react-dom";
import { useState } from "react";
import { Building2, CheckCircle2, Lock, Mail, Phone, User, ArrowLeft } from "lucide-react";
import { registerSchoolAction, type RegisterState } from "@/app/actions/registration";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { Alert } from "@/components/ui/Alert";
import { PLANS } from "@/lib/constants";

export function RegisterForm({ defaultPlan = "PRO" }: { defaultPlan?: string }) {
  const [state, formAction] = useFormState<RegisterState, FormData>(registerSchoolAction, null);
  const [plan, setPlan] = useState(defaultPlan);

  if (state?.success) {
    return (
      <div className="card card-pad text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-brand-50 text-brand-600">
          <CheckCircle2 className="h-8 w-8" />
        </div>
        <h2 className="mt-5 text-2xl font-black text-slate-900">تم استلام طلبك بنجاح</h2>
        <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-slate-500">
          وصل طلب تسجيل مدرستك إلى إدارة المنصة. سيتم مراجعته وتفعيل حساب المدرسة، ثم يمكنك
          تسجيل الدخول باستخدام بريد مدير المدرسة وكلمة المرور التي اخترتها.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Link href="/login" className="btn-primary">الذهاب إلى تسجيل الدخول</Link>
          <Link href="/" className="btn-secondary">الصفحة الرئيسية</Link>
        </div>
        <p className="mt-5 text-[11px] text-slate-400">عادةً تتم المراجعة خلال يوم عمل واحد.</p>
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-5">
      {state?.error && <Alert tone="error">{state.error}</Alert>}

      <div className="card card-pad">
        <div className="mb-5 flex items-center gap-2.5">
          <span className="stat-icon bg-brand-50 text-brand-600"><Building2 className="h-5 w-5" /></span>
          <div>
            <h2 className="text-sm font-extrabold text-slate-800">بيانات المدرسة</h2>
            <p className="text-[11px] text-slate-400">المعلومات الأساسية التي ستظهر في المنصة</p>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="schoolName" className="label">اسم المدرسة *</label>
            <input id="schoolName" name="schoolName" required className="input" placeholder="مثال: مدرسة المستقبل الأهلية" />
          </div>
          <div>
            <label htmlFor="city" className="label">المدينة *</label>
            <input id="city" name="city" required className="input" placeholder="الرياض" />
          </div>
          <div>
            <label htmlFor="stage" className="label">المرحلة</label>
            <select id="stage" name="stage" className="input" defaultValue="عام">
              <option value="عام">عام (ابتدائي / متوسط / ثانوي)</option>
              <option value="ابتدائي">ابتدائي</option>
              <option value="متوسط">متوسط</option>
              <option value="ثانوي">ثانوي</option>
              <option value="رياض أطفال">رياض أطفال</option>
              <option value="ابتدائي ومتوسط">ابتدائي ومتوسط</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="address" className="label">العنوان</label>
            <input id="address" name="address" className="input" placeholder="الحي، الشارع" />
          </div>
          <div>
            <label htmlFor="schoolPhone" className="label">هاتف المدرسة</label>
            <input id="schoolPhone" name="schoolPhone" className="input" placeholder="011xxxxxxx" dir="ltr" />
          </div>
          <div>
            <label htmlFor="schoolEmail" className="label">بريد المدرسة</label>
            <input id="schoolEmail" name="schoolEmail" type="email" className="input" placeholder="info@school.sa" dir="ltr" />
          </div>
        </div>
      </div>

      <div className="card card-pad">
        <div className="mb-5 flex items-center gap-2.5">
          <span className="stat-icon bg-sky-50 text-sky-600"><User className="h-5 w-5" /></span>
          <div>
            <h2 className="text-sm font-extrabold text-slate-800">حساب مدير المدرسة</h2>
            <p className="text-[11px] text-slate-400">سيكون هذا الحساب مسؤولاً عن إدارة المدرسة</p>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="adminName" className="label">الاسم الكامل *</label>
            <input id="adminName" name="adminName" required className="input" placeholder="مثال: نورة الحربي" />
          </div>
          <div>
            <label htmlFor="email" className="label">البريد الإلكتروني *</label>
            <div className="relative">
              <Mail className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input id="email" name="email" type="email" required className="input pr-10" placeholder="manager@school.sa" dir="ltr" />
            </div>
          </div>
          <div>
            <label htmlFor="phone" className="label">الجوال</label>
            <div className="relative">
              <Phone className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input id="phone" name="phone" className="input pr-10" placeholder="05xxxxxxxx" dir="ltr" />
            </div>
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="password" className="label">كلمة المرور *</label>
            <div className="relative">
              <Lock className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input id="password" name="password" type="password" required minLength={6} className="input pr-10" placeholder="6 أحرف على الأقل" dir="ltr" />
            </div>
            <p className="hint">ستُشفّر كلمة المرور ولا يمكن لأي شخص الاطلاع عليها.</p>
          </div>
        </div>
      </div>

      <div className="card card-pad">
        <div className="mb-4">
          <h2 className="text-sm font-extrabold text-slate-800">اختر الباقة</h2>
          <p className="text-[11px] text-slate-400">يمكنك الترقية أو التغيير لاحقاً بالتواصل مع إدارة المنصة</p>
        </div>
        <input type="hidden" name="plan" value={plan} />
        <div className="grid gap-3 sm:grid-cols-3">
          {PLANS.map((p) => (
            <button
              key={p.code}
              type="button"
              onClick={() => setPlan(p.code)}
              className={`rounded-xl border p-3.5 text-right transition ${
                plan === p.code
                  ? "border-brand-500 bg-brand-50/60 ring-1 ring-brand-500"
                  : "border-slate-200 bg-white hover:border-brand-200"
              }`}
            >
              <div className="flex items-center justify-between">
                <p className="text-xs font-extrabold text-slate-800">{p.name.replace("الباقة ", "")}</p>
                <span className={`h-3.5 w-3.5 rounded-full border-2 ${plan === p.code ? "border-brand-600 bg-brand-600" : "border-slate-300"}`} />
              </div>
              <p className="mt-1 text-lg font-black text-slate-900">
                {p.price.toLocaleString("en-US")} <span className="text-[10px] font-semibold text-slate-400">ر.س/سنة</span>
              </p>
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-col items-center gap-3">
        <SubmitButton className="btn-primary w-full py-3.5" pendingText="جارٍ إرسال الطلب...">
          إرسال طلب الانضمام
          <ArrowLeft className="h-4 w-4" />
        </SubmitButton>
        <p className="text-center text-[11px] text-slate-400">
          بإرسال الطلب أنت توافق على سياسة الاستخدام وحماية البيانات. لا يتم تفعيل المدرسة قبل موافقة إدارة المنصة.
        </p>
      </div>
    </form>
  );
}
