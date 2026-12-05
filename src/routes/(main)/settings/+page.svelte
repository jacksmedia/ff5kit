<script lang="ts">
	import { goto } from '$app/navigation';
	import { createSupabaseBrowserClient } from '$lib/supabase';
	import { subscription, isPro, clearSubscriptionCache } from '$lib/stores/subscription';
	import { theme } from '$lib/stores/theme';
	import Button from '$lib/components/ui/Button.svelte';

	let { data } = $props();

	let portalLoading = $state(false);

	const supabase = createSupabaseBrowserClient();

	async function handleSignOut() {
		if (data.user?.id) clearSubscriptionCache(data.user.id);
		await supabase.auth.signOut();
		goto('/');
	}

	async function openBillingPortal() {
		portalLoading = true;
		try {
			const res = await fetch('/api/stripe/portal', { method: 'POST' });
			const data = await res.json();
			if (data.url) {
				window.location.href = data.url;
			}
		} catch (error) {
			console.error('Failed to open billing portal:', error);
		} finally {
			portalLoading = false;
		}
	}
</script>

<svelte:head>
	<title>Settings — [Boiler]</title>
</svelte:head>

<div class="min-h-screen bg-gradient-to-br from-stone-50 via-white to-stone-50 dark:from-stone-950 dark:via-stone-900 dark:to-stone-950 pb-16">
	<div class="max-w-md mx-auto px-4 pt-6">
		<h1 class="text-2xl font-bold text-stone-800 dark:text-stone-50 mb-6">Settings</h1>

		<!-- Account Section -->
		<section class="bg-white/90 dark:bg-stone-900/90 backdrop-blur rounded-2xl border border-stone-100 dark:border-stone-800 shadow-md p-5 mb-4">
			<h2 class="text-sm font-semibold text-stone-500 dark:text-stone-400 uppercase tracking-wider mb-3">
				Account
			</h2>
			<p class="text-stone-800 dark:text-stone-50 font-medium">
				{data.user?.email}
			</p>
		</section>

		<!-- Subscription Section -->
		<section class="bg-white/90 dark:bg-stone-900/90 backdrop-blur rounded-2xl border border-stone-100 dark:border-stone-800 shadow-md p-5 mb-4">
			<h2 class="text-sm font-semibold text-stone-500 dark:text-stone-400 uppercase tracking-wider mb-3">
				Subscription
			</h2>
			{#if $isPro}
				<div class="space-y-3">
					<div class="flex items-center justify-between">
						<span class="text-stone-600 dark:text-stone-300">Plan</span>
						<span class="text-emerald-600 dark:text-emerald-400 font-medium capitalize">
							Pro ({$subscription.plan})
						</span>
					</div>
					{#if $subscription.planEnds}
						<div class="flex items-center justify-between text-sm">
							<span class="text-stone-500 dark:text-stone-400">Renews</span>
							<span class="text-stone-600 dark:text-stone-300">
								{$subscription.planEnds.toLocaleDateString()}
							</span>
						</div>
					{/if}
					<Button
						variant="secondary"
						fullWidth
						onclick={openBillingPortal}
						disabled={portalLoading}
					>
						{portalLoading ? 'Loading...' : 'Manage Subscription'}
					</Button>
				</div>
			{:else}
				<div class="space-y-3">
					<p class="text-stone-600 dark:text-stone-300">Free plan</p>
					<Button
						variant="primary"
						fullWidth
						onclick={() => goto('/upgrade')}
					>
						Upgrade to Pro
					</Button>
				</div>
			{/if}
		</section>

		<!-- Appearance Section -->
		<section class="bg-white/90 dark:bg-stone-900/90 backdrop-blur rounded-2xl border border-stone-100 dark:border-stone-800 shadow-md p-5 mb-4">
			<h2 class="text-sm font-semibold text-stone-500 dark:text-stone-400 uppercase tracking-wider mb-3">
				Appearance
			</h2>
			<div class="flex items-center justify-between">
				<span class="text-stone-600 dark:text-stone-300">Theme</span>
				<button
					onclick={() => theme.toggle()}
					class="px-3 py-1.5 rounded-lg bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 text-sm font-medium hover:bg-stone-200 dark:hover:bg-stone-700 transition-colors"
				>
					{$theme === 'light' ? '☀️ Light' : '🌙 Dark'}
				</button>
			</div>
		</section>

		<!-- Sign Out -->
		<Button
			variant="ghost"
			fullWidth
			onclick={handleSignOut}
			class="text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20"
		>
			Sign Out
		</Button>
	</div>
</div>
