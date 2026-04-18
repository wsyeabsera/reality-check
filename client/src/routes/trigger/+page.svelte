<script lang="ts">
	import { goto } from '$app/navigation';
	import { logTrigger } from '$lib/api';
	import { theme, toggleTheme } from '$lib/theme.svelte';

	let triggerType = $state<'bored' | 'stressed' | 'alone' | 'habit' | null>(null);
	let didSmoke = $state<boolean | null>(null);
	let note = $state('');
	let submitting = $state(false);
	let done = $state(false);

	async function submit() {
		if (!triggerType) return;
		submitting = true;
		try {
			await logTrigger({
				triggerType,
				didSmoke,
				note: note.trim() || null,
			});
			done = true;
			setTimeout(() => goto('/'), 1200);
		} finally {
			submitting = false;
		}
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

		{#if done}
			<div class="py-16 text-center">
				<p class="text-sm text-zinc-500 dark:text-zinc-400">Logged.</p>
			</div>
		{:else}
			<p class="mb-6 text-xs font-medium tracking-widest uppercase text-zinc-400 dark:text-zinc-500">
				Log Urge
			</p>

			<form
				onsubmit={(e) => { e.preventDefault(); submit(); }}
				class="flex flex-col gap-4"
			>
				<!-- trigger type -->
				<div class="flex flex-col gap-1.5">
					<label class="field-label">What triggered it?</label>
					<div class="seg-group">
						{#each ['bored', 'stressed', 'alone', 'habit'] as v}
							<button
								type="button"
								class="seg-btn capitalize {triggerType === v ? 'seg-active' : 'seg-inactive'}"
								onclick={() => (triggerType = v as typeof triggerType)}
							>{v}</button>
						{/each}
					</div>
				</div>

				<!-- did you smoke -->
				<div class="flex flex-col gap-1.5">
					<label class="field-label">Did you smoke? <span class="font-normal text-zinc-400 dark:text-zinc-600 normal-case">(optional — fill in after)</span></label>
					<div class="seg-group">
						<button
							type="button"
							class="seg-btn {didSmoke === null ? 'seg-active' : 'seg-inactive'}"
							onclick={() => (didSmoke = null)}
						>—</button>
						<button
							type="button"
							class="seg-btn {didSmoke === false ? 'seg-active' : 'seg-inactive'}"
							onclick={() => (didSmoke = false)}
						>No</button>
						<button
							type="button"
							class="seg-btn {didSmoke === true ? 'seg-active' : 'seg-inactive'}"
							onclick={() => (didSmoke = true)}
						>Yes</button>
					</div>
				</div>

				<!-- note -->
				<div class="flex flex-col gap-1.5">
					<label class="field-label">Note <span class="font-normal text-zinc-400 dark:text-zinc-600 normal-case">(optional)</span></label>
					<input
						type="text"
						bind:value={note}
						maxlength="500"
						placeholder="What was happening?"
						class="w-full rounded-lg border border-zinc-200 dark:border-zinc-800
							bg-white dark:bg-zinc-900 px-3 py-2.5 text-sm
							placeholder:text-zinc-400 dark:placeholder:text-zinc-600
							focus:outline-none focus:ring-1 focus:ring-zinc-400 dark:focus:ring-zinc-600
							transition-colors"
					/>
				</div>

				<button
					type="submit"
					disabled={!triggerType || submitting}
					class="mt-1 w-full rounded-lg bg-zinc-900 dark:bg-zinc-100
						text-zinc-50 dark:text-zinc-900 py-3 text-sm font-medium
						hover:bg-zinc-800 dark:hover:bg-zinc-200
						active:scale-[0.98] transition-all disabled:opacity-40"
				>
					{submitting ? 'Saving…' : 'Log it'}
				</button>
			</form>
		{/if}
	</div>
</div>
