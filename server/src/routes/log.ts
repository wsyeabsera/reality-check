import { zValidator } from '@hono/zod-validator';
import { eq } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';
import { db } from '../db/client';
import { dailyLogs } from '../db/schema';

export const logRoutes = new Hono();

const logSchema = z.object({
	date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
	smoked: z.boolean(),
	wasWorthIt: z.boolean().nullable().optional(),
	mood: z.number().int().min(1).max(10),
	focusHours: z.number().min(0).max(24),
	sleepHours: z.number().min(0).max(24),
	social: z.enum(['none', 'low', 'good']),
	exercise: z.enum(['none', 'light', 'solid']),
	alcohol: z.enum(['none', 'light', 'heavy']),
	ate: z.enum(['poor', 'okay', 'good']),
	smokeCount: z.number().int().min(1).max(50).nullable().optional(),
	note: z.string().max(500).nullable().optional(),
});

// GET /api/log/today — returns today's log or yesterday's values for pre-fill
logRoutes.get('/today', async (c) => {
	const today = new Date().toISOString().slice(0, 10);
	const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);

	const todayLog = await db.query.dailyLogs.findFirst({ where: eq(dailyLogs.date, today) });
	if (todayLog) return c.json({ log: todayLog, mode: 'edit' });

	const yesterdayLog = await db.query.dailyLogs.findFirst({ where: eq(dailyLogs.date, yesterday) });
	return c.json({ log: yesterdayLog ?? null, mode: 'prefill' });
});

// POST /api/log — create or update today's log
logRoutes.post('/', zValidator('json', logSchema), async (c) => {
	const data = c.req.valid('json');

	const existing = await db.query.dailyLogs.findFirst({ where: eq(dailyLogs.date, data.date) });

	if (existing) {
		const [updated] = await db
			.update(dailyLogs)
			.set({ ...data })
			.where(eq(dailyLogs.date, data.date))
			.returning();
		return c.json({ log: updated, created: false });
	}

	const [created] = await db.insert(dailyLogs).values(data).returning();
	return c.json({ log: created, created: true }, 201);
});
