import { AlertCircle, CheckCircle2, Info } from "lucide-react";
import { cn } from "@/lib/utils";

const tones = {
  error: {
    wrap: "bg-rose-50 text-rose-700 ring-rose-200",
    icon: AlertCircle,
  },
  success: {
    wrap: "bg-emerald-50 text-emerald-700 ring-emerald-200",
    icon: CheckCircle2,
  },
  info: {
    wrap: "bg-sky-50 text-sky-700 ring-sky-200",
    icon: Info,
  },
};

export function Alert({
  tone = "info",
  children,
  className,
}: {
  tone?: keyof typeof tones;
  children: React.ReactNode;
  className?: string;
}) {
  const t = tones[tone];
  const Icon = t.icon;
  return (
    <div className={cn("flex items-start gap-2.5 rounded-xl px-4 py-3 text-sm font-semibold ring-1", t.wrap, className)}>
      <Icon className="mt-0.5 h-4 w-4 shrink-0" />
      <div>{children}</div>
    </div>
  );
}
