import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

// Deliberately bad design, for comparison only. The server does not use it.
export function registerBadTool(server: McpServer) {
	server.registerTool(
		"data",
		{ inputSchema: z.object({ x: z.string() }) },
		async ({ x }) => ({ content: [{ type: "text", text: x }] }),
	);
}