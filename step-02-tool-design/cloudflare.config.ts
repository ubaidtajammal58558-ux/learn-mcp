import { bindings, defineConfig } from "cf/config";
import * as entrypoint from "./src/index.ts" with { type: "cf-worker" };

export default defineConfig({
  worker: {
    name: "learn-mcp-step-02",
    // Cloudflare reads this date in UTC, so use today's date in UTC.
    compatibilityDate: "2026-12-27",
    entrypoint,
    env: {
      NOTES: bindings.kv(),
    },
    observability: {
      enabled: true,
      logs: { enabled: true },
      traces: { enabled: true, headSamplingRate: 0.05 },
      issues: { enabled: true },
    },
  },
});