import { integer, real, sqliteTable, text } from 'drizzle-orm/sqlite-core';

export const dailyLogs = sqliteTable('daily_logs', {
	id: text('id')
		.primaryKey()
		.$defaultFn(() => crypto.randomUUID()),
	date: text('date').notNull().unique(), // YYYY-MM-DD
	smoked: integer('smoked', { mode: 'boolean' }).notNull(),
	wasWorthIt: integer('was_worth_it', { mode: 'boolean' }),
	mood: integer('mood').notNull(), // 1–10
	focusHours: real('focus_hours').notNull(),
	sleepHours: real('sleep_hours'), // nullable — filled next morning via PATCH
	social: text('social').notNull(), // none | low | good
	exercise: text('exercise').notNull(), // none | light | solid
	alcohol: text('alcohol').notNull(), // none | light | heavy
	ate: text('ate').notNull().default('okay'), // poor | okay | good
	smokeCount: integer('smoke_count'), // nullable, only when smoked = true
	note: text('note'),
	createdAt: integer('created_at', { mode: 'timestamp' }).$defaultFn(() => new Date()),
});

export const patternInsights = sqliteTable('pattern_insights', {
	id: text('id')
		.primaryKey()
		.$defaultFn(() => crypto.randomUUID()),
	type: text('type').notNull(),
	content: text('content').notNull(),
	supportingData: text('supporting_data', { mode: 'json' }),
	generatedAt: integer('generated_at', { mode: 'timestamp' }).$defaultFn(() => new Date()),
	daysAnalyzed: integer('days_analyzed').notNull(),
});

export const triggerEvents = sqliteTable('trigger_events', {
	id: text('id')
		.primaryKey()
		.$defaultFn(() => crypto.randomUUID()),
	loggedAt: integer('logged_at', { mode: 'timestamp' }).$defaultFn(() => new Date()),
	triggerType: text('trigger_type').notNull(), // bored | stressed | alone | habit
	didSmoke: integer('did_smoke', { mode: 'boolean' }),
	note: text('note'),
});
