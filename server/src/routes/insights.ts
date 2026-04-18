import { eq } from 'drizzle-orm';
import { Hono } from 'hono';
import { db } from '../db/client';
import { patternInsights } from '../db/schema';

export const insightsRoutes = new Hono();

// GET /api/insights — all insights, newest first
insightsRoutes.get('/', async (c) => {
	const rows = await db.query.patternInsights.findMany({
		orderBy: (t, { desc }) => [desc(t.generatedAt)],
	});
	return c.json({ insights: rows });
});
