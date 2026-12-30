/**
 * Full Excel export of every violation record (ignores dashboard filters).
 */

import { supabase } from "@/integrations/supabase/client";
import { violationsService } from "@/services/api/violations-service";
import { classifyViolation } from "@/lib/violation-classification";

const LINK_LIFETIME_SECONDS = 60 * 60 * 24 * 7;

async function signImagePaths(paths: string[]): Promise<Map<string, string>> {
  const links = new Map<string, string>();
  for (let i = 0; i < paths.length; i += 100) {
    const { data, error } = await supabase.storage
      .from("violation-images")
      .createSignedUrls(paths.slice(i, i + 100), LINK_LIFETIME_SECONDS);
    if (error) throw error;
    data?.forEach((d) => {
      if (d.path && d.signedUrl) links.set(d.path, d.signedUrl);
    });
  }
  return links;
}

const formatDateTime = (value?: string | null) =>
  value ? new Date(value).toLocaleString("ar-EG") : "";

/** Downloads all violations and returns how many rows were written. */
export async function exportAllViolations(): Promise<number> {
  const rows: any[] = await violationsService.getViolations();
  if (!rows.length) return 0;

  const isUrl = (p: string) => /^https?:\/\//i.test(p);
  const links = await signImagePaths(
    rows.map((v) => v.image_url).filter((p): p is string => !!p && !isUrl(p)),
  );
  const imageLink = (p?: string | null) => (!p ? "" : isUrl(p) ? p : (links.get(p) ?? ""));

  const records = rows.map((v, i) => {
    const e = v.employees || {};
    return {
      "م": i + 1,
      "تاريخ المخالفة": v.violation_date || "",
      "كود العامل": e.code || v.employee_code || "",
      "اسم العامل": e.name || v.employee_name || "",
      "الوظيفة": e.job_title || v.employee_job_title || "",
      "القسم": e.department || v.employee_department || "",
      "القطاع": e.section || "",
      "القسم الفرعي": e.sub_section || "",
      "الفئة": e.category || "",
      "نوع العمالة": e.employee_type || "",
      "القسم الإنتاجي": v.production_section || "",
      "نوع المخالفة": v.violation_types?.name || "",
      "الخطورة": v.severity || "",
      "التصنيف": classifyViolation(v),
      "الحالة": v.status || "",
      "مهندس الجودة": v.inspector_name || "",
      "الملاحظات": v.notes || "",
      "رابط الصورة": imageLink(v.image_url),
      "تاريخ التسجيل": formatDateTime(v.created_at),
      "آخر تعديل": formatDateTime(v.updated_at),
      "رقم السجل": v.id,
    };
  });

  const XLSX = await import("xlsx");
  const sheet = XLSX.utils.json_to_sheet(records);
  const headers = Object.keys(records[0]);
  sheet["!cols"] = headers.map((h) => ({ wch: h === "الملاحظات" ? 50 : h === "رابط الصورة" ? 40 : 18 }));
  sheet["!autofilter"] = { ref: sheet["!ref"]! };

  // Make image links clickable.
  const col = headers.indexOf("رابط الصورة");
  records.forEach((r, i) => {
    const url = r["رابط الصورة"];
    const cell = sheet[XLSX.utils.encode_cell({ r: i + 1, c: col })];
    if (url && cell) cell.l = { Target: url };
  });

  const book = XLSX.utils.book_new();
  book.Workbook = { Views: [{ RTL: true }] };
  XLSX.utils.book_append_sheet(book, sheet, "المخالفات");
  XLSX.writeFile(book, `all-violations-${new Date().toISOString().slice(0, 10)}.xlsx`);
  return records.length;
}
