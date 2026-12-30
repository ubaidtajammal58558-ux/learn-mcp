import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import { exports } from "cloudflare:workers";
import { describe, expect, it } from "vitest";

// Connect a real MCP SDK client to the Worker in-process: every request the
// client sends is handled by the Worker's fetch, with no network involved.
async function connect() {
	const client = new Client(
		{ name: "step-01-test", version: "1.0.0" },
		{ versionNegotiation: { mode: "auto" } },
	);
	const transport = new StreamableHTTPClientTransport(
		new URL("https://example.com/mcp"),
		{
			fetch: (input, init) => exports.default.fetch(new Request(input, init)),
		},
	);
	await client.connect(transport);
	return client;
}

describe("learn-mcp-step-01", () => {
	it("lists the greet and get_time tools", async () => {
		const client = await connect();
		try {
			const { tools } = await client.listTools();
			expect(tools.map((tool) => tool.name).sort()).toEqual([
				"get_time",
				"greet",
			]);
		} finally {
			await client.close();
		}
	});

	it("returns each caller's own name under 20 concurrent calls", async () => {
		const names = Array.from({ length: 20 }, (_, i) => `Learner ${i + 1}`);

		const results = await Promise.all(
			names.map(async (name) => {
				const client = await connect();
				try {
					const result = await client.callTool({
						name: "greet",
						arguments: { name },
					});
					return { name, result };
				} finally {
					await client.close();
				}
			}),
		);

		for (const { name, result } of results) {
			expect(result.isError).not.toBe(true);
			expect(result.structuredContent).toEqual({
				greeting: `Hello, ${name}! Welcome to Stockroom.`,
			});
			const text = result.content.find((block) => block.type === "text");
			expect(text && "text" in text ? text.text : "").toContain(name);
		}
	});
});
