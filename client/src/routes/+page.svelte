<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { getToday, saveLog } from '$lib/api';
	import { theme, toggleTheme } from '$lib/theme.svelte';

	let loading = $state(true);
	let submitting = $state(false);
	let mode = $state<'new' | 'edit'>('new');

	let smoked = $state(false);
	let wasWorthIt = $state<boolean | null>(null);
	let smokeCount = $state(1);
	let mood = $state(5);
	let sleepHours = $state(7);
	let focusHours = $state(3);
	let social = $state<'none' | 'low' | 'good'>('none');
	let exercise = $state<'none' | 'light' | 'solid'>('none');
	let alcohol = $state<'none' | 'light' | 'heavy'>('none');
	let ate = $state<'poor' | 'okay' | 'good'>('okay');
	let note = $state('');

	const today = new Date().toISOString().slice(0, 10);
	const dateLabel = new Date().toLocaleDateString('en-US', {
		weekday: 'long',
		month: 'short',
		day: 'numeric',
	});

	onMount(async () => {
		const { log, mode: m } = await getToday();
		if (log) {
			smoked = log.smoked;
			wasWorthIt = log.wasWorthIt;
			smokeCount = log.smokeCount ?? 1;
			mood = log.mood;
			sleepHours = log.sleepHours;
			focusHours = log.focusHours;
			social = log.social;
			exercise = log.exercise;
			alcohol = log.alcohol;
			ate = log.ate;
			note = log.note ?? '';
		}
		mode = m === 'edit' ? 'edit' : 'new';
		loading = false;
	});

	async function submit() {
		submitting = true;
		try {
			await saveLog({
				date: today,
				smoked,
				wasWorthIt: smoked ? wasWorthIt : null,
				smokeCount: smoked ? smokeCount : null,
				mood,
				focusHours,
				sleepHours,
				social,
				exercise,
				alcohol,
				ate,
				note: note.trim() || null,
			});
			goto('/feedback');
		} finally {
			submitting = false;
		}
	}

	function step(field: 'sleep' | 'focus' | 'smoke', delta: number) {
		if (field === 'sleep')
			sleepHours = Math.max(0, Math.min(24, +(sleepHours + delta).toFixed(1)));
		else if (field === 'focus')
			focusHours = Math.max(0, Math.min(24, +(focusHours + delta).toFixed(1)));
		else
			smokeCount = Math.max(1, Math.min(50, smokeCount + delta));
	}
</script>

<div
	class="min-h-screen bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 transition-colors"
>
	<div class="mx-auto max-w-sm px-4 py-6">
		<!-- header -->
		<header class="mb-6 flex items-center justify-between">
			<span class="text-xs font-medium tracking-widest uppercase text-zinc-400 dark:text-zinc-500">
				Reality Check
			</span>
			<button
				onclick={toggleTheme}
				class="text-lg leading-none text-zinc-400 transition-colors hover:text-zinc-600 dark:text-zinc-500 dark:hover:text-zinc-300"
				aria-label="Toggle theme"
			>
				{theme.dark ? '☀' : '☽'}
			</button>
		</header>

		{#if loading}
			<div class="text-sm text-zinc-400">&nbsp;</div>
		{:else}
			<p class="mb-5 text-sm text-zinc-400 dark:text-zinc-500">{dateLabel}</p>

			<form
				onsubmit={(e) => {
					e.preventDefault();
					submit();
				}}
				class="flex flex-col gap-4"
			>
				<!-- smoked -->
				<div class="flex flex-col gap-1.5">
					<label class="field-label">Smoked?</label>
					<div class="seg-group">
						<button
							type="button"
							class="seg-btn {!smoked ? 'seg-active' : 'seg-inactive'}"
							onclick={() => {
								smoked = false;
								wasWorthIt = null;
							}}
						>No</button>
						<button
							type="button"
							class="seg-btn {smoked ? 'seg-active' : 'seg-inactive'}"
							onclick={() => (smoked = true)}
						>Yes</button>
					</div>
				</div>

				<!-- was it worth it + how many (shown together when smoked) -->
				{#if smoked}
					<div class="grid grid-cols-2 gap-3">
						<div class="flex flex-col gap-1.5">
							<label class="field-label">Worth it?</label>
							<div class="seg-group">
								<button
									type="button"
									class="seg-btn {wasWorthIt === false ? 'seg-active' : 'seg-inactive'}"
									onclick={() => (wasWorthIt = false)}
								>No</button>
								<button
									type="button"
									class="seg-btn {wasWorthIt === true ? 'seg-active' : 'seg-inactive'}"
									onclick={() => (wasWorthIt = true)}
								>Yes</button>
							</div>
						</div>
						<div class="flex flex-col gap-1.5">
							<label class="field-label">How many</label>
							<div class="stepper">
								<button type="button" class="stepper-btn" onclick={() => step('smoke', -1)}>−</button>
								<span class="w-12 text-center font-mono text-sm tabular-nums">{smokeCount}</span>
								<button type="button" class="stepper-btn" onclick={() => step('smoke', 1)}>+</button>
							</div>
						</div>
					</div>
				{/if}

				<!-- mood -->
				<div class="flex flex-col gap-1.5">
					<label class="field-label">
						Mood <span class="font-normal text-zinc-400 dark:text-zinc-500">{mood}/10</span>
					</label>
					<div class="grid grid-cols-10 gap-1">
						{#each Array.from({ length: 10 }, (_, i) => i + 1) as n}
							<button
								type="button"
								onclick={() => (mood = n)}
								class="h-9 rounded text-sm font-mono transition-all active:scale-95
								{mood === n
									? 'bg-zinc-900 dark:bg-zinc-100 text-zinc-50 dark:text-zinc-900'
									: 'bg-zinc-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400 hover:bg-zinc-200 dark:hover:bg-zinc-700'}"
							>{n}</button>
						{/each}
					</div>
				</div>

				<!-- sleep + focus -->
				<div class="grid grid-cols-2 gap-3">
					<div class="flex flex-col gap-1.5">
						<label class="field-label">Sleep</label>
						<div class="stepper">
							<button type="button" class="stepper-btn" onclick={() => step('sleep', -0.5)}>−</button>
							<span class="w-12 text-center font-mono text-sm tabular-nums">{sleepHours}h</span>
							<button type="button" class="stepper-btn" onclick={() => step('sleep', 0.5)}>+</button>
						</div>
					</div>
					<div class="flex flex-col gap-1.5">
						<label class="field-label">Focus</label>
						<div class="stepper">
							<button type="button" class="stepper-btn" onclick={() => step('focus', -0.5)}>−</button>
							<span class="w-12 text-center font-mono text-sm tabular-nums">{focusHours}h</span>
							<button type="button" class="stepper-btn" onclick={() => step('focus', 0.5)}>+</button>
						</div>
					</div>
				</div>

				<!-- social -->
				<div class="flex flex-col gap-1.5">
					<label class="field-label">Social</label>
					<div class="seg-group">
						{#each ['none', 'low', 'good'] as v}
							<button
								type="button"
								class="seg-btn capitalize {social === v ? 'seg-active' : 'seg-inactive'}"
								onclick={() => (social = v as typeof social)}
							>{v}</button>
						{/each}
					</div>
				</div>

				<!-- exercise -->
				<div class="flex flex-col gap-1.5">
					<label class="field-label">Exercise</label>
					<div class="seg-group">
						{#each ['none', 'light', 'solid'] as v}
							<button
								type="button"
								class="seg-btn capitalize {exercise === v ? 'seg-active' : 'seg-inactive'}"
								onclick={() => (exercise = v as typeof exercise)}
							>{v}</button>
						{/each}
					</div>
				</div>

				<!-- alcohol -->
				<div class="flex flex-col gap-1.5">
					<label class="field-label">Alcohol</label>
					<div class="seg-group">
						{#each ['none', 'light', 'heavy'] as v}
							<button
								type="button"
								class="seg-btn capitalize {alcohol === v ? 'seg-active' : 'seg-inactive'}"
								onclick={() => (alcohol = v as typeof alcohol)}
							>{v}</button>
						{/each}
					</div>
				</div>

				<!-- ate -->
				<div class="flex flex-col gap-1.5">
					<label class="field-label">Ate</label>
					<div class="seg-group">
						{#each ['poor', 'okay', 'good'] as v}
							<button
								type="button"
								class="seg-btn capitalize {ate === v ? 'seg-active' : 'seg-inactive'}"
								onclick={() => (ate = v as typeof ate)}
							>{v}</button>
						{/each}
					</div>
				</div>

				<!-- note -->
				<div class="flex flex-col gap-1.5">
					<label class="field-label">
						Note <span class="font-normal text-zinc-400 dark:text-zinc-600">(optional)</span>
					</label>
					<input
						type="text"
						bind:value={note}
						maxlength="500"
						placeholder="What actually happened today?"
						class="w-full rounded-lg border border-zinc-200 dark:border-zinc-800
							bg-white dark:bg-zinc-900 px-3 py-2.5 text-sm
							placeholder:text-zinc-400 dark:placeholder:text-zinc-600
							focus:outline-none focus:ring-1 focus:ring-zinc-400 dark:focus:ring-zinc-600
							transition-colors"
					/>
				</div>

				<!-- submit -->
				<button
					type="submit"
					disabled={submitting}
					class="mt-1 w-full rounded-lg bg-zinc-900 dark:bg-zinc-100
						text-zinc-50 dark:text-zinc-900 py-3 text-sm font-medium
						hover:bg-zinc-800 dark:hover:bg-zinc-200
						active:scale-[0.98] transition-all disabled:opacity-40"
				>
					{submitting ? 'Saving…' : mode === 'edit' ? 'Update Log' : 'Log Today'}
				</button>

				{#if mode === 'edit'}
					<p class="-mt-2 text-center text-xs text-zinc-400 dark:text-zinc-600">
						Already logged today — this will update your entry.
					</p>
				{/if}
			</form>

			<div class="mt-6 text-center">
				<a
					href="/week"
					class="text-xs text-zinc-400 dark:text-zinc-600 hover:text-zinc-600 dark:hover:text-zinc-400 transition-colors"
				>
					View this week →
				</a>
			</div>
		{/if}
	</div>
</div>

<style>
	:global(.field-label) {
		font-size: 0.75rem;
		font-weight: 500;
		letter-spacing: 0.05em;
		text-transform: uppercase;
		color: rgb(161 161 170);
	}
	:global(.dark .field-label) {
		color: rgb(113 113 122);
	}
	:global(.seg-group) {
		display: flex;
		border-radius: 0.5rem;
		overflow: hidden;
		border: 1px solid rgb(228 228 231);
	}
	:global(.dark .seg-group) {
		border-color: rgb(39 39 42);
	}
	:global(.seg-btn) {
		flex: 1;
		padding: 0.5rem 0;
		font-size: 0.875rem;
		text-align: center;
		transition: background-color 0.1s, color 0.1s;
		border-right: 1px solid rgb(228 228 231);
	}
	:global(.dark .seg-btn) {
		border-right-color: rgb(39 39 42);
	}
	:global(.seg-btn:last-child) {
		border-right: none;
	}
	:global(.seg-active) {
		background: rgb(24 24 27);
		color: rgb(250 250 250);
	}
	:global(.dark .seg-active) {
		background: rgb(250 250 250);
		color: rgb(24 24 27);
	}
	:global(.seg-inactive) {
		background: rgb(244 244 245);
		color: rgb(113 113 122);
	}
	:global(.dark .seg-inactive) {
		background: rgb(24 24 27);
		color: rgb(113 113 122);
	}
	:global(.stepper) {
		display: flex;
		align-items: center;
		justify-content: space-between;
		border: 1px solid rgb(228 228 231);
		border-radius: 0.5rem;
		overflow: hidden;
		background: rgb(244 244 245);
	}
	:global(.dark .stepper) {
		border-color: rgb(39 39 42);
		background: rgb(24 24 27);
	}
	:global(.stepper-btn) {
		padding: 0.5rem 0.75rem;
		font-size: 1rem;
		color: rgb(113 113 122);
		transition: background-color 0.1s;
	}
	:global(.stepper-btn:hover) {
		background: rgb(228 228 231);
	}
	:global(.dark .stepper-btn:hover) {
		background: rgb(39 39 42);
	}
</style>
