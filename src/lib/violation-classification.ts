/**
 * Violation classification by severity.
 * حرج / عالي  => سلامة الغذاء (Food Safety)
 * متوسط / منخفض => الجودة (Quality)
 */

export type ViolationClass = "سلامة الغذاء" | "الجودة";

export const CLASS_LABELS: Record<ViolationClass, string> = {
  "سلامة الغذاء": "سلامة الغذاء (Food Safety)",
  "الجودة": "الجودة (Quality)",
};

export const CLASS_COLORS: Record<ViolationClass, string> = {
  "سلامة الغذاء": "bg-red-100 text-red-700",
  "الجودة": "bg-sky-100 text-sky-700",
};

export function classifyBySeverity(severity?: string | null): ViolationClass {
  const s = String(severity || "").trim();
  return s === "حرج" || s === "عالي" ? "سلامة الغذاء" : "الجودة";
}

export function classifyViolation(v: any): ViolationClass {
  return classifyBySeverity(v?.severity);
}
