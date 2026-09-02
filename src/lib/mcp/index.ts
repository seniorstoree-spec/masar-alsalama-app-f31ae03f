import { auth, defineMcp } from "@lovable.dev/mcp-js";
import searchEmployeesTool from "./tools/search-employees";
import listViolationsTool from "./tools/list-violations";
import listViolationTypesTool from "./tools/list-violation-types";
import createViolationTool from "./tools/create-violation";
import violationStatsTool from "./tools/violation-stats";

const projectRef = import.meta.env['VITE_SUPABASE_PROJECT_ID'] ?? "project-ref-unset";

export default defineMcp({
  name: "food-safety-guardian",
  title: "Food Safety Guardian",
  version: "0.1.0",
  instructions:
    "Tools for the Arabic food-safety worker violations system. Use search_employees to find a worker, list_violation_types before recording, create_violation to record a violation, list_violations to browse records, and violation_stats for period summaries. Data and enum values are in Arabic.",
  auth: auth.oauth.issuer({
    issuer: `https://${projectRef}.supabase.co/auth/v1`,
    acceptedAudiences: "authenticated",
  }),
  tools: [
    searchEmployeesTool,
    listViolationsTool,
    listViolationTypesTool,
    createViolationTool,
    violationStatsTool,
  ],
});
