import { desc } from 'drizzle-orm';
import { Hono } from 'hono';
import { db } from '../db/client';
import { dailyLogs } from '../db/schema';

export const statsRoutes = new Hono();

statsRoutes.get('/week', async (c) => {
	const logs = await db.query.dailyLogs.findMany({
		orderBy: [desc(dailyLogs.date)],
		limit: 7,
	});
	return c.json({ logs });
});

statsRoutes.get('/feedback', async (c) => {
	const logs = await db.query.dailyLogs.findMany({
		orderBy: [desc(dailyLogs.date)],
		limit: 14,
	});

	if (logs.length < 2) return c.json({ statements: [] });

	const today = logs[0];
	const yesterday = logs[1];
	if (today === undefined || yesterday === undefined) {
		return c.json({ statements: [] });
	}
	const history = logs.slice(2);
	const statements: string[] = [];

	// sleep vs yesterday
	const sleepDiff = +(today.sleepHours - yesterday.sleepHours).toFixed(1);
	if (Math.abs(sleepDiff) >= 0.5) {
		statements.push(
			`You slept ${Math.abs(sleepDiff)}h ${sleepDiff > 0 ? 'more' : 'less'} than yesterday.`
		);
	}

	// focus vs yesterday
	const focusDiff = +(today.focusHours - yesterday.focusHours).toFixed(1);
	if (Math.abs(focusDiff) >= 0.5) {
		statements.push(
			`Focus was ${Math.abs(focusDiff)}h ${focusDiff > 0 ? 'up' : 'down'} from yesterday.`
		);
	}

	// mood vs recent average
	if (history.length >= 2) {
		const avgMood = history.reduce((s, l) => s + l.mood, 0) / history.length;
		const moodDiff = +(today.mood - avgMood).toFixed(1);
		if (Math.abs(moodDiff) >= 1.5) {
			statements.push(
				`Your mood today (${today.mood}) is ${Math.abs(moodDiff)} points ${moodDiff > 0 ? 'above' : 'below'} your recent average.`
			);
		}
	}

	// "last time mood was this low, you smoked"
	if (!today.smoked && history.length >= 3) {
		const similarMoodAndSmoked = history.filter(
			(l) => Math.abs(l.mood - today.mood) <= 1 && l.smoked
		);
		if (similarMoodAndSmoked.length >= 2) {
			statements.push(
				`Last ${similarMoodAndSmoked.length} times your mood was around ${today.mood}, you smoked.`
			);
		}
	}

	// smoking wasn't worth it pattern
	if (today.smoked) {
		const recentSmokeDays = [today, ...history].filter((l) => l.smoked);
		const notWorthIt = recentSmokeDays.filter((l) => l.wasWorthIt === false).length;
		if (recentSmokeDays.length >= 3) {
			statements.push(
				`You've said it wasn't worth it ${notWorthIt} out of the last ${recentSmokeDays.length} times you smoked.`
			);
		}
	}

	// focus gap: smoke days vs clean days
	if (history.length >= 4) {
		const smokeDays = history.filter((l) => l.smoked);
		const cleanDays = history.filter((l) => !l.smoked);
		if (smokeDays.length >= 2 && cleanDays.length >= 2) {
			const avgFocusSmoke = smokeDays.reduce((s, l) => s + l.focusHours, 0) / smokeDays.length;
			const avgFocusClean = cleanDays.reduce((s, l) => s + l.focusHours, 0) / cleanDays.length;
			const gap = +(avgFocusClean - avgFocusSmoke).toFixed(1);
			if (gap >= 1) {
				statements.push(`Your focus averages ${gap}h higher on days you don't smoke.`);
			}
		}
	}

	// sleep streak: consecutive low sleep
	const recentSleep = [today, yesterday, ...history].slice(0, 4);
	const lowSleepStreak = recentSleep.filter((l) => l.sleepHours < 6).length;
	if (lowSleepStreak >= 3) {
		statements.push(`You've slept under 6h for ${lowSleepStreak} days in a row.`);
	}

	return c.json({ statements: statements.slice(0, 4) });
});
