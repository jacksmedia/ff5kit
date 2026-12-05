<script lang="ts">
	import type { Snippet } from 'svelte';
	import { subscription, isPro, isLoading } from '$lib/stores/subscription';

	interface Props {
		featureName: string;
		triggerCopy?: string;
		children: Snippet;
	}

	let { featureName, triggerCopy, children }: Props = $props();

	const GRACE_PERIOD_DAYS = 7;

	let showContent = $derived.by(() => {
		if ($isLoading) return false;
		if ($isPro) return true;
		const ageDays = $subscription.accountAgeDays;
		if (ageDays !== null && ageDays < GRACE_PERIOD_DAYS) return true;
		return false;
	});
</script>

{#if $isLoading}
	<div class="opacity-0 pointer-events-none">
		{@render children()}
	</div>
{:else if showContent}
	{@render children()}
{:else}
	<div class="relative">
		<!-- Blurred preview -->
		<div
			aria-hidden="true"
			class="select-none pointer-events-none"
			style="filter: blur(6px); opacity: 0.35;"
		>
			{@render children()}
		</div>

		<!-- Fade overlay -->
		<div
			aria-hidden="true"
			class="absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-stone-50/0 to-stone-50 dark:from-stone-950/0 dark:to-stone-950 pointer-events-none"
		></div>

		<!-- Upgrade prompt -->
		<div class="absolute inset-x-0 top-8 flex justify-center px-4">
			<div class="w-full max-w-sm bg-white/90 dark:bg-stone-900/90 backdrop-blur-sm rounded-2xl border border-stone-100 dark:border-stone-800 shadow-md px-6 py-5 text-center">
				<!-- Lock icon -->
				<div class="w-10 h-10 mx-auto mb-3 rounded-xl bg-gradient-to-br from-emerald-400 to-emerald-600 flex items-center justify-center shadow-sm shadow-emerald-200/50 dark:shadow-emerald-900/30">
					<svg class="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-linecap="round" stroke-linejoin="round" stroke-width="2">
						<rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
						<path d="M7 11V7a5 5 0 0110 0v4" />
					</svg>
				</div>

				<p class="text-sm font-medium text-stone-800 dark:text-stone-50 leading-snug mb-1">
					{triggerCopy ?? `${featureName} is part of [Boiler] Pro.`}
				</p>
				<p class="text-xs text-stone-400 dark:text-stone-500 mb-4">
					Your data is saved. Unlock it anytime.
				</p>

				<a
					href="/upgrade"
					class="block w-full py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-emerald-700 text-white text-sm font-semibold shadow-sm hover:opacity-90 transition-opacity active:scale-[0.98]"
				>
					See [Boiler] Pro — $29.99/year
				</a>

				<p class="text-sm text-stone-300 dark:text-stone-600 mt-2.5">
					Or $3.99/month · Cancel anytime
				</p>
			</div>
		</div>

		<div class="h-56"></div>
	</div>
{/if}
