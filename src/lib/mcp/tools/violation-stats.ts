import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { notAuthenticated, supabaseForUser } from "../supabase";

type Row = {
  violation_date: string;
  severity: string | null;
  production_section: string | null;
  employee_name: string | null;
  employee_code: string | null;
  employee_department: string | null;
  employees: { name: string | null; code: string | null; department: string | null } | null;
  violation_types: { name: string | null } | null;
};

function topOf(counts: Map<string, number>, take = 5) {
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, take)
    .map(([key, count]) => ({ key, count }));
}

export default defineTool({
  name: "violation_stats",
  title: "Violation statistics",
  description:
    "Summarize violations over a date range: total count, top violators, top departments/sections, and most frequent violation types.",
  inputSchema: {
    from_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().describe("Start date (YYYY-MM-DD)."),
    to_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().describe("End date (YYYY-MM-DD)."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ from_date, to_date }, ctx) => {
    if (!ctx.isAuthenticated()) return notAuthenticated();
    const supabase = supabaseForUser(ctx);
    let query = supabase
      .from("violations")
      .select(
        "violation_date, severity, production_section, employee_name, employee_code, employee_department, employees(name, code, department), violation_types(name)",
      )
      .limit(5000);
    if (from_date) query = query.gte("violation_date", from_date);
    if (to_date) query = query.lte("violation_date", to_date);

    const { data, error } = await query;
    if (error) return { content: [{ type: "text", text: error.message }], isError: true };

    const rows = (data ?? []) as unknown as Row[];
    const byEmployee = new Map<string, number>();
    const byDepartment = new Map<string, number>();
    const bySection = new Map<string, number>();
    const byType = new Map<string, number>();
    const bySeverity = new Map<string, number>();

    const bump = (map: Map<string, number>, key: string | null | undefined) => {
      const k = (key ?? "").trim();
      if (!k) return;
      map.set(k, (map.get(k) ?? 0) + 1);
    };

    for (const row of rows) {
      bump(byEmployee, row.employees?.name ?? row.employee_name);
      bump(byDepartment, row.employees?.department ?? row.employee_department);
      bump(bySection, row.production_section);
      bump(byType, row.violation_types?.name);
      bump(bySeverity, row.severity);
    }

    const summary = {
      total: rows.length,
      range: { from: from_date ?? null, to: to_date ?? null },
      top_employees: topOf(byEmployee),
      top_departments: topOf(byDepartment),
      top_sections: topOf(bySection),
      top_types: topOf(byType),
      by_severity: topOf(bySeverity, 10),
    };

    return {
      content: [{ type: "text", text: JSON.stringify(summary) }],
      structuredContent: summary,
    };
  },
});
