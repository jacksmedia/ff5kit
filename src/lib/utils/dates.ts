/**
 * Parses a Supabase timestamp string as UTC.
 */
export function parseDate(ts: string): Date {
	const hasTimezone = ts.endsWith('Z') || /[+-]\d{2}:?\d{2}$/.test(ts);
	return new Date(hasTimezone ? ts : ts + 'Z');
}

/**
 * Format a date as a relative string.
 */
export function timeAgo(date: Date): string {
	const now = new Date();
	const diffMs = now.getTime() - date.getTime();
	const diffSec = Math.floor(diffMs / 1000);
	const diffMin = Math.floor(diffSec / 60);
	const diffHr = Math.floor(diffMin / 60);
	const diffDay = Math.floor(diffHr / 24);

	if (diffSec < 60) return 'just now';
	if (diffMin < 60) return `${diffMin}m ago`;
	if (diffHr < 24) return `${diffHr}h ago`;
	if (diffDay === 1) return 'yesterday';
	if (diffDay < 7) return `${diffDay} days ago`;
	return date.toLocaleDateString();
}
