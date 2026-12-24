"use client";

import { useRef } from "react";
import { CheckCircle2, Save, XCircle } from "lucide-react";
import { saveAttendanceAction } from "@/app/actions/attendance";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { Avatar } from "@/components/ui/Avatar";
import { ATTENDANCE_STATUS } from "@/lib/constants";

export type AttendanceRow = {
  id: string;
  name: string;
  studentNo: string;
  status: string;
  note: string;
};

const STATUS_ORDER = ["PRESENT", "LATE", "EXCUSED", "ABSENT"];

const activeClasses: Record<string, string> = {
  PRESENT: "peer-checked:border-emerald-500 peer-checked:bg-emerald-50 peer-checked:text-emerald-700",
  LATE: "peer-checked:border-amber-500 peer-checked:bg-amber-50 peer-checked:text-amber-700",
  EXCUSED: "peer-checked:border-sky-500 peer-checked:bg-sky-50 peer-checked:text-sky-700",
  ABSENT: "peer-checked:border-rose-500 peer-checked:bg-rose-50 peer-checked:text-rose-700",
};

export function AttendanceForm({
  classRoomId,
  dateISO,
  dateLabel,
  rows,
}: {
  classRoomId: string;
  dateISO: string;
  dateLabel: string;
  rows: AttendanceRow[];
}) {
  const formRef = useRef<HTMLFormElement>(null);

  function setAll(status: string) {
    const form = formRef.current;
    if (!form) return;
    for (const row of rows) {
      const el = form.querySelector<HTMLInputElement>(
        `input[name="status_${row.id}"][value="${status}"]`
      );
      if (el) el.checked = true;
    }
  }

  return (
    <form ref={formRef} action={saveAttendanceAction}>
      <input type="hidden" name="classRoomId" value={classRoomId} />
      <input type="hidden" name="date" value={dateISO} />

      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/60 px-4 py-3.5 sm:px-5">
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => setAll("PRESENT")} className="btn-secondary btn-sm !border-emerald-200 !text-emerald-700 hover:!bg-emerald-50">
            <CheckCircle2 className="h-3.5 w-3.5" />
            الجميع حاضر
          </button>
          <button type="button" onClick={() => setAll("ABSENT")} className="btn-secondary btn-sm !border-rose-200 !text-rose-700 hover:!bg-rose-50">
            <XCircle className="h-3.5 w-3.5" />
            الجميع غائب
          </button>
          <span className="hidden text-[11px] font-semibold text-slate-400 sm:inline">
            ثم عدّل الحالات الفردية قبل الحفظ
          </span>
        </div>
        <SubmitButton className="btn-primary btn-sm" pendingText="جارٍ حفظ الحضور...">
          <Save className="h-3.5 w-3.5" />
          حفظ حضور {dateLabel}
        </SubmitButton>
      </div>

      <div className="divide-y divide-slate-100">
        {rows.map((row, idx) => (
          <div key={row.id} className="grid gap-3 px-4 py-3.5 sm:px-5 lg:grid-cols-12 lg:items-center">
            <div className="flex items-center gap-3 lg:col-span-4">
              <span className="w-5 shrink-0 text-center text-[11px] font-bold text-slate-300">{idx + 1}</span>
              <Avatar name={row.name} size="sm" />
              <div className="min-w-0">
                <p className="truncate text-xs font-extrabold text-slate-800">{row.name}</p>
                <p className="text-[10px] text-slate-400" dir="ltr">{row.studentNo}</p>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5 lg:col-span-5">
              {STATUS_ORDER.map((status) => {
                const meta = ATTENDANCE_STATUS[status];
                return (
                  <label key={status} className="cursor-pointer">
                    <input
                      type="radio"
                      name={`status_${row.id}`}
                      value={status}
                      defaultChecked={row.status === status}
                      className="peer sr-only"
                    />
                    <span
                      className={`inline-flex items-center rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-500 transition hover:bg-slate-50 ${activeClasses[status]}`}
                    >
                      {meta.label}
                    </span>
                  </label>
                );
              })}
            </div>

            <div className="lg:col-span-3">
              <input
                type="text"
                name={`note_${row.id}`}
                defaultValue={row.note}
                placeholder="ملاحظة (اختياري)"
                className="input !py-1.5 !text-xs"
              />
            </div>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/60 px-4 py-3.5 sm:px-5">
        <p className="text-[11px] font-semibold text-slate-400">
          عند حفظ غياب طالب جديد يُرسل إشعار تلقائي لولي أمره عبر مركز الإشعارات.
        </p>
        <SubmitButton className="btn-primary btn-sm" pendingText="جارٍ حفظ الحضور...">
          <Save className="h-3.5 w-3.5" />
          حفظ الحضور
        </SubmitButton>
      </div>
    </form>
  );
}
