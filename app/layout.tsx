import type { Metadata, Viewport } from "next";
import "@fontsource-variable/cairo";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "مدرستي الذكية | Madrasati",
    template: "%s | مدرستي الذكية",
  },
  description:
    "منصة متكاملة لإدارة المدارس: الطلاب، المعلمون، الحضور، الاختبارات، الرسوم، التقارير، وبوابات لأولياء الأمور والطلاب والمعلمين.",
  applicationName: "مدرستي الذكية",
  keywords: ["إدارة المدارس", "منصة تعليمية", "مدرستي", "Madrasati", "نظام مدرسي"],
};

export const viewport: Viewport = {
  themeColor: "#047857",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl">
      <body>{children}</body>
    </html>
  );
}
