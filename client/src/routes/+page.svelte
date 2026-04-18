<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { getToday, saveLog, patchSleep } from '$lib/api';
	import { theme, toggleTheme } from '$lib/theme.svelte';

	let loading = $state(true);
	let submitting = $state(false);
	let mode = $state<'new' | 'edit'>('new');

	let smoked = $state(false);
	let wasWorthIt = $state<boolean | null>(null);
	let smokeCount = $state(1);
	let mood = $state(5);
	let focusHours = $state(3);
	let pendingSleepDate = $state<string | null>(null);
	let nightSleep = $state(7);
	let sleepSubmitting = $state(false);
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
		const { log, mode: m, pendingSleepDate: psd } = await getToday();
		if (log) {
			smoked = log.smoked;
			wasWorthIt = log.wasWorthIt;
			smokeCount = log.smokeCount ?? 1;
			mood = log.mood;
			focusHours = log.focusHours;
			social = log.social;
			exercise = log.exercise;
			alcohol = log.alcohol;
			ate = log.ate;
			note = log.note ?? '';
		}
		pendingSleepDate = psd;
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

	function step(field: 'focus' | 'smoke', delta: number) {
		if (field === 'focus')
			focusHours = Math.max(0, Math.min(24, +(focusHours + delta).toFixed(1)));
		else
			smokeCount = Math.max(1, Math.min(50, smokeCount + delta));
	}

	async function submitSleep() {
		if (!pendingSleepDate) return;
		sleepSubmitting = true;
		try {
			await patchSleep(pendingSleepDate, nightSleep);
			pendingSleepDate = null;
		} finally {
			sleepSubmitting = false;
		}
	}
</script>

<div
	class="min-h-screen bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 transition-colors"
>
	<div class="mx-auto max-w-sm px-4 py-3">
		<!-- header -->
		<header class="mb-3 flex items-center justify-between">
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
			<p class="mb-2 text-sm text-zinc-400 dark:text-zinc-500">{dateLabel}</p>

			{#if pendingSleepDate}
				<div class="mb-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-3 flex flex-col gap-2">
					<p class="field-label">Last night's sleep</p>
					<div class="flex items-center gap-2">
						<div class="stepper flex-1">
							<button type="button" class="stepper-btn" onclick={() => (nightSleep = Math.max(0, +(nightSleep - 0.5).toFixed(1)))}>−</button>
							<span class="w-12 text-center font-mono text-sm tabular-nums">{nightSleep}h</span>
							<button type="button" class="stepper-btn" onclick={() => (nightSleep = Math.min(24, +(nightSleep + 0.5).toFixed(1)))}>+</button>
						</div>
						<button
							type="button"
							disabled={sleepSubmitting}
							onclick={submitSleep}
							class="rounded-lg bg-zinc-900 dark:bg-zinc-100 text-zinc-50 dark:text-zinc-900 px-3 py-2 text-sm disabled:opacity-40"
						>Log it</button>
					</div>
				</div>
			{/if}

			<form
				onsubmit={(e) => {
					e.preventDefault();
					submit();
				}}
				class="flex flex-col gap-2.5"
			>
				<!-- smoked -->
				<div class="flex flex-col gap-1">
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
					<div class="grid grid-cols-2 gap-2.5">
						<div class="flex flex-col gap-1">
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
						<div class="flex flex-col gap-1">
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
				<div class="flex flex-col gap-1">
					<label class="field-label">
						Mood <span class="font-normal text-zinc-400 dark:text-zinc-500">{mood}/10</span>
					</label>
					<div class="grid grid-cols-10 gap-1">
						{#each Array.from({ length: 10 }, (_, i) => i + 1) as n}
							<button
								type="button"
								onclick={() => (mood = n)}
								class="h-8 rounded text-sm font-mono transition-all active:scale-95
								{mood === n
									? 'bg-zinc-900 dark:bg-zinc-100 text-zinc-50 dark:text-zinc-900'
									: 'bg-zinc-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400 hover:bg-zinc-200 dark:hover:bg-zinc-700'}"
							>{n}</button>
						{/each}
					</div>
				</div>

				<!-- focus -->
				<div class="flex flex-col gap-1">
					<label class="field-label">Focus</label>
					<div class="stepper">
						<button type="button" class="stepper-btn" onclick={() => step('focus', -0.5)}>−</button>
						<span class="w-12 text-center font-mono text-sm tabular-nums">{focusHours}h</span>
						<button type="button" class="stepper-btn" onclick={() => step('focus', 0.5)}>+</button>
					</div>
				</div>

				<!-- social + exercise -->
				<div class="grid grid-cols-2 gap-2.5">
					<div class="flex flex-col gap-1">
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
					<div class="flex flex-col gap-1">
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
				</div>

				<!-- alcohol + ate -->
				<div class="grid grid-cols-2 gap-2.5">
					<div class="flex flex-col gap-1">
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
					<div class="flex flex-col gap-1">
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
				</div>

				<!-- note -->
				<div class="flex flex-col gap-1">
					<label class="field-label">
						Note <span class="font-normal text-zinc-400 dark:text-zinc-600">(optional)</span>
					</label>
					<input
						type="text"
						bind:value={note}
						maxlength="500"
						placeholder="What actually happened today?"
						class="w-full rounded-lg border border-zinc-200 dark:border-zinc-800
							bg-white dark:bg-zinc-900 px-3 py-2 text-sm
							placeholder:text-zinc-400 dark:placeholder:text-zinc-600
							focus:outline-none focus:ring-1 focus:ring-zinc-400 dark:focus:ring-zinc-600
							transition-colors"
					/>
				</div>

				<!-- submit -->
				<button
					type="submit"
					disabled={submitting}
					class="w-full rounded-lg bg-zinc-900 dark:bg-zinc-100
						text-zinc-50 dark:text-zinc-900 py-2.5 text-sm font-medium
						hover:bg-zinc-800 dark:hover:bg-zinc-200
						active:scale-[0.98] transition-all disabled:opacity-40"
				>
					{submitting ? 'Saving…' : mode === 'edit' ? 'Update Log' : 'Log Today'}
				</button>

				{#if mode === 'edit'}
					<p class="-mt-1.5 text-center text-xs text-zinc-400 dark:text-zinc-600">
						Already logged today — this will update your entry.
					</p>
				{/if}
			</form>

			<div class="mt-4 flex items-center justify-center gap-4">
				<a
					href="/week"
					class="text-xs text-zinc-400 dark:text-zinc-600 hover:text-zinc-600 dark:hover:text-zinc-400 transition-colors"
				>
					This week →
				</a>
				<span class="text-zinc-300 dark:text-zinc-700">·</span>
				<a
					href="/trigger"
					class="text-xs text-zinc-400 dark:text-zinc-600 hover:text-zinc-600 dark:hover:text-zinc-400 transition-colors"
				>
					Log urge →
				</a>
				<span class="text-zinc-300 dark:text-zinc-700">·</span>
				<a
					href="/mirror"
					class="text-xs text-zinc-400 dark:text-zinc-600 hover:text-zinc-600 dark:hover:text-zinc-400 transition-colors"
				>
					Mirror →
				</a>
			</div>
		{/if}
	</div>
</div>

