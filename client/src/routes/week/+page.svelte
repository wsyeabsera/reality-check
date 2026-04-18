<script lang="ts">
	import { onMount } from 'svelte';
	import { getWeek, type DailyLog } from '$lib/api';
	import { theme, toggleTheme } from '$lib/theme.svelte';

	type WeekRow = { date: string; log: DailyLog | null };

	let rows = $state<WeekRow[]>([]);
	let loading = $state(true);

	const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

	function dayLabel(dateStr: string) {
		const today = new Date().toISOString().slice(0, 10);
		if (dateStr === today) return 'Today';
		const d = new Date(dateStr + 'T12:00:00');
		return dayNames[d.getDay()];
	}

	// Build a 7-day window (today → 6 days ago) and match logs by date
	function buildWeek(logs: DailyLog[]): WeekRow[] {
		const map = new Map(logs.map((l) => [l.date, l]));
		return Array.from({ length: 7 }, (_, i) => {
			const d = new Date();
			d.setDate(d.getDate() - i);
			const date = d.toISOString().slice(0, 10);
			return { date, log: map.get(date) ?? null };
		});
	}

	onMount(async () => {
		const data = await getWeek();
		rows = buildWeek(data.logs);
		loading = false;
	});

	// Stats only from logged days
	let loggedRows = $derived(rows.filter((r) => r.log !== null).map((r) => r.log!));
	let smokedCount = $derived(loggedRows.filter((l) => l.smoked).length);

	function avg(vals: number[]) {
		return vals.length ? (vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(1) : '—';
	}
</script>

<div
	class="min-h-screen bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 transition-colors"
>
	<div class="mx-auto max-w-sm px-4 py-6">
		<header class="mb-6 flex items-center justify-between">
			<a
				href="/"
				class="text-xs font-medium tracking-widest uppercase text-zinc-400 dark:text-zinc-500
					hover:text-zinc-600 dark:hover:text-zinc-300 transition-colors"
			>
				← Back
			</a>
			<button
				onclick={toggleTheme}
				class="text-lg leading-none text-zinc-400 dark:text-zinc-500
					hover:text-zinc-600 dark:hover:text-zinc-300 transition-colors"
				aria-label="Toggle theme"
			>
				{theme.dark ? '☀' : '☽'}
			</button>
		</header>

		<p class="mb-5 text-xs font-medium tracking-widest uppercase text-zinc-400 dark:text-zinc-600">
			This Week
		</p>

		{#if loading}
			<div class="flex flex-col gap-3">
				{#each [1, 2, 3, 4, 5, 6, 7] as _}
					<div class="h-4 rounded bg-zinc-100 dark:bg-zinc-800 animate-pulse"></div>
				{/each}
			</div>
		{:else}
			<div class="overflow-x-auto -mx-4 px-4">
				<table class="w-full text-sm">
					<thead>
						<tr
							class="text-left text-xs font-medium uppercase tracking-wider
								text-zinc-400 dark:text-zinc-600"
						>
							<th class="pb-3 pr-4">Day</th>
							<th class="pb-3 pr-4 text-center">Mood</th>
							<th class="pb-3 pr-4 text-center">Smoke</th>
							<th class="pb-3 pr-4 text-center">Focus</th>
							<th class="pb-3 text-center">Sleep</th>
						</tr>
					</thead>
					<tbody>
						{#each rows as { date, log }, i}
							<tr
								class="border-t border-zinc-100 dark:border-zinc-800/60
									{log === null ? 'opacity-35' : ''}"
							>
								<td class="py-2.5 pr-4 text-zinc-600 dark:text-zinc-400">
									{dayLabel(date)}
								</td>

								{#if log}
									<td class="py-2.5 pr-4 text-center font-mono">{log.mood}</td>
									<td
										class="py-2.5 pr-4 text-center font-bold
											{log.smoked
											? 'text-zinc-900 dark:text-zinc-100'
											: 'text-zinc-300 dark:text-zinc-700'}"
									>
										{log.smoked ? '●' : '–'}
									</td>
									<td class="py-2.5 pr-4 text-center font-mono">{log.focusHours}h</td>
									<td class="py-2.5 text-center font-mono">
						{#if log.sleepHours != null}{log.sleepHours}h{:else}<span class="text-zinc-300 dark:text-zinc-700">—</span>{/if}
					</td>
								{:else}
									<td class="py-2.5 pr-4 text-center text-zinc-300 dark:text-zinc-700 font-mono">—</td>
									<td class="py-2.5 pr-4 text-center text-zinc-300 dark:text-zinc-700">—</td>
									<td class="py-2.5 pr-4 text-center text-zinc-300 dark:text-zinc-700 font-mono">—</td>
									<td class="py-2.5 text-center text-zinc-300 dark:text-zinc-700 font-mono">—</td>
								{/if}
							</tr>
						{/each}
					</tbody>
				</table>
			</div>

			{#if loggedRows.length > 0}
				<div
					class="mt-5 border-t border-zinc-100 dark:border-zinc-800 pt-4
						grid grid-cols-2 gap-x-4 gap-y-1"
				>
					<p class="text-xs text-zinc-400 dark:text-zinc-600">
						Smoked {smokedCount}/{loggedRows.length} days
					</p>
					<p class="text-xs text-zinc-400 dark:text-zinc-600">
						Avg mood {avg(loggedRows.map((l) => l.mood))}
					</p>
					<p class="text-xs text-zinc-400 dark:text-zinc-600">
						Avg focus {avg(loggedRows.map((l) => l.focusHours))}h
					</p>
					<p class="text-xs text-zinc-400 dark:text-zinc-600">
						Avg sleep {avg(loggedRows.map((l) => l.sleepHours).filter((v): v is number => v != null))}h
					</p>
				</div>
			{:else}
				<p class="mt-6 text-xs text-zinc-400 dark:text-zinc-600">No logs this week.</p>
			{/if}
		{/if}
	</div>
</div>
