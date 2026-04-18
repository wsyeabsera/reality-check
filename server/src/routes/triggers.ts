import { zValidator } from '@hono/zod-validator';
import { Hono } from 'hono';
import { z } from 'zod';
import { db } from '../db/client';
import { triggerEvents } from '../db/schema';

export const triggersRoutes = new Hono();

const triggerSchema = z.object({
	triggerType: z.enum(['bored', 'stressed', 'alone', 'habit']),
	didSmoke: z.boolean().nullable().optional(),
	note: z.string().max(500).nullable().optional(),
});

// POST /api/triggers — log an urge event
triggersRoutes.post('/', zValidator('json', triggerSchema), async (c) => {
	const data = c.req.valid('json');
	const [row] = await db.insert(triggerEvents).values(data).returning();
	return c.json({ trigger: row }, 201);
});
