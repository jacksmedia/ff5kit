interface RateLimitEntry {
	count: number;
	resetAt: number;
}

const store = new Map<string, RateLimitEntry>();

const CLEANUP_INTERVAL = 60_000;
let lastCleanup = Date.now();

function cleanup() {
	const now = Date.now();
	if (now - lastCleanup < CLEANUP_INTERVAL) return;
	lastCleanup = now;
	for (const [key, entry] of store) {
		if (now > entry.resetAt) store.delete(key);
	}
}

/**
 * Simple sliding-window rate limiter.
 * In-memory only — swap for Redis/KV in production.
 */
export function rateLimit(
	key: string,
	limit: number,
	windowMs: number
): { success: true } | { success: false; retryAfter: number } {
	cleanup();

	const now = Date.now();
	const entry = store.get(key);

	if (!entry || now > entry.resetAt) {
		store.set(key, { count: 1, resetAt: now + windowMs });
		return { success: true };
	}

	if (entry.count < limit) {
		entry.count++;
		return { success: true };
	}

	return {
		success: false,
		retryAfter: Math.ceil((entry.resetAt - now) / 1000)
	};
}
