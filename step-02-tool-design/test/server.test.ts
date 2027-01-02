import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import { exports } from "cloudflare:workers";
import { describe, expect, it } from "vitest";

// Connect a real MCP SDK client to the Worker in-process: every request the
// client sends is handled by the Worker's fetch, with no network involved.
async function connect() {
	const client = new Client(
		{ name: "step-02-test", version: "1.0.0" },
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

describe("learn-mcp-step-02", () => {
	it("lists the four notes tools with their hints", async () => {
		const client = await connect();
		try {
			const { tools } = await client.listTools();
			expect(tools.map((tool) => tool.name).sort()).toEqual([
				"create_note",
				"delete_note",
				"get_note",
				"list_notes",
			]);
			const hints = Object.fromEntries(tools.map((t) => [t.name, t.annotations]));
			expect(hints.list_notes?.readOnlyHint).toBe(true);
			expect(hints.get_note?.readOnlyHint).toBe(true);
			expect(hints.delete_note?.destructiveHint).toBe(true);
		} finally {
			await client.close();
		}
	});

	it("creates, reads, lists and deletes a note", async () => {
		const client = await connect();
		try {
			const created = await client.callTool({
				name: "create_note",
				arguments: { title: "Test note", body: "Hello" },
			});
			expect(created.isError).not.toBe(true);
			const { id } = created.structuredContent as { id: string };

			const read = await client.callTool({ name: "get_note", arguments: { id } });
			expect(read.structuredContent).toMatchObject({ id, title: "Test note", body: "Hello" });

			const listed = await client.callTool({ name: "list_notes", arguments: {} });
			const { notes } = listed.structuredContent as { notes: { id: string }[] };
			expect(notes.map((n) => n.id)).toContain(id);

			const deleted = await client.callTool({ name: "delete_note", arguments: { id } });
			expect(deleted.structuredContent).toEqual({ deletedId: id });
		} finally {
			await client.close();
		}
	});

	it("returns a useful error for a missing note or invalid input", async () => {
		const client = await connect();
		try {
			const missing = await client.callTool({
				name: "get_note",
				arguments: { id: "does-not-exist" },
			});
			expect(missing.isError).toBe(true);
			expect(JSON.stringify(missing.content)).toContain("list_notes");

			const invalid = await client.callTool({
				name: "create_note",
				arguments: { title: "", body: "Hello" },
			});
			expect(invalid.isError).toBe(true);
		} finally {
			await client.close();
		}
	});
});
