"use client";

import { cn } from "@/lib/utils";

export function ConfirmSubmit({
  children,
  message = "هل أنت متأكد؟ لا يمكن التراجع عن هذا الإجراء.",
  className,
  title,
}: {
  children: React.ReactNode;
  message?: string;
  className?: string;
  title?: string;
}) {
  return (
    <button
      type="submit"
      title={title}
      className={cn("btn-ghost btn-sm text-rose-600 hover:bg-rose-50", className)}
      onClick={(e) => {
        if (!window.confirm(message)) e.preventDefault();
      }}
    >
      {children}
    </button>
  );
}
