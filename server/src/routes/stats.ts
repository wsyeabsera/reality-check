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
	if (today.sleepHours != null && yesterday.sleepHours != null) {
		const sleepDiff = +(today.sleepHours - yesterday.sleepHours).toFixed(1);
		if (Math.abs(sleepDiff) >= 0.5) {
			statements.push(
				`You slept ${Math.abs(sleepDiff)}h ${sleepDiff > 0 ? 'more' : 'less'} than yesterday.`
			);
		}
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

	// sleep streak: consecutive low sleep (null breaks the streak)
	const recentSleep = [today, yesterday, ...history].slice(0, 4);
	let lowSleepStreak = 0;
	for (const l of recentSleep) {
		if (l.sleepHours != null && l.sleepHours < 6) lowSleepStreak++;
		else break;
	}
	if (lowSleepStreak >= 3) {
		statements.push(`You've slept under 6h for ${lowSleepStreak} days in a row.`);
	}

	// smokeCount vs recent average
	if (today.smoked && today.smokeCount != null) {
		const pastCounts = history
			.filter((l) => l.smoked && l.smokeCount != null)
			.map((l) => l.smokeCount as number);
		if (pastCounts.length >= 2) {
			const avg = +(pastCounts.reduce((s, n) => s + n, 0) / pastCounts.length).toFixed(1);
			const diff = today.smokeCount - avg;
			if (Math.abs(diff) >= 1) {
				statements.push(
					`You smoked ${today.smokeCount} today. Your recent average is ${avg}.`
				);
			}
		}
	}

	// exercise vs no-exercise mood gap
	if (history.length >= 4) {
		const exerciseDays = history.filter((l) => l.exercise !== 'none');
		const noExerciseDays = history.filter((l) => l.exercise === 'none');
		if (exerciseDays.length >= 2 && noExerciseDays.length >= 2) {
			const avgMoodEx = +(exerciseDays.reduce((s, l) => s + l.mood, 0) / exerciseDays.length).toFixed(1);
			const avgMoodNo = +(noExerciseDays.reduce((s, l) => s + l.mood, 0) / noExerciseDays.length).toFixed(1);
			const gap = +(avgMoodEx - avgMoodNo).toFixed(1);
			if (Math.abs(gap) >= 1) {
				statements.push(
					`Your mood averages ${avgMoodEx} on days you exercise vs ${avgMoodNo} when you don't.`
				);
			}
		}
	}

	// social isolation + smoking
	if (today.smoked && today.social === 'none' && history.length >= 4) {
		const noSocialDays = history.filter((l) => l.social === 'none');
		if (noSocialDays.length >= 3) {
			const smokedOnNoSocial = noSocialDays.filter((l) => l.smoked).length;
			const rate = Math.round((smokedOnNoSocial / noSocialDays.length) * 100);
			if (rate >= 60) {
				statements.push(
					`You smoked on ${rate}% of days with no social interaction.`
				);
			}
		}
	}

	return c.json({ statements: statements.slice(0, 5) });
});
