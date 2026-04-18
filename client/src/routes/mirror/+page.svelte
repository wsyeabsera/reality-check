<script lang="ts">
	import { onMount } from 'svelte';
	import { getInsights, type PatternInsight } from '$lib/api';
	import { theme, toggleTheme } from '$lib/theme.svelte';

	let loading = $state(true);
	let insights = $state<PatternInsight[]>([]);

	onMount(async () => {
		const data = await getInsights();
		insights = data.insights;
		loading = false;
	});

	function formatDate(ts: string) {
		return new Date(ts).toLocaleDateString('en-US', {
			month: 'short',
			day: 'numeric',
			year: 'numeric',
		});
	}

	function formatType(type: string) {
		return type.replace(/_/g, ' ');
	}
</script>

<div class="min-h-screen bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 transition-colors">
	<div class="mx-auto max-w-sm px-4 py-6">
		<header class="mb-6 flex items-center justify-between">
			<a
				href="/"
				class="text-xs font-medium tracking-widest uppercase text-zinc-400 dark:text-zinc-500 hover:text-zinc-600 dark:hover:text-zinc-300 transition-colors"
			>
				← Back
			</a>
			<button
				onclick={toggleTheme}
				class="text-lg leading-none text-zinc-400 transition-colors hover:text-zinc-600 dark:text-zinc-500 dark:hover:text-zinc-300"
				aria-label="Toggle theme"
			>
				{theme.dark ? '☀' : '☽'}
			</button>
		</header>

		<p class="mb-6 text-xs font-medium tracking-widest uppercase text-zinc-400 dark:text-zinc-500">
			Reality Mirror
		</p>

		{#if loading}
			<div class="flex flex-col gap-3">
				{#each Array(3) as _}
					<div class="h-20 rounded-lg bg-zinc-100 dark:bg-zinc-900 animate-pulse"></div>
				{/each}
			</div>
		{:else if insights.length === 0}
			<div class="py-12 text-center">
				<p class="text-sm text-zinc-500 dark:text-zinc-400">No insights yet.</p>
				<p class="mt-1 text-xs text-zinc-400 dark:text-zinc-600">Ask Claude to analyze your data.</p>
			</div>
		{:else}
			<div class="flex flex-col gap-3">
				{#each insights as insight}
					<div class="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-4 py-3">
						<p class="text-sm leading-relaxed text-zinc-800 dark:text-zinc-200">{insight.content}</p>
						<div class="mt-2 flex items-center gap-3 text-xs text-zinc-400 dark:text-zinc-600">
							<span class="capitalize">{formatType(insight.type)}</span>
							<span>·</span>
							<span>{insight.daysAnalyzed}d analyzed</span>
							<span>·</span>
							<span>{formatDate(insight.generatedAt)}</span>
						</div>
					</div>
				{/each}
			</div>
		{/if}
	</div>
</div>
