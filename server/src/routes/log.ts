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
	social: z.enum(['none', 'low', 'good']),
	exercise: z.enum(['none', 'light', 'solid']),
	alcohol: z.enum(['none', 'light', 'heavy']),
	ate: z.enum(['poor', 'okay', 'good']),
	smokeCount: z.number().int().min(1).max(50).nullable().optional(),
	note: z.string().max(500).nullable().optional(),
});

const sleepPatchSchema = z.object({
	sleepHours: z.number().min(0).max(24),
});

// GET /api/log/today — returns today's log or yesterday's values for pre-fill,
// plus pendingSleepDate when yesterday's row exists with null sleep
logRoutes.get('/today', async (c) => {
	// today/yesterday are UTC dates — a known pre-existing limitation
	const today = new Date().toISOString().slice(0, 10);
	const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);

	const yesterdayLog = await db.query.dailyLogs.findFirst({ where: eq(dailyLogs.date, yesterday) });
	const pendingSleepDate =
		yesterdayLog && yesterdayLog.sleepHours == null ? yesterday : null;

	const todayLog = await db.query.dailyLogs.findFirst({ where: eq(dailyLogs.date, today) });
	if (todayLog) return c.json({ log: todayLog, mode: 'edit', pendingSleepDate });

	return c.json({ log: yesterdayLog ?? null, mode: 'prefill', pendingSleepDate });
});

// POST /api/log — create or update today's log (sleepHours excluded; filled next morning)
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

// PATCH /api/log/:date — retroactively fill sleep for a prior day
logRoutes.patch('/:date', zValidator('json', sleepPatchSchema), async (c) => {
	const date = c.req.param('date');
	const today = new Date().toISOString().slice(0, 10);

	if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date >= today) {
		return c.json({ error: 'cannot_patch_future_or_current_day' }, 400);
	}

	const { sleepHours } = c.req.valid('json');

	const existing = await db.query.dailyLogs.findFirst({ where: eq(dailyLogs.date, date) });
	if (!existing) return c.json({ error: 'not_found' }, 404);

	const [updated] = await db
		.update(dailyLogs)
		.set({ sleepHours })
		.where(eq(dailyLogs.date, date))
		.returning();
	return c.json({ log: updated });
});
