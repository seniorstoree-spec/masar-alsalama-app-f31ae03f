import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { notAuthenticated, supabaseForUser } from "../supabase";

export default defineTool({
  name: "search_employees",
  title: "Search employees",
  description:
    "Search employees by name, code, department or job title (Arabic data). Returns matching employee records.",
  inputSchema: {
    query: z.string().trim().min(1).describe("Name, code, department or job title to search for."),
    limit: z.number().int().min(1).max(50).optional().describe("Max rows to return (default 20)."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ query, limit }, ctx) => {
    if (!ctx.isAuthenticated()) return notAuthenticated();
    const supabase = supabaseForUser(ctx);
    const q = query.replace(/[%,()]/g, " ").trim();
    const { data, error } = await supabase
      .from("employees")
      .select("id, name, code, department, job_title, employee_type")
      .or(
        [`name.ilike.%${q}%`, `code.ilike.%${q}%`, `department.ilike.%${q}%`, `job_title.ilike.%${q}%`].join(","),
      )
      .order("name")
      .limit(limit ?? 20);

    if (error) return { content: [{ type: "text", text: error.message }], isError: true };
    return {
      content: [{ type: "text", text: JSON.stringify(data ?? []) }],
      structuredContent: { employees: data ?? [] },
    };
  },
});
