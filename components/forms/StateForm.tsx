"use client";

import { useFormState } from "react-dom";
import { useEffect, useRef } from "react";
import { Alert } from "@/components/ui/Alert";
import { SubmitButton } from "@/components/ui/SubmitButton";
import type { ActionState } from "@/lib/action-state";
import { cn } from "@/lib/utils";

export function StateForm({
  action,
  children,
  submitLabel,
  pendingLabel = "جارٍ الحفظ...",
  className,
  buttonClassName,
  resetOnSuccess = true,
  footer,
}: {
  action: (state: ActionState, formData: FormData) => Promise<ActionState>;
  children: React.ReactNode;
  submitLabel: string;
  pendingLabel?: string;
  className?: string;
  buttonClassName?: string;
  resetOnSuccess?: boolean;
  footer?: React.ReactNode;
}) {
  const [state, formAction] = useFormState<ActionState, FormData>(action, null);
  const ref = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state?.success && resetOnSuccess) ref.current?.reset();
  }, [state, resetOnSuccess]);

  return (
    <form ref={ref} action={formAction} className={className}>
      {children}
      {state?.error && (
        <Alert tone="error" className="mt-4">
          {state.error}
        </Alert>
      )}
      {state?.success && (
        <Alert tone="success" className="mt-4">
          {state.success}
        </Alert>
      )}
      <div className={cn("mt-5 flex flex-wrap items-center gap-2", footer ? "justify-between" : "")}>
        <SubmitButton className={buttonClassName ?? "btn-primary"} pendingText={pendingLabel}>
          {submitLabel}
        </SubmitButton>
        {footer}
      </div>
    </form>
  );
}
