import { prisma } from "@/lib/prisma";

type NotificationInput = {
  title: string;
  body: string;
  type?: string;
  link?: string | null;
};

export async function notifyUser(userId: string, schoolId: string | null, data: NotificationInput) {
  await prisma.notification.create({
    data: {
      userId,
      schoolId,
      title: data.title,
      body: data.body,
      type: data.type ?? "INFO",
      link: data.link ?? null,
    },
  });
}

export async function notifyUsers(userIds: string[], schoolId: string | null, data: NotificationInput) {
  if (!userIds.length) return;
  await prisma.notification.createMany({
    data: userIds.map((userId) => ({
      userId,
      schoolId,
      title: data.title,
      body: data.body,
      type: data.type ?? "INFO",
      link: data.link ?? null,
    })),
  });
}

export async function notifyAudience(
  schoolId: string,
  audience: string,
  data: NotificationInput
) {
  const roles =
    audience === "TEACHERS"
      ? ["TEACHER"]
      : audience === "STUDENTS"
        ? ["STUDENT"]
        : audience === "PARENTS"
          ? ["PARENT"]
          : ["TEACHER", "STUDENT", "PARENT", "SCHOOL_ADMIN", "ACCOUNTANT"];

  const users = await prisma.user.findMany({
    where: { schoolId, role: { in: roles }, active: true },
    select: { id: true },
  });
  await notifyUsers(users.map((u) => u.id), schoolId, data);
}

export async function notifyClassParents(
  schoolId: string,
  classRoomId: string,
  data: NotificationInput,
  onlyStudentIds?: string[]
) {
  const students = await prisma.student.findMany({
    where: {
      schoolId,
      classRoomId,
      ...(onlyStudentIds ? { id: { in: onlyStudentIds } } : {}),
      parent: { isNot: null },
    },
    select: { parent: { select: { userId: true } } },
  });
  const userIds = students
    .map((s) => s.parent?.userId)
    .filter((id): id is string => Boolean(id));
  await notifyUsers(userIds, schoolId, data);
}

export async function notifyClassStudents(
  schoolId: string,
  classRoomId: string,
  data: NotificationInput
) {
  const students = await prisma.student.findMany({
    where: { schoolId, classRoomId, userId: { not: null } },
    select: { userId: true },
  });
  await notifyUsers(
    students.map((s) => s.userId).filter((id): id is string => Boolean(id)),
    schoolId,
    data
  );
}

export async function unreadCount(userId: string) {
  return prisma.notification.count({ where: { userId, read: false } });
}
