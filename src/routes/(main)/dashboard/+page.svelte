<script lang="ts">
	import { subscription, isPro } from '$lib/stores/subscription';
	import { page } from '$app/stores';

	let { data } = $props();

	let daysRemaining = $derived.by(() => {
		const ageDays = $subscription.accountAgeDays;
		if (ageDays === null) return null;
		return Math.max(0, 7 - ageDays);
	});

	let isDemo = $derived($page.url.searchParams.get('demo') === 'true');
</script>

<svelte:head>
	<title>Dashboard — [Boiler]</title>
</svelte:head>

<div class="min-h-screen bg-gradient-to-br from-stone-50 via-white to-stone-50 dark:from-stone-950 dark:via-stone-900 dark:to-stone-950 pb-16">
	<div class="max-w-2xl mx-auto px-4 pt-6">
		<!-- Welcome header -->
		<div class="mb-8">
			<h1 class="text-2xl font-bold text-stone-800 dark:text-stone-50">
				Welcome back{data.user?.email ? `, ${data.user.email.split('@')[0]}` : ''}
			</h1>
			<p class="text-stone-500 dark:text-stone-400 text-sm mt-1">
				{#if $isPro}
					<span class="text-emerald-600 dark:text-emerald-400 font-medium">Pro account</span>
				{:else if daysRemaining !== null && daysRemaining > 0}
					{daysRemaining} days left in your free trial
				{:else}
					Free account
				{/if}
			</p>
		</div>

		<!-- Main content area -->
		<div class="bg-white/90 dark:bg-stone-900/90 backdrop-blur rounded-2xl border border-stone-100 dark:border-stone-800 shadow-md p-6">
			<h2 class="text-lg font-semibold text-stone-800 dark:text-stone-50 mb-4">
				Dashboard
			</h2>
			<p class="text-stone-600 dark:text-stone-400 text-sm">
				This is your dashboard. Replace this content with your app's main functionality.
			</p>

			<div class="mt-6 p-4 bg-stone-50 dark:bg-stone-800 rounded-xl">
				<p class="text-xs text-stone-500 dark:text-stone-400 font-mono">
					Demo mode: {isDemo ? 'ON' : 'OFF'}<br />
					Add ?demo=true to URL to test demo mode
				</p>
			</div>
		</div>
	</div>
</div>
