import { McpServer } from "@modelcontextprotocol/server";
import { createMcpHandler } from "agents/mcp/server";
import { env } from "cloudflare:workers";
import { z } from "zod";

const PREFIX = "note:";

const noteSchema = z.object({
	id: z.string(),
	title: z.string(),
	body: z.string(),
	createdAt: z.string(),
});

const idSchema = z
	.string()
	.trim()
	.min(1)
	.max(64)
	.describe("The note id, as returned by list_notes or create_note");

function notFound(id: string) {
	return {
		isError: true,
		content: [
			{
				type: "text" as const,
				text: `No note with id "${id}". Call list_notes to get the valid ids.`,
			},
		],
	};
}

// A fresh server for every request. Notes live in KV, never in memory.
function createServer() {
	const server = new McpServer({ name: "learn-mcp-step-02", version: "1.0.0" });

	server.registerTool(
		"list_notes",
		{
			title: "List notes",
			description:
				"List saved notes with their ids and titles. Use it when the user asks what notes exist, or to find a note's id.",
			inputSchema: z.object({
				limit: z.number().int().min(1).max(100).default(20).describe("Maximum notes to return"),
			}),
			outputSchema: z.object({
				notes: z.array(z.object({ id: z.string(), title: z.string() })),
				hasMore: z.boolean(),
			}),
			annotations: { readOnlyHint: true, openWorldHint: false },
		},
		async ({ limit }) => {
			const result = await env.NOTES.list<{ title: string }>({ prefix: PREFIX, limit });
			const notes = result.keys.map((key) => ({
				id: key.name.slice(PREFIX.length),
				title: key.metadata?.title ?? "Untitled",
			}));
			const text = notes.length
				? notes.map((n) => `${n.title} (id: ${n.id})`).join("\n")
				: "There are no notes yet.";
			return {
				structuredContent: { notes, hasMore: !result.list_complete },
				content: [{ type: "text", text }],
			};
		},
	);

	server.registerTool(
		"get_note",
		{
			title: "Read a note",
			description:
				"Read the full text of one saved note by id. Use it when the user wants to open or read a note.",
			inputSchema: z.object({ id: idSchema }),
			outputSchema: noteSchema,
			annotations: { readOnlyHint: true, openWorldHint: false },
		},
		async ({ id }) => {
			const note = await env.NOTES.get<z.infer<typeof noteSchema>>(PREFIX + id, "json");
			if (!note) return notFound(id);
			return {
				structuredContent: note,
				content: [{ type: "text", text: `${note.title}\n\n${note.body}` }],
			};
		},
	);

	server.registerTool(
		"create_note",
		{
			title: "Create a note",
			description:
				"Save a new note with a title and text. Use it when the user asks to note, save, write down or remember something.",
			inputSchema: z.object({
				title: z.string().trim().min(1).max(120).describe("Short title"),
				body: z.string().trim().min(1).max(5000).describe("The note text"),
			}),
			outputSchema: noteSchema,
			annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
		},
		async ({ title, body }) => {
			const note = { id: crypto.randomUUID(), title, body, createdAt: new Date().toISOString() };
			await env.NOTES.put(PREFIX + note.id, JSON.stringify(note), { metadata: { title } });
			return {
				structuredContent: note,
				content: [{ type: "text", text: `Saved note "${title}" (id: ${note.id}).` }],
			};
		},
	);

	server.registerTool(
		"delete_note",
		{
			title: "Delete a note",
			description:
				"Permanently delete one saved note by id. Use it only when the user asks to delete or remove a note.",
			inputSchema: z.object({ id: idSchema }),
			outputSchema: z.object({ deletedId: z.string() }),
			annotations: {
				readOnlyHint: false,
				destructiveHint: true,
				idempotentHint: true,
				openWorldHint: false,
			},
		},
		async ({ id }) => {
			if ((await env.NOTES.get(PREFIX + id)) === null) return notFound(id);
			await env.NOTES.delete(PREFIX + id);
			return {
				structuredContent: { deletedId: id },
				content: [{ type: "text", text: `Deleted note ${id}.` }],
			};
		},
	);

	return server;
}

const handler = createMcpHandler(createServer, { route: "/mcp" });

export default {
	fetch(request, env, ctx) {
		return handler(request, env, ctx);
	},
} satisfies ExportedHandler<Env>;