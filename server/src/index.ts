import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { logger } from 'hono/logger';
import { insightsRoutes } from './routes/insights';
import { logRoutes } from './routes/log';
import { statsRoutes } from './routes/stats';
import { triggersRoutes } from './routes/triggers';

const app = new Hono();

app.use('*', logger());
app.use('*', cors({ origin: process.env.CLIENT_ORIGIN ?? 'http://localhost:5173' }));

app.route('/api/log', logRoutes);
app.route('/api/stats', statsRoutes);
app.route('/api/insights', insightsRoutes);
app.route('/api/triggers', triggersRoutes);

app.get('/api/ping', (c) => c.json({ ok: true }));

export default {
	port: Number(process.env.PORT ?? 3001),
	fetch: app.fetch,
};
