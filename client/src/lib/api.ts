const viaViteProxy = import.meta.env.VITE_API_VIA_VITE_PROXY === 'true';
const apiOrigin = import.meta.env.VITE_API_URL?.trim() ?? '';
const BASE = viaViteProxy || !apiOrigin ? '/api' : `${apiOrigin}/api`;

export interface DailyLog {
	id: string;
	date: string;
	smoked: boolean;
	wasWorthIt: boolean | null;
	mood: number;
	focusHours: number;
	sleepHours: number | null;
	social: 'none' | 'low' | 'good';
	exercise: 'none' | 'light' | 'solid';
	alcohol: 'none' | 'light' | 'heavy';
	ate: 'poor' | 'okay' | 'good';
	smokeCount: number | null;
	note: string | null;
	createdAt: number;
}

async function json<T>(res: Response): Promise<T> {
	if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
	return res.json();
}

export async function getToday(): Promise<{
	log: DailyLog | null;
	mode: 'edit' | 'prefill';
	pendingSleepDate: string | null;
}> {
	return json(await fetch(`${BASE}/log/today`));
}

export async function patchSleep(date: string, sleepHours: number): Promise<{ log: DailyLog }> {
	return json(
		await fetch(`${BASE}/log/${date}`, {
			method: 'PATCH',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ sleepHours }),
		})
	);
}

export async function saveLog(
	data: Omit<DailyLog, 'id' | 'createdAt' | 'sleepHours'>
): Promise<{ log: DailyLog; created: boolean }> {
	return json(
		await fetch(`${BASE}/log`, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify(data),
		})
	);
}

export async function getFeedback(): Promise<{ statements: string[] }> {
	return json(await fetch(`${BASE}/stats/feedback`));
}

export async function getWeek(): Promise<{ logs: DailyLog[] }> {
	return json(await fetch(`${BASE}/stats/week`));
}

export interface PatternInsight {
	id: string;
	type: string;
	content: string;
	supportingData: unknown;
	generatedAt: string;
	daysAnalyzed: number;
}

export async function getInsights(): Promise<{ insights: PatternInsight[] }> {
	return json(await fetch(`${BASE}/insights`));
}

export async function logTrigger(data: {
	triggerType: 'bored' | 'stressed' | 'alone' | 'habit';
	didSmoke?: boolean | null;
	note?: string | null;
}): Promise<void> {
	await json(
		await fetch(`${BASE}/triggers`, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify(data),
		})
	);
}
