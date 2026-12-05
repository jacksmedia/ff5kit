// The things you can search for, open and label, and how to refer to them.

export const KINDS = ['event', 'trigger', 'npc', 'switch', 'map', 'battle', 'dialog'] as const;
export type Kind = (typeof KINDS)[number];

export interface Ref {
	kind: Kind;
	id: number;
}

export const KIND_INFO: Record<Kind, { title: string; plural: string; aliases: string[] }> = {
	event: { title: 'Event', plural: 'Events', aliases: ['event', 'events', 'ev', 'e'] },
	trigger: { title: 'Trigger', plural: 'Triggers', aliases: ['trigger', 'triggers', 'trig', 'tr', 't'] },
	npc: { title: 'NPC', plural: 'NPCs', aliases: ['npc', 'npcs', 'n', 'ns', 'npcswitch'] },
	switch: { title: 'Event switch', plural: 'Event switches', aliases: ['switch', 'switches', 'sw', 'esw', 's', 'flag'] },
	map: { title: 'Map', plural: 'Maps', aliases: ['map', 'maps', 'm'] },
	battle: { title: 'Event battle', plural: 'Event battles', aliases: ['battle', 'battles', 'b', 'bg'] },
	dialog: { title: 'Dialog', plural: 'Dialog', aliases: ['dialog', 'dialogue', 'text', 'd'] }
};

export function kindFromAlias(word: string): Kind | null {
	const w = word.toLowerCase();
	for (const k of KINDS) if (KIND_INFO[k].aliases.includes(w)) return k;
	return null;
}

/** "event:16" */
export function refKey(ref: Ref): string {
	return `${ref.kind}:${ref.id}`;
}

export function parseRefKey(key: string): Ref | null {
	const m = /^([a-z]+):(\d+)$/.exec(key);
	if (!m || !(KINDS as readonly string[]).includes(m[1])) return null;
	return { kind: m[1] as Kind, id: Number(m[2]) };
}

export function refHref(ref: Ref): string {
	return `/${ref.kind}/${ref.id}`;
}

export function defaultName(ref: Ref): string {
	return `${KIND_INFO[ref.kind].title} ${ref.id}`;
}
