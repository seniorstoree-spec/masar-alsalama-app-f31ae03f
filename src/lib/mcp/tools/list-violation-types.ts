import { defineTool } from "@lovable.dev/mcp-js";
import { notAuthenticated, supabaseForUser } from "../supabase";

export default defineTool({
  name: "list_violation_types",
  title: "List violation types and sections",
  description:
    "List the configured violation types and production sections, useful before creating a violation.",
  inputSchema: {},
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async (_input, ctx) => {
    if (!ctx.isAuthenticated()) return notAuthenticated();
    const supabase = supabaseForUser(ctx);
    const [types, sections] = await Promise.all([
      supabase.from("violation_types").select("id, name, description").order("name"),
      supabase.from("production_sections").select("id, name").order("name"),
    ]);
    const error = types.error ?? sections.error;
    if (error) return { content: [{ type: "text", text: error.message }], isError: true };
    const payload = { violation_types: types.data ?? [], production_sections: sections.data ?? [] };
    return {
      content: [{ type: "text", text: JSON.stringify(payload) }],
      structuredContent: payload,
    };
  },
});
