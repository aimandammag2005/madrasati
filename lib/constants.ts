export const ROLE_LABELS: Record<string, string> = {
  PLATFORM_ADMIN: "مدير المنصة",
  SCHOOL_ADMIN: "مدير المدرسة",
  TEACHER: "معلم",
  STUDENT: "طالب",
  PARENT: "ولي أمر",
  ACCOUNTANT: "محاسب",
};

export const ROLES = {
  PLATFORM_ADMIN: "PLATFORM_ADMIN",
  SCHOOL_ADMIN: "SCHOOL_ADMIN",
  TEACHER: "TEACHER",
  STUDENT: "STUDENT",
  PARENT: "PARENT",
  ACCOUNTANT: "ACCOUNTANT",
} as const;

export const SCHOOL_STATUS: Record<string, { label: string; classes: string; dot: string }> = {
  PENDING: {
    label: "بانتظار الموافقة",
    classes: "bg-amber-50 text-amber-700 ring-1 ring-amber-200",
    dot: "bg-amber-500",
  },
  ACTIVE: {
    label: "نشطة",
    classes: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200",
    dot: "bg-emerald-500",
  },
  SUSPENDED: {
    label: "موقوفة",
    classes: "bg-rose-50 text-rose-700 ring-1 ring-rose-200",
    dot: "bg-rose-500",
  },
};

export const PLANS = [
  {
    code: "BASIC",
    name: "الباقة الأساسية",
    price: 700,
    period: "سنوياً",
    tagline: "بداية منظمة لإدارة مدرستك",
    color: "sky",
    features: [
      "إدارة الطلاب والمعلمين",
      "الحضور والغياب",
      "الاختبارات والدرجات",
      "بوابة ولي أمر محدودة",
      "تقارير أساسية",
    ],
  },
  {
    code: "PRO",
    name: "الباقة الاحترافية",
    price: 1200,
    period: "سنوياً",
    tagline: "الأكثر اختياراً للمدارس",
    color: "brand",
    popular: true,
    features: [
      "كل مزايا الأساسية",
      "الحسابات والرسوم والفواتير",
      "بوابة كاملة لولي الأمر",
      "تطبيق الهاتف",
      "التقارير المتقدمة والتصدير",
    ],
  },
  {
    code: "ENTERPRISE",
    name: "الباقة المتقدمة",
    price: 2000,
    period: "سنوياً",
    tagline: "للمدارس والمجمعات الكبيرة",
    color: "violet",
    features: [
      "كل مزايا الاحترافية",
      "فروع ومدارس متعددة",
      "الدعم المميز وأولوية الاستجابة",
      "تخصيص الهوية والتقارير",
      "تدريب وتأهيل الفريق",
    ],
  },
] as const;

export const PLAN_MAP = Object.fromEntries(PLANS.map((p) => [p.code, p])) as Record<
  string,
  (typeof PLANS)[number]
>;

export const PLAN_FEATURE_MATRIX = [
  { feature: "إدارة الطلاب", BASIC: true, PRO: true, ENTERPRISE: true },
  { feature: "إدارة المعلمين", BASIC: true, PRO: true, ENTERPRISE: true },
  { feature: "الحضور والغياب", BASIC: true, PRO: true, ENTERPRISE: true },
  { feature: "الاختبارات والدرجات", BASIC: true, PRO: true, ENTERPRISE: true },
  { feature: "الحسابات والرسوم", BASIC: false, PRO: true, ENTERPRISE: true },
  { feature: "بوابة ولي الأمر", BASIC: "محدودة", PRO: true, ENTERPRISE: true },
  { feature: "تطبيق الهاتف", BASIC: false, PRO: true, ENTERPRISE: true },
  { feature: "التقارير المتقدمة", BASIC: false, PRO: true, ENTERPRISE: true },
  { feature: "الدعم المميز", BASIC: false, PRO: false, ENTERPRISE: true },
];

export const ATTENDANCE_STATUS: Record<
  string,
  { label: string; classes: string; bg: string; text: string }
> = {
  PRESENT: {
    label: "حاضر",
    classes: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200",
    bg: "bg-emerald-500",
    text: "text-emerald-600",
  },
  ABSENT: {
    label: "غائب",
    classes: "bg-rose-50 text-rose-700 ring-1 ring-rose-200",
    bg: "bg-rose-500",
    text: "text-rose-600",
  },
  LATE: {
    label: "متأخر",
    classes: "bg-amber-50 text-amber-700 ring-1 ring-amber-200",
    bg: "bg-amber-500",
    text: "text-amber-600",
  },
  EXCUSED: {
    label: "بعذر",
    classes: "bg-sky-50 text-sky-700 ring-1 ring-sky-200",
    bg: "bg-sky-500",
    text: "text-sky-600",
  },
};

export const INVOICE_STATUS: Record<string, { label: string; classes: string }> = {
  PAID: { label: "مدفوعة", classes: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200" },
  PARTIAL: { label: "مدفوعة جزئياً", classes: "bg-amber-50 text-amber-700 ring-1 ring-amber-200" },
  UNPAID: { label: "غير مدفوعة", classes: "bg-rose-50 text-rose-700 ring-1 ring-rose-200" },
};

export const EXAM_TYPES: Record<string, string> = {
  QUIZ: "اختبار قصير",
  MIDTERM: "منتصف الفصل",
  FINAL: "اختبار نهائي",
};

export const PAYMENT_METHODS: Record<string, string> = {
  CASH: "نقداً",
  BANK_TRANSFER: "تحويل بنكي",
  CARD: "شبكة / بطاقة",
  STC_PAY: "STC Pay",
};

export const AUDIENCES: Record<string, string> = {
  ALL: "الجميع",
  TEACHERS: "المعلمون",
  STUDENTS: "الطلاب",
  PARENTS: "أولياء الأمور",
};

export const NOTIFICATION_TYPES: Record<string, { label: string; color: string }> = {
  INFO: { label: "معلومة", color: "bg-sky-50 text-sky-600" },
  ABSENCE: { label: "غياب", color: "bg-rose-50 text-rose-600" },
  EXAM: { label: "اختبار", color: "bg-violet-50 text-violet-600" },
  HOMEWORK: { label: "واجب", color: "bg-amber-50 text-amber-600" },
  ANNOUNCEMENT: { label: "إعلان", color: "bg-emerald-50 text-emerald-600" },
  FEE: { label: "رسوم", color: "bg-orange-50 text-orange-600" },
  MESSAGE: { label: "رسالة", color: "bg-brand-50 text-brand-600" },
  SYSTEM: { label: "النظام", color: "bg-slate-100 text-slate-600" },
};

export const DAYS = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];

export const REPORT_TYPES = [
  { code: "students", title: "تقرير الطلاب", roles: ["SCHOOL_ADMIN", "ACCOUNTANT"] },
  { code: "teachers", title: "تقرير المعلمين", roles: ["SCHOOL_ADMIN"] },
  { code: "attendance", title: "تقرير الحضور", roles: ["SCHOOL_ADMIN", "TEACHER"] },
  { code: "absences", title: "تقرير الغياب", roles: ["SCHOOL_ADMIN", "TEACHER", "PARENT"] },
  { code: "grades", title: "تقرير الدرجات", roles: ["SCHOOL_ADMIN", "TEACHER"] },
  { code: "performance", title: "تقرير الأداء الدراسي", roles: ["SCHOOL_ADMIN"] },
  { code: "fees", title: "تقرير الرسوم والفواتير", roles: ["SCHOOL_ADMIN", "ACCOUNTANT"] },
  { code: "expenses", title: "تقرير المصروفات", roles: ["SCHOOL_ADMIN", "ACCOUNTANT"] },
  { code: "certificates", title: "شهادات الطلاب", roles: ["SCHOOL_ADMIN"] },
] as const;

export const AUDIT_ACTIONS = ["إنشاء", "تعديل", "حذف", "تسجيل دفعة", "نشر", "تفعيل", "إيقاف", "تسجيل دخول"];

export const EXPENSE_CATEGORIES = ["رواتب", "صيانة", "مستلزمات", "خدمات", "أنشطة", "نقل", "أخرى"] as const;

export const STUDENT_STATUS: Record<string, { label: string; classes: string }> = {
  ACTIVE: { label: "نشط", classes: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200" },
  INACTIVE: { label: "غير نشط", classes: "bg-slate-100 text-slate-600 ring-1 ring-slate-200" },
  GRADUATED: { label: "متخرج", classes: "bg-sky-50 text-sky-700 ring-1 ring-sky-200" },
};
