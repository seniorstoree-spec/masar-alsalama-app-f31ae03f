import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { notAuthenticated, supabaseForUser } from "../supabase";

export default defineTool({
  name: "list_violations",
  title: "List violations",
  description:
    "List recorded food-safety violations, optionally filtered by employee code, production section, severity, status or date range.",
  inputSchema: {
    employee_code: z.string().trim().optional().describe("Filter by employee code."),
    production_section: z.string().trim().optional().describe("Filter by production section name."),
    severity: z.enum(["منخفض", "متوسط", "عالي", "حرج"]).optional(),
    status: z.enum(["مفتوحة", "مغلقة", "قيد المراجعة"]).optional(),
    from_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().describe("Start date (YYYY-MM-DD)."),
    to_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().describe("End date (YYYY-MM-DD)."),
    limit: z.number().int().min(1).max(100).optional().describe("Max rows (default 25)."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async (input, ctx) => {
    if (!ctx.isAuthenticated()) return notAuthenticated();
    const supabase = supabaseForUser(ctx);
    let query = supabase
      .from("violations")
      .select(
        "id, violation_date, severity, status, notes, inspector_name, production_section, employee_name, employee_code, employee_department, employee_job_title, employees(name, code, department, job_title), violation_types(name)",
      )
      .order("violation_date", { ascending: false })
      .limit(input.limit ?? 25);

    if (input.employee_code) query = query.eq("employee_code", input.employee_code);
    if (input.production_section) query = query.eq("production_section", input.production_section);
    if (input.severity) query = query.eq("severity", input.severity);
    if (input.status) query = query.eq("status", input.status);
    if (input.from_date) query = query.gte("violation_date", input.from_date);
    if (input.to_date) query = query.lte("violation_date", input.to_date);

    const { data, error } = await query;
    if (error) return { content: [{ type: "text", text: error.message }], isError: true };
    return {
      content: [{ type: "text", text: JSON.stringify(data ?? []) }],
      structuredContent: { violations: data ?? [] },
    };
  },
});
