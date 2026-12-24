import type { Metadata } from "next";
import { requireSession } from "@/lib/auth";
import { PlatformDashboard } from "@/components/dashboards/PlatformDashboard";
import { SchoolDashboard } from "@/components/dashboards/SchoolDashboard";
import { FinanceDashboard } from "@/components/dashboards/FinanceDashboard";
import { TeacherDashboard } from "@/components/dashboards/TeacherDashboard";
import { StudentDashboard } from "@/components/dashboards/StudentDashboard";
import { ParentDashboard } from "@/components/dashboards/ParentDashboard";

export const metadata: Metadata = { title: "لوحة التحكم" };

export default async function DashboardPage() {
  const user = await requireSession();

  switch (user.role) {
    case "PLATFORM_ADMIN":
      return <PlatformDashboard user={user} />;
    case "SCHOOL_ADMIN":
      return <SchoolDashboard user={user} />;
    case "ACCOUNTANT":
      return <FinanceDashboard user={user} />;
    case "TEACHER":
      return <TeacherDashboard user={user} />;
    case "STUDENT":
      return <StudentDashboard user={user} />;
    case "PARENT":
      return <ParentDashboard user={user} />;
    default:
      return (
        <div className="card card-pad">
          <p className="text-sm font-semibold text-slate-600">لم يتم التعرف على دور المستخدم.</p>
        </div>
      );
  }
}
