"use client";

import { useFormState } from "react-dom";
import { useState } from "react";
import { Eye, EyeOff, Lock, Mail, ArrowLeft } from "lucide-react";
import { loginAction, type AuthState } from "@/app/actions/auth";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { Alert } from "@/components/ui/Alert";

export function LoginForm({ next }: { next?: string }) {
  const [state, formAction] = useFormState<AuthState, FormData>(loginAction, null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);

  return (
    <div>
      <div className="mb-7">
        <h1 className="text-2xl font-black tracking-tight text-slate-900">تسجيل الدخول</h1>
        <p className="mt-1.5 text-sm text-slate-500">
          أدخل بيانات حسابك للوصول إلى لوحة التحكم الخاصة بك.
        </p>
      </div>

      {state?.error && (
        <Alert tone="error" className="mb-5">
          {state.error}
        </Alert>
      )}

      <form action={formAction} className="space-y-4">
        <input type="hidden" name="next" value={next ?? "/dashboard"} />
        <div>
          <label htmlFor="email" className="label">البريد الإلكتروني</label>
          <div className="relative">
            <Mail className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@school.sa"
              className="input pr-10"
              dir="ltr"
            />
          </div>
        </div>

        <div>
          <label htmlFor="password" className="label">كلمة المرور</label>
          <div className="relative">
            <Lock className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="password"
              name="password"
              type={show ? "text" : "password"}
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="input px-10"
              dir="ltr"
            />
            <button
              type="button"
              onClick={() => setShow((v) => !v)}
              className="absolute left-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              aria-label={show ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"}
            >
              {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs">
          <label className="flex cursor-pointer items-center gap-2 font-semibold text-slate-500">
            <input type="checkbox" className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-200" />
            تذكرني
          </label>
          <span className="font-semibold text-slate-400">لإعادة التعيين تواصل مع إدارة المدرسة</span>
        </div>

        <SubmitButton className="btn-primary w-full py-3" pendingText="جارٍ الدخول...">
          <span>دخول إلى المنصة</span>
          <ArrowLeft className="h-4 w-4" />
        </SubmitButton>
      </form>

      <p className="mt-6 text-center text-[11px] leading-relaxed text-slate-400">
        ليس لديك حساب؟ يزوّدك مدير المدرسة أو إدارة المنصة ببيانات الدخول الخاصة بك.
      </p>
    </div>
  );
}
