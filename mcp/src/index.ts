import { createClient } from '@libsql/client';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import { desc, eq, gte } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/libsql';
import * as schema from '../../server/src/db/schema';

const client = createClient({
	url: process.env.DATABASE_URL ?? 'file:../server/reality-check-dev.db',
});
const db = drizzle(client, { schema });

const PORT = Number(process.env.MCP_PORT ?? 3002);

const TOOLS = [
	{
		name: 'get_logs',
		description: 'Returns daily logs for the last N days, ordered newest first.',
		inputSchema: {
			type: 'object' as const,
			properties: {
				days: {
					type: 'number',
					description: 'How many days back to fetch (max 365)',
					default: 30,
				},
			},
		},
	},
	{
		name: 'get_summary_stats',
		description:
			'Returns aggregated stats across the last N days: smoke rate, avg mood, avg focus/sleep, mood split by smoke vs clean days.',
		inputSchema: {
			type: 'object' as const,
			properties: {
				days: { type: 'number', description: 'How many days to analyze', default: 30 },
			},
		},
	},
	{
		name: 'write_insight',
		description: 'Writes a pattern insight to the database. Insights are permanent.',
		inputSchema: {
			type: 'object' as const,
			properties: {
				type: {
					type: 'string',
					description:
						'Category — e.g. smoking_trigger, mood_correlation, focus_pattern, risk_score',
				},
				content: { type: 'string', description: 'Human-readable insight text' },
				supportingData: { type: 'object', description: 'Raw stats backing the insight' },
				daysAnalyzed: { type: 'number', description: 'Number of days of data used' },
			},
			required: ['type', 'content', 'daysAnalyzed'],
		},
	},
	{
		name: 'get_insights',
		description: 'Returns all stored pattern insights, newest first.',
		inputSchema: { type: 'object' as const, properties: {} },
	},
	{
		name: 'delete_insight',
		description: 'Deletes a single insight by id. Use only when an insight is stale or wrong.',
		inputSchema: {
			type: 'object' as const,
			properties: {
				id: { type: 'string', description: 'The insight id to delete' },
			},
			required: ['id'],
		},
	},
	{
		name: 'get_trigger_events',
		description: 'Returns urge/trigger events for the last N days (Phase 6 data).',
		inputSchema: {
			type: 'object' as const,
			properties: {
				days: { type: 'number', description: 'How many days back to fetch', default: 30 },
			},
		},
	},
];

function createMcpServer(): Server {
	const server = new Server(
		{ name: 'reality-check', version: '1.0.0' },
		{ capabilities: { tools: {} } }
	);

	server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: TOOLS }));

	server.setRequestHandler(CallToolRequestSchema, async (request) => {
		const { name, arguments: args } = request.params;

		if (name === 'get_logs') {
			const days = Math.min(Number(args?.days ?? 30), 365);
			const cutoff = new Date(Date.now() - days * 86400000).toISOString().slice(0, 10);
			const logs = await db.query.dailyLogs.findMany({
				where: gte(schema.dailyLogs.date, cutoff),
				orderBy: [desc(schema.dailyLogs.date)],
			});
			return { content: [{ type: 'text' as const, text: JSON.stringify(logs, null, 2) }] };
		}

		if (name === 'get_summary_stats') {
			const days = Math.min(Number(args?.days ?? 30), 365);
			const cutoff = new Date(Date.now() - days * 86400000).toISOString().slice(0, 10);
			const logs = await db.query.dailyLogs.findMany({
				where: gte(schema.dailyLogs.date, cutoff),
			});

			const avg = (arr: number[]) =>
				arr.length ? +(arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(2) : null;

			const smokeLogs = logs.filter((l) => l.smoked);
			const cleanLogs = logs.filter((l) => !l.smoked);
			const countWhere = <T>(arr: T[], pred: (v: T) => boolean) => arr.filter(pred).length;

			return {
				content: [
					{
						type: 'text' as const,
						text: JSON.stringify(
							{
								totalDays: logs.length,
								smokingDays: smokeLogs.length,
								smokeRate: logs.length ? +(smokeLogs.length / logs.length).toFixed(2) : null,
								avgMood: avg(logs.map((l) => l.mood)),
								avgFocusHours: avg(logs.map((l) => l.focusHours)),
								avgSleepHours: avg(
									logs.map((l) => l.sleepHours).filter((v): v is number => v != null)
								),
								moodOnSmokeDays: avg(smokeLogs.map((l) => l.mood)),
								moodOnCleanDays: avg(cleanLogs.map((l) => l.mood)),
								exercise: {
									none: countWhere(logs, (l) => l.exercise === 'none'),
									light: countWhere(logs, (l) => l.exercise === 'light'),
									solid: countWhere(logs, (l) => l.exercise === 'solid'),
								},
								social: {
									none: countWhere(logs, (l) => l.social === 'none'),
									low: countWhere(logs, (l) => l.social === 'low'),
									good: countWhere(logs, (l) => l.social === 'good'),
								},
								alcohol: {
									none: countWhere(logs, (l) => l.alcohol === 'none'),
									light: countWhere(logs, (l) => l.alcohol === 'light'),
									heavy: countWhere(logs, (l) => l.alcohol === 'heavy'),
								},
								ate: {
									poor: countWhere(logs, (l) => l.ate === 'poor'),
									okay: countWhere(logs, (l) => l.ate === 'okay'),
									good: countWhere(logs, (l) => l.ate === 'good'),
								},
								avgSmokeCount: avg(
									smokeLogs.filter((l) => l.smokeCount != null).map((l) => l.smokeCount as number)
								),
							},
							null,
							2
						),
					},
				],
			};
		}

		if (name === 'write_insight') {
			const [row] = await db
				.insert(schema.patternInsights)
				.values({
					type: String(args?.type),
					content: String(args?.content),
					supportingData: args?.supportingData ?? null,
					daysAnalyzed: Number(args?.daysAnalyzed),
				})
				.returning();
			return { content: [{ type: 'text' as const, text: JSON.stringify({ id: row.id }) }] };
		}

		if (name === 'get_insights') {
			const insights = await db.query.patternInsights.findMany({
				orderBy: [desc(schema.patternInsights.generatedAt)],
			});
			return { content: [{ type: 'text' as const, text: JSON.stringify(insights, null, 2) }] };
		}

		if (name === 'delete_insight') {
			await db
				.delete(schema.patternInsights)
				.where(eq(schema.patternInsights.id, String(args?.id)));
			return { content: [{ type: 'text' as const, text: JSON.stringify({ deleted: true }) }] };
		}

		if (name === 'get_trigger_events') {
			const days = Math.min(Number(args?.days ?? 30), 365);
			const cutoff = new Date(Date.now() - days * 86400000);
			const events = await db.query.triggerEvents.findMany({
				where: gte(schema.triggerEvents.loggedAt, cutoff),
				orderBy: [desc(schema.triggerEvents.loggedAt)],
			});
			return { content: [{ type: 'text' as const, text: JSON.stringify(events, null, 2) }] };
		}

		throw new Error(`Unknown tool: ${name}`);
	});

	return server;
}

// One transport per session; cleaned up on close or DELETE
const sessions = new Map<string, WebStandardStreamableHTTPServerTransport>();

Bun.serve({
	port: PORT,
	async fetch(req: Request): Promise<Response> {
		const url = new URL(req.url);
		if (url.pathname !== '/mcp') return new Response('Not Found', { status: 404 });

		const sessionId = req.headers.get('mcp-session-id');

		if (sessionId && sessions.has(sessionId)) {
			return sessions.get(sessionId)!.handleRequest(req);
		}

		const transport = new WebStandardStreamableHTTPServerTransport({
			sessionIdGenerator: () => crypto.randomUUID(),
			onsessioninitialized: (id) => sessions.set(id, transport),
			onsessionclosed: (id) => sessions.delete(id),
		});
		transport.onclose = () => {
			if (transport.sessionId) sessions.delete(transport.sessionId);
		};

		await createMcpServer().connect(transport);
		return transport.handleRequest(req);
	},
});

console.log(`MCP HTTP server listening on http://0.0.0.0:${PORT}/mcp`);
