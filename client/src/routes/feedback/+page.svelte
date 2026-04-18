<script lang="ts">
	import { onMount } from 'svelte';
	import { getFeedback } from '$lib/api';
	import { theme, toggleTheme } from '$lib/theme.svelte';

	let statements = $state<string[]>([]);
	let loading = $state(true);

	onMount(async () => {
		const data = await getFeedback();
		statements = data.statements;
		loading = false;
	});
</script>

<div class="min-h-screen bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 transition-colors">
	<div class="mx-auto max-w-sm px-4 py-6">

		<header class="mb-8 flex items-center justify-between">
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

		<p class="mb-6 text-sm font-medium tracking-widest uppercase text-zinc-400 dark:text-zinc-600">
			Logged.
		</p>

		{#if loading}
			<div class="flex flex-col gap-5">
				{#each [1, 2, 3] as _}
					<div class="h-4 rounded bg-zinc-100 dark:bg-zinc-800 animate-pulse w-3/4"></div>
				{/each}
			</div>
		{:else if statements.length === 0}
			<p class="text-sm leading-relaxed text-zinc-400 dark:text-zinc-500">
				Not enough data yet. Keep logging.
			</p>
		{:else}
			<div class="flex flex-col">
				{#each statements as statement, i}
					<div class="py-4 {i !== 0 ? 'border-t border-zinc-100 dark:border-zinc-800/60' : ''}">
						<p class="text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">{statement}</p>
					</div>
				{/each}
			</div>
		{/if}

		<div class="mt-8">
			<a
				href="/week"
				class="block w-full rounded-lg border border-zinc-200 dark:border-zinc-800
					py-3 text-center text-sm text-zinc-600 dark:text-zinc-400
					hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors"
			>
				View This Week
			</a>
		</div>

	</div>
</div>
