"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireSchoolRole } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { toUTCDate, formatDate } from "@/lib/utils";

const VALID = ["PRESENT", "ABSENT", "LATE", "EXCUSED"];

export async function saveAttendanceAction(formData: FormData) {
  const user = await requireSchoolRole("SCHOOL_ADMIN", "TEACHER");
  const schoolId = user.schoolId!;

  const classRoomId = String(formData.get("classRoomId") ?? "");
  const dateStr = String(formData.get("date") ?? "");
  if (!classRoomId || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    redirect("/attendance?error=invalid");
  }

  const cls = await prisma.classRoom.findFirst({
    where: { id: classRoomId, schoolId },
    select: { name: true, gradeLevel: { select: { name: true } } },
  });
  if (!cls) redirect("/attendance?error=invalid");

  const date = toUTCDate(dateStr);
  const [students, existing] = await Promise.all([
    prisma.student.findMany({
      where: { schoolId, classRoomId, status: "ACTIVE" },
      select: { id: true, name: true, parent: { select: { userId: true } } },
    }),
    prisma.attendance.findMany({
      where: { schoolId, date, student: { classRoomId, status: "ACTIVE" } },
      select: { studentId: true, status: true },
    }),
  ]);
  const existingMap = new Map(existing.map((a) => [a.studentId, a.status]));

  let absentCount = 0;
  let presentCount = 0;
  const newlyAbsent: typeof students = [];
  const writes: Prisma.PrismaPromise<unknown>[] = [];

  for (const student of students) {
    const raw = String(formData.get(`status_${student.id}`) ?? "PRESENT");
    const status = VALID.includes(raw) ? raw : "PRESENT";
    const note = String(formData.get(`note_${student.id}`) ?? "").trim().slice(0, 300) || null;

    writes.push(
      prisma.attendance.upsert({
        where: { studentId_date: { studentId: student.id, date } },
        create: {
          schoolId,
          studentId: student.id,
          date,
          status,
          note,
          recordedById: user.id,
          recordedByName: user.name,
        },
        update: { status, note, recordedById: user.id, recordedByName: user.name },
      })
    );

    if (status === "ABSENT") {
      absentCount++;
      if (existingMap.get(student.id) !== "ABSENT") newlyAbsent.push(student);
    }
    if (status === "PRESENT" || status === "LATE") presentCount++;
  }

  const notifications = newlyAbsent.flatMap((student) =>
    student.parent?.userId
      ? [
          {
            userId: student.parent.userId,
            schoolId,
            title: "تم تسجيل غياب الطالب",
            body: `تم تسجيل غياب ${student.name} في ${cls.gradeLevel.name} - ${cls.name} بتاريخ ${formatDate(date)}. يرجى المتابعة مع المدرسة.`,
            type: "ABSENCE",
            link: "/notifications",
          },
        ]
      : []
  );
  if (notifications.length > 0) {
    writes.push(prisma.notification.createMany({ data: notifications }));
  }

  if (writes.length > 0) {
    // تنفيذ كل عمليات الحفظ والإشعارات في معاملة واحدة (أسرع وأكثر أماناً من حلقة انتظار متسلسلة)
    await prisma.$transaction(writes);
  }

  await logAudit({
    user,
    action: "تسجيل حضور",
    entity: "الحضور والغياب",
    meta: `${cls.gradeLevel.name} - ${cls.name} / ${dateStr} — حاضر ${presentCount}، غائب ${absentCount}`,
  });

  revalidatePath("/attendance");
  revalidatePath("/dashboard");
  revalidatePath("/notifications");
  redirect(`/attendance?classId=${classRoomId}&date=${dateStr}&saved=1`);
}
