import { writable, derived } from 'svelte/store';
import { browser } from '$app/environment';
import { createSupabaseBrowserClient } from '$lib/supabase';

export type SubscriptionStatus = 'free' | 'active' | 'past_due' | 'canceled';
export type SubscriptionPlan = 'monthly' | 'annual' | null;

export interface SubscriptionState {
	status: SubscriptionStatus;
	plan: SubscriptionPlan;
	planEnds: Date | null;
	isLoading: boolean;
	accountAgeDays: number | null;
}

const CACHE_KEY = 'boiler_subscription';
const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour

interface CacheEntry {
	status: SubscriptionStatus;
	plan: SubscriptionPlan;
	planEnds: string | null;
	cachedAt: number;
}

function readCache(userId: string): CacheEntry | null {
	if (!browser) return null;
	try {
		const raw = localStorage.getItem(`${CACHE_KEY}_${userId}`);
		if (!raw) return null;
		const entry = JSON.parse(raw) as CacheEntry;
		if (Date.now() - entry.cachedAt > CACHE_TTL_MS) {
			localStorage.removeItem(`${CACHE_KEY}_${userId}`);
			return null;
		}
		return entry;
	} catch {
		return null;
	}
}

function writeCache(userId: string, entry: Omit<CacheEntry, 'cachedAt'>) {
	if (!browser) return;
	try {
		localStorage.setItem(
			`${CACHE_KEY}_${userId}`,
			JSON.stringify({ ...entry, cachedAt: Date.now() })
		);
	} catch {}
}

export function clearSubscriptionCache(userId: string) {
	if (!browser) return;
	try {
		localStorage.removeItem(`${CACHE_KEY}_${userId}`);
	} catch {}
}

const initialState: SubscriptionState = {
	status: 'free',
	plan: null,
	planEnds: null,
	isLoading: true,
	accountAgeDays: null
};

function createSubscriptionStore() {
	const { subscribe, set } = writable<SubscriptionState>(initialState);

	async function load() {
		if (!browser) return;

		// Check for demo mode
		const params = new URLSearchParams(window.location.search);
		if (params.get('demo') === 'true') {
			set({
				status: 'active',
				plan: 'annual',
				planEnds: null,
				isLoading: false,
				accountAgeDays: 14
			});
			return;
		}

		const supabase = createSupabaseBrowserClient();
		const { data: { user } } = await supabase.auth.getUser();

		if (!user) {
			set({ ...initialState, isLoading: false });
			return;
		}

		const ageDays = user.created_at
			? Math.floor((Date.now() - new Date(user.created_at).getTime()) / (1000 * 60 * 60 * 24))
			: null;

		// Try cache first
		const cached = readCache(user.id);
		if (cached) {
			set({
				status: cached.status,
				plan: cached.plan,
				planEnds: cached.planEnds ? new Date(cached.planEnds) : null,
				isLoading: false,
				accountAgeDays: ageDays
			});
			return;
		}

		// Fetch from Supabase
		const { data, error } = await supabase
			.from('subscriptions')
			.select('status, plan, current_period_end')
			.eq('user_id', user.id)
			.maybeSingle();

		if (error || !data) {
			set({ ...initialState, isLoading: false, accountAgeDays: ageDays });
			return;
		}

		const status = (data.status ?? 'free') as SubscriptionStatus;
		const plan = (data.plan ?? null) as SubscriptionPlan;
		const planEnds = data.current_period_end ? new Date(data.current_period_end) : null;

		writeCache(user.id, {
			status,
			plan,
			planEnds: planEnds ? planEnds.toISOString() : null
		});

		set({
			status,
			plan,
			planEnds,
			isLoading: false,
			accountAgeDays: ageDays
		});
	}

	return {
		subscribe,
		load,
		reset: () => set(initialState)
	};
}

export const subscription = createSubscriptionStore();

// Derived stores for convenience
export const isPro = derived(subscription, ($sub) => $sub.status === 'active');
export const isLoading = derived(subscription, ($sub) => $sub.isLoading);
