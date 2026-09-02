import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { notAuthenticated, supabaseForUser } from "../supabase";

export default defineTool({
  name: "create_violation",
  title: "Record a violation",
  description:
    "Record a new food-safety violation. Provide an employee code to link an existing employee, or the manual employee fields when the worker is not in the database.",
  inputSchema: {
    employee_code: z.string().trim().optional().describe("Employee code; links the existing employee when found."),
    employee_name: z.string().trim().optional().describe("Employee name (required when no code matches)."),
    employee_department: z.string().trim().optional(),
    employee_job_title: z.string().trim().optional(),
    violation_type: z.string().trim().optional().describe("Existing violation type name."),
    production_section: z.string().trim().optional(),
    severity: z.enum(["منخفض", "متوسط", "عالي", "حرج"]).optional(),
    status: z.enum(["مفتوحة", "مغلقة", "قيد المراجعة"]).optional(),
    inspector_name: z.string().trim().optional().describe("Quality engineer name."),
    notes: z.string().trim().optional(),
    violation_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().describe("Date (YYYY-MM-DD), defaults to today."),
  },
  annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
  handler: async (input, ctx) => {
    if (!ctx.isAuthenticated()) return notAuthenticated();
    const supabase = supabaseForUser(ctx);

    let employee: { id: string; name: string; code: string; department: string | null; job_title: string | null } | null =
      null;
    if (input.employee_code) {
      const { data } = await supabase
        .from("employees")
        .select("id, name, code, department, job_title")
        .eq("code", input.employee_code)
        .maybeSingle();
      employee = data ?? null;
    }

    if (!employee && !input.employee_name) {
      return {
        content: [{ type: "text", text: "لم يتم العثور على الموظف: أدخل employee_name يدويًا أو كودًا صحيحًا." }],
        isError: true,
      };
    }

    let violationTypeId: string | null = null;
    if (input.violation_type) {
      const { data } = await supabase
        .from("violation_types")
        .select("id")
        .ilike("name", input.violation_type)
        .maybeSingle();
      if (!data) {
        return {
          content: [{ type: "text", text: `نوع المخالفة غير موجود: ${input.violation_type}` }],
          isError: true,
        };
      }
      violationTypeId = data.id;
    }

    const payload = {
      employee_id: employee?.id ?? null,
      employee_name: employee?.name ?? input.employee_name ?? null,
      employee_code: employee?.code ?? input.employee_code ?? null,
      employee_department: employee?.department ?? input.employee_department ?? null,
      employee_job_title: employee?.job_title ?? input.employee_job_title ?? null,
      violation_type_id: violationTypeId,
      production_section: input.production_section ?? null,
      severity: input.severity ?? "متوسط",
      status: input.status ?? "مفتوحة",
      inspector_name: input.inspector_name ?? null,
      notes: input.notes ?? null,
      ...(input.violation_date ? { violation_date: input.violation_date } : {}),
    };

    const { data, error } = await supabase.from("violations").insert(payload).select().single();
    if (error) return { content: [{ type: "text", text: error.message }], isError: true };
    return {
      content: [{ type: "text", text: `تم تسجيل المخالفة (${data.id}).` }],
      structuredContent: { violation: data },
    };
  },
});
