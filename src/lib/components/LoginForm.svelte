<script lang="ts">
	import { goto } from '$app/navigation';
	import { createSupabaseBrowserClient } from '$lib/supabase';
	import { onMount } from 'svelte';
	import Modal from './ui/Modal.svelte';

	let isCheckingAuth = $state(true);
	let isSignUp = $state(false);
	let email = $state('');
	let password = $state('');
	let loading = $state(false);
	let error = $state('');
	let success = $state('');
	let showResetModal = $state(false);
	let resetEmail = $state('');
	let resetLoading = $state(false);
	let resetMessage = $state('');

	const supabase = createSupabaseBrowserClient();

	onMount(async () => {
		const { data: { user } } = await supabase.auth.getUser();
		if (user) {
			goto('/dashboard');
			return;
		}
		isCheckingAuth = false;

		const params = new URLSearchParams(window.location.search);
		if (params.get('error') === 'auth_failed') {
			error = 'Sign-in failed. Please try again.';
		}
	});

	async function handleEmailAuth(e: Event) {
		e.preventDefault();
		loading = true;
		error = '';

		try {
			if (isSignUp) {
				const { error: err } = await supabase.auth.signUp({ email, password });
				if (err) throw err;
				success = 'Check your email for a confirmation link.';
			} else {
				const { error: err } = await supabase.auth.signInWithPassword({ email, password });
				if (err) throw err;
				goto('/dashboard');
			}
		} catch (err) {
			error = err instanceof Error ? err.message : 'An error occurred';
		} finally {
			loading = false;
		}
	}

	async function handleResetPassword(e: Event) {
		e.preventDefault();
		resetLoading = true;
		resetMessage = '';

		try {
			const { error: err } = await supabase.auth.resetPasswordForEmail(resetEmail, {
				redirectTo: `${window.location.origin}/dashboard`
			});
			if (err) throw err;
			resetMessage = 'Check your email for your login link.';
			setTimeout(() => {
				showResetModal = false;
				resetEmail = '';
				resetMessage = '';
			}, 3000);
		} catch {
			resetMessage = 'Check your email for your login link.';
		} finally {
			resetLoading = false;
		}
	}
</script>

{#if isCheckingAuth}
	<div class="bg-white dark:bg-stone-900 rounded-xl shadow-lg p-8 min-h-[380px] flex items-center justify-center" aria-busy="true">
		<div class="w-8 h-8 border-2 border-stone-200 dark:border-stone-700 border-t-emerald-600 dark:border-t-emerald-400 rounded-full animate-spin"></div>
	</div>
{:else}
	<div class="bg-white dark:bg-stone-900 rounded-xl shadow-lg p-8">
		<h2 class="text-2xl font-bold text-center dark:text-stone-50 mb-6">
			{isSignUp ? 'Create Account' : 'Welcome Back'}
		</h2>

		{#if error}
			<div role="alert" class="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg mb-4">
				{error}
			</div>
		{/if}

		{#if success}
			<div class="bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800/40 text-emerald-700 dark:text-emerald-300 px-4 py-3 rounded-xl mb-4 text-sm">
				{success}
			</div>
		{/if}

		<form onsubmit={handleEmailAuth} class="space-y-4">
			<div>
				<label for="email-input" class="block text-sm font-medium text-stone-700 dark:text-stone-300 mb-2">
					Email
				</label>
				<input
					id="email-input"
					type="email"
					bind:value={email}
					required
					class="w-full px-4 py-3 border border-stone-300 dark:border-stone-700 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:border-transparent outline-none transition bg-white dark:bg-stone-800 text-stone-800 dark:text-stone-50 placeholder:text-stone-400 dark:placeholder:text-stone-500"
					placeholder="you@example.com"
				/>
			</div>

			<div>
				<label for="password-input" class="block text-sm font-medium text-stone-700 dark:text-stone-300 mb-2">
					Password
				</label>
				<input
					id="password-input"
					type="password"
					bind:value={password}
					required
					minlength={6}
					class="w-full px-4 py-3 border border-stone-300 dark:border-stone-700 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:border-transparent outline-none transition bg-white dark:bg-stone-800 text-stone-800 dark:text-stone-50 placeholder:text-stone-400 dark:placeholder:text-stone-500"
					placeholder="••••••••"
				/>
			</div>

			<button
				type="submit"
				disabled={loading}
				class="w-full bg-gradient-to-r from-emerald-500 to-emerald-700 text-white font-semibold py-3 rounded-xl hover:from-emerald-600 hover:to-emerald-800 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
			>
				{loading ? 'Loading...' : isSignUp ? 'Sign Up' : 'Sign In'}
			</button>
		</form>

		{#if !isSignUp}
			<div class="mt-4">
				<div class="relative mb-4">
					<div class="absolute inset-0 flex items-center">
						<div class="w-full border-t border-stone-200 dark:border-stone-700"></div>
					</div>
					<div class="relative flex justify-center text-sm">
						<span class="px-4 bg-white dark:bg-stone-900 text-stone-400 dark:text-stone-500">or</span>
					</div>
				</div>
				<button
					type="button"
					onclick={() => showResetModal = true}
					class="w-full py-3 px-4 rounded-xl text-sm font-medium bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/40 hover:bg-emerald-100 dark:hover:bg-emerald-900/30 transition-colors flex items-center justify-center gap-2"
				>
					<svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
						<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
					</svg>
					Email me a login link
				</button>
			</div>
		{/if}

		<div class="mt-6 text-center">
			<button
				onclick={() => isSignUp = !isSignUp}
				class="text-emerald-600 hover:text-emerald-700 dark:text-emerald-400 dark:hover:text-emerald-300 text-sm font-medium transition-colors"
			>
				{isSignUp ? 'Already have an account? Sign in' : "Don't have an account? Sign up"}
			</button>
		</div>
	</div>

	<Modal open={showResetModal} onclose={() => showResetModal = false}>
		<div class="p-6">
			<div class="flex items-center justify-between mb-4">
				<h3 class="text-lg font-semibold text-stone-800 dark:text-stone-50">
					Sign in with Email
				</h3>
				<button
					onclick={() => showResetModal = false}
					class="text-stone-400 hover:text-stone-600 dark:hover:text-stone-300 transition-colors"
				>
					<svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
						<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
					</svg>
				</button>
			</div>

			<p class="text-sm text-stone-600 dark:text-stone-400 mb-4">
				We'll send you a link to sign in instantly — no password needed.
			</p>

			{#if resetMessage}
				<div class="bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800/40 text-emerald-700 dark:text-emerald-300 px-4 py-3 rounded-xl mb-4 text-sm">
					{resetMessage}
				</div>
			{/if}

			<form onsubmit={handleResetPassword} class="space-y-4">
				<div>
					<label for="reset-email" class="block text-sm font-medium text-stone-700 dark:text-stone-300 mb-2">
						Email
					</label>
					<input
						id="reset-email"
						type="email"
						bind:value={resetEmail}
						required
						class="w-full px-4 py-3 border border-stone-300 dark:border-stone-700 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:border-transparent outline-none transition bg-white dark:bg-stone-800 text-stone-800 dark:text-stone-50 placeholder:text-stone-400 dark:placeholder:text-stone-500"
						placeholder="you@example.com"
					/>
				</div>

				<button
					type="submit"
					disabled={resetLoading}
					class="w-full bg-gradient-to-r from-emerald-500 to-emerald-700 text-white font-semibold py-3 rounded-xl hover:from-emerald-600 hover:to-emerald-800 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
				>
					{resetLoading ? 'Sending...' : 'Send Login Link'}
				</button>
			</form>
		</div>
	</Modal>
{/if}
