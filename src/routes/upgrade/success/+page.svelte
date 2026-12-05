<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/stores';
	import { createSupabaseBrowserClient } from '$lib/supabase';
	import { clearSubscriptionCache } from '$lib/stores/subscription';
	import { onMount } from 'svelte';

	let status = $state<'loading' | 'success' | 'error'>('loading');
	const sessionId = $page.url.searchParams.get('session_id');

	onMount(async () => {
		if (!sessionId) {
			status = 'error';
			return;
		}

		const supabase = createSupabaseBrowserClient();
		const { data: { user } } = await supabase.auth.getUser();
		if (user) {
			clearSubscriptionCache(user.id);
		}
		status = 'success';

		setTimeout(() => {
			goto('/dashboard');
		}, 3000);
	});
</script>

<svelte:head>
	<title>Welcome to Pro — [Boiler]</title>
</svelte:head>

<div class="min-h-screen bg-gradient-to-br from-stone-50 via-white to-stone-50 dark:from-stone-950 dark:via-stone-900 dark:to-stone-950 flex items-center justify-center px-4">
	{#if status === 'loading'}
		<div class="w-8 h-8 border-2 border-stone-200 dark:border-stone-700 border-t-emerald-600 dark:border-t-emerald-400 rounded-full animate-spin"></div>
	{:else if status === 'error'}
		<div class="text-center">
			<p class="text-stone-600 dark:text-stone-400 mb-4">Something went wrong.</p>
			<a href="/dashboard" class="text-emerald-600 dark:text-emerald-400 font-medium">
				Return to Dashboard
			</a>
		</div>
	{:else}
		<div class="text-center max-w-md">
			<div class="w-16 h-16 mx-auto mb-6 rounded-2xl bg-gradient-to-br from-emerald-400 to-emerald-600 flex items-center justify-center shadow-lg shadow-emerald-200/50 dark:shadow-emerald-900/30">
				<svg class="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
					<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7" />
				</svg>
			</div>

			<h1 class="text-2xl font-bold text-stone-800 dark:text-stone-50 mb-2">
				Welcome to [Boiler] Pro!
			</h1>
			<p class="text-stone-500 dark:text-stone-400 mb-6">
				Your subscription is now active. Enjoy all the premium features.
			</p>

			<a
				href="/dashboard"
				class="inline-block px-6 py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-emerald-700 text-white font-semibold shadow-sm hover:opacity-90 transition-opacity"
			>
				Go to Dashboard
			</a>

			<p class="text-xs text-stone-400 dark:text-stone-500 mt-4">
				Redirecting automatically...
			</p>
		</div>
	{/if}
</div>
