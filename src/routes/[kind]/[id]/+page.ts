import { error } from '@sveltejs/kit';
import { KINDS, type Kind } from '$lib/entities.ts';
import type { PageLoad } from './$types';

// Entity pages depend on the ROM open in this tab, so they're rendered in the browser only.
export const prerender = false;

export const load: PageLoad = ({ params }) => {
	if (!(KINDS as readonly string[]).includes(params.kind) || !/^\d+$/.test(params.id)) error(404, 'Not a page');
	return { ref: { kind: params.kind as Kind, id: Number(params.id) } };
};
