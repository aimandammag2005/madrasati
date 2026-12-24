import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("h-11 w-11", className)}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="logo-bg" x1="8" y1="4" x2="56" y2="60" gradientUnits="userSpaceOnUse">
          <stop stopColor="#10b981" />
          <stop offset="0.55" stopColor="#059669" />
          <stop offset="1" stopColor="#047857" />
        </linearGradient>
        <linearGradient id="logo-book" x1="14" y1="40" x2="50" y2="54" gradientUnits="userSpaceOnUse">
          <stop stopColor="#ecfdf5" />
          <stop offset="1" stopColor="#a7f3d9" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="60" height="60" rx="17" fill="url(#logo-bg)" />
      <rect x="2.75" y="2.75" width="58.5" height="58.5" rx="16.25" stroke="white" strokeOpacity="0.18" strokeWidth="1.5" />
      <path
        d="M32 14.5L51 23.5L32 32.5L13 23.5L32 14.5Z"
        fill="white"
        fillOpacity="0.96"
      />
      <path
        d="M21.5 27.5V37C21.5 40.3 26.2 43 32 43C37.8 43 42.5 40.3 42.5 37V27.5"
        stroke="white"
        strokeOpacity="0.9"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path
        d="M51 23.5V35.5"
        stroke="#fbbf24"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <circle cx="51" cy="38.5" r="2.4" fill="#fbbf24" />
      <path
        d="M14 41.5C19.8 38.6 25.9 38.6 32 42C38.1 38.6 44.2 38.6 50 41.5V50C44.2 47.1 38.1 47.1 32 50.5C25.9 47.1 19.8 47.1 14 50V41.5Z"
        fill="url(#logo-book)"
      />
      <path d="M32 42V50.5" stroke="#047857" strokeOpacity="0.35" strokeWidth="1.6" />
    </svg>
  );
}

export function Logo({
  className,
  light = false,
  compact = false,
}: {
  className?: string;
  light?: boolean;
  compact?: boolean;
}) {
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <LogoMark className={compact ? "h-9 w-9" : "h-11 w-11"} />
      <div className="leading-tight">
        <div
          className={cn(
            "font-extrabold tracking-tight",
            compact ? "text-base" : "text-xl",
            light ? "text-white" : "text-navy-900"
          )}
        >
          مدرستي الذكية
        </div>
        <div
          className={cn(
            "font-bold tracking-[0.18em]",
            compact ? "text-[10px]" : "text-xs",
            light ? "text-brand-300" : "text-brand-600"
          )}
          dir="ltr"
        >
          MADRASATI
        </div>
      </div>
    </div>
  );
}
