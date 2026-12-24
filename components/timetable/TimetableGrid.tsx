import Link from "next/link";
import { Clock, Pencil, Trash2, UserRound } from "lucide-react";
import { DAYS } from "@/lib/constants";
import { ConfirmSubmit } from "@/components/ui/ConfirmSubmit";
import { deleteTimetableSlotAction } from "@/app/actions/timetable";

export type TimetableSlotView = {
  id: string;
  dayOfWeek: number;
  period: number;
  startTime: string;
  endTime: string;
  subject: { name: string };
  teacher: { user: { name: string } } | null;
};

const SCHOOL_DAYS = [0, 1, 2, 3, 4];

export function TimetableGrid({
  slots,
  editable = false,
  classId,
  editingSlotId,
}: {
  slots: TimetableSlotView[];
  editable?: boolean;
  classId?: string;
  editingSlotId?: string;
}) {
  if (slots.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-5 py-10 text-center">
        <Clock className="mx-auto h-8 w-8 text-slate-300" />
        <p className="mt-3 text-sm font-bold text-slate-600">لا توجد حصص في الجدول بعد</p>
        <p className="mt-1 text-xs text-slate-400">
          {editable ? "أضف الحصص من نموذج «إضافة حصة» المجاور لبناء الجدول الأسبوعي." : "سيظهر الجدول هنا بمجرد اعتماده من إدارة المدرسة."}
        </p>
      </div>
    );
  }

  const maxPeriod = Math.min(Math.max(5, ...slots.map((s) => s.period)), 8);
  const periods = Array.from({ length: maxPeriod }, (_, i) => i + 1);
  const morning = slots.reduce((min, s) => (s.startTime < min ? s.startTime : min), "23:59");
  const last = slots.reduce((max, s) => (s.endTime > max ? s.endTime : max), "00:00");

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-[11px] font-semibold text-slate-500">
        <span className="inline-flex items-center gap-1.5">
          <Clock className="h-3.5 w-3.5 text-brand-600" />
          بداية اليوم: <span dir="ltr" className="font-extrabold text-slate-700">{morning}</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          نهاية اليوم: <span dir="ltr" className="font-extrabold text-slate-700">{last}</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          عدد الحصص الأسبوعية: <span className="font-extrabold text-slate-700">{slots.length}</span>
        </span>
      </div>

      <div className="table-scroll rounded-xl border border-slate-100">
        <table className="w-full min-w-[760px] border-collapse text-xs">
          <thead>
            <tr>
              <th className="w-20 border-b border-l border-slate-100 bg-slate-50/80 px-2 py-3 text-center text-[11px] font-bold text-slate-500">
                الحصة
              </th>
              {SCHOOL_DAYS.map((d) => (
                <th key={d} className="border-b border-l border-slate-100 bg-slate-50/80 px-2 py-3 text-center text-[11px] font-extrabold text-slate-600 last:border-l-0">
                  {DAYS[d]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {periods.map((period) => (
              <tr key={period}>
                <td className="border-b border-l border-slate-100 bg-slate-50/50 px-2 py-3 text-center align-top last:border-b-0">
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-white text-xs font-black text-brand-700 shadow-sm ring-1 ring-slate-100">
                    {period}
                  </span>
                </td>
                {SCHOOL_DAYS.map((day) => {
                  const cellSlots = slots.filter((s) => s.dayOfWeek === day && s.period === period);
                  return (
                    <td
                      key={day}
                      className={`border-b border-l border-slate-100 p-1.5 align-top last:border-l-0 ${cellSlots.length === 0 ? "bg-slate-50/30" : ""}`}
                    >
                      {cellSlots.length === 0 ? (
                        <span className="block py-3 text-center text-[10px] text-slate-300">—</span>
                      ) : (
                        <div className="space-y-1.5">
                          {cellSlots.map((s) => {
                            const isEditing = editingSlotId === s.id;
                            return (
                              <div
                                key={s.id}
                                className={`rounded-lg border p-2 ${
                                  isEditing ? "border-brand-300 bg-brand-50/70 ring-2 ring-brand-100" : "border-slate-100 bg-brand-50/40"
                                }`}
                              >
                                <p className="text-[11px] font-extrabold leading-snug text-slate-800">{s.subject.name}</p>
                                <p className="mt-1 flex items-center gap-1 text-[10px] font-semibold text-slate-500">
                                  <UserRound className="h-3 w-3 shrink-0 text-slate-400" />
                                  <span className="truncate">{s.teacher?.user.name ?? "بدون معلم"}</span>
                                </p>
                                <p className="mt-1 text-[10px] font-bold text-brand-700" dir="ltr">
                                  {s.startTime} – {s.endTime}
                                </p>
                                {editable && classId && (
                                  <div className="mt-1.5 flex items-center gap-1 border-t border-brand-100/80 pt-1.5">
                                    <Link
                                      href={`/timetable?classId=${classId}&slotId=${s.id}#slot-form`}
                                      className="inline-flex items-center gap-0.5 rounded px-1 py-0.5 text-[10px] font-bold text-brand-700 hover:bg-white"
                                      title="تعديل الحصة"
                                    >
                                      <Pencil className="h-3 w-3" />
                                      تعديل
                                    </Link>
                                    <form action={deleteTimetableSlotAction} className="inline-flex">
                                      <input type="hidden" name="slotId" value={s.id} />
                                      <input type="hidden" name="classId" value={classId} />
                                      <ConfirmSubmit
                                        message={`سيتم حذف حصة ${s.subject.name} يوم ${DAYS[day]} الحصة ${s.period}. هل أنت متأكد؟`}
                                        className="!px-1 !py-0.5 text-[10px] text-rose-500 hover:bg-rose-50"
                                        title="حذف الحصة"
                                      >
                                        <Trash2 className="h-3 w-3" />
                                      </ConfirmSubmit>
                                    </form>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
