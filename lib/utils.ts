import clsx, { type ClassValue } from "clsx";

export function cn(...inputs: ClassValue[]) {
  return clsx(inputs);
}

export function formatDate(value: Date | string | null | undefined) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, "0")}/${String(d.getDate()).padStart(2, "0")}`;
}

export function formatDateTime(value: Date | string | null | undefined) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  const h = d.getHours();
  const suffix = h >= 12 ? "م" : "ص";
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${formatDate(d)} — ${String(hour12).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")} ${suffix}`;
}

export function formatMoney(value: number | null | undefined) {
  const n = Number(value ?? 0);
  return `${n.toLocaleString("en-US", { maximumFractionDigits: 2 })} ر.س`;
}

export function formatNumber(value: number | null | undefined) {
  return Number(value ?? 0).toLocaleString("en-US");
}

export function compactNumber(value: number | null | undefined) {
  const n = Number(value ?? 0);
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return n.toLocaleString("en-US");
}

export function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

export function toUTCDate(value: string | Date) {
  if (value instanceof Date) return new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate()));
  const [y, m, d] = value.split("-").map(Number);
  return new Date(Date.UTC(y, (m || 1) - 1, d || 1));
}

export function addDays(date: Date, days: number) {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

export function startOfDay(date: Date = new Date()) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function percent(part: number, total: number) {
  if (!total) return 0;
  return Math.round((part / total) * 100);
}

export function classLabel(
  cls: { name: string; gradeLevel?: { name: string } | null } | null | undefined
) {
  if (!cls) return "غير مسند";
  return cls.gradeLevel ? `${cls.gradeLevel.name} - ${cls.name}` : cls.name;
}

export function initials(name: string) {
  const parts = name.trim().split(/\s+/).slice(0, 2);
  return parts.map((p) => p[0]).join("");
}

export function timeAgo(value: Date | string) {
  const date = new Date(value);
  const diff = Date.now() - date.getTime();
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "الآن";
  if (minutes < 60) return `منذ ${minutes} دقيقة`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `منذ ${hours} ساعة`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `منذ ${days} يوم`;
  const months = Math.floor(days / 30);
  if (months < 12) return `منذ ${months} شهر`;
  return `منذ ${Math.floor(months / 12)} سنة`;
}

export function gradeLetter(score: number, max = 100) {
  const pct = (score / max) * 100;
  if (pct >= 90) return { label: "ممتاز", color: "text-emerald-600", bg: "bg-emerald-50" };
  if (pct >= 80) return { label: "جيد جداً", color: "text-brand-600", bg: "bg-brand-50" };
  if (pct >= 70) return { label: "جيد", color: "text-sky-600", bg: "bg-sky-50" };
  if (pct >= 60) return { label: "مقبول", color: "text-amber-600", bg: "bg-amber-50" };
  return { label: "ضعيف", color: "text-rose-600", bg: "bg-rose-50" };
}

export function parseSettings(raw: string | null | undefined) {
  try {
    return raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

export function daysUntil(date: Date | string) {
  const diff = new Date(date).getTime() - startOfDay().getTime();
  return Math.ceil(diff / (24 * 60 * 60 * 1000));
}

export function truncate(text: string, length = 80) {
  return text.length > length ? `${text.slice(0, length)}…` : text;
}

export function csvEscape(value: unknown) {
  const str = String(value ?? "");
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildCsv(headers: string[], rows: unknown[][]) {
  const lines = [headers.map(csvEscape).join(","), ...rows.map((r) => r.map(csvEscape).join(","))];
  return "\uFEFF" + lines.join("\r\n");
}
