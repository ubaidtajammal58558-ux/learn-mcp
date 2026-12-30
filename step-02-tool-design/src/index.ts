import { McpServer } from "@modelcontextprotocol/server";
import { createMcpHandler } from "agents/mcp/server";
import { z } from "zod";

// A fresh MCP server is built for every request. Module scope holds no
// per-request state, so any copy of the Worker can answer any call.
function createServer() {
	const server = new McpServer({
		name: "learn-mcp-step-02",
		version: "1.0.0",
	});

	server.registerTool(
		"greet",
		{
			title: "Greet someone",
			description:
				"Return a friendly greeting for a person by name. Use it when the user asks for a greeting, a hello or a welcome for someone.",
			inputSchema: z.object({
				name: z
					.string()
					.trim()
					.min(1)
					.max(80)
					.describe("The name of the person to greet"),
			}),
			outputSchema: z.object({
				greeting: z.string(),
			}),
			annotations: {
				readOnlyHint: true,
				destructiveHint: false,
				idempotentHint: true,
				openWorldHint: false,
			},
		},
		async ({ name }) => {
			const greeting = `Hello, ${name}! Welcome to Stockroom.`;
			return {
				structuredContent: { greeting },
				content: [{ type: "text", text: greeting }],
			};
		},
	);

	server.registerTool(
		"get_time",
		{
			title: "Get the current time",
			description:
				"Return the current date and time, optionally in any IANA time zone such as Asia/Karachi or America/New_York. Defaults to UTC. Use it when the user asks what time or date it is, here or somewhere else.",
			inputSchema: z.object({
				timezone: z
					.string()
					.trim()
					.min(1)
					.max(64)
					.optional()
					.describe(
						"IANA time zone name, for example Asia/Karachi. Defaults to UTC.",
					),
			}),
			outputSchema: z.object({
				timezone: z.string(),
				time: z.string(),
				iso: z.string(),
			}),
			annotations: {
				readOnlyHint: true,
				destructiveHint: false,
				idempotentHint: false,
				openWorldHint: false,
			},
		},
		async ({ timezone }) => {
			const zone = timezone ?? "UTC";
			try {
				const now = new Date();
				const time = new Intl.DateTimeFormat("en-US", {
					timeZone: zone,
					dateStyle: "full",
					timeStyle: "long",
				}).format(now);
				return {
					structuredContent: { timezone: zone, time, iso: now.toISOString() },
					content: [
						{ type: "text", text: `The current time in ${zone} is ${time}.` },
					],
				};
			} catch {
				return {
					isError: true,
					content: [
						{
							type: "text",
							text: `Unknown time zone "${zone}". Use an IANA name such as Asia/Karachi or UTC.`,
						},
					],
				};
			}
		},
	);

	return server;
}

// Created once when the Worker starts. The handler holds no request data:
// it calls createServer() to build a fresh server for every request.
const handler = createMcpHandler(createServer, { route: "/mcp" });

export default {
	fetch(request, env, ctx) {
		return handler(request, env, ctx);
	},
} satisfies ExportedHandler<Env>;
