// What each naming tier means, and how strong its evidence is. The rank orders tiers from
// the most trustworthy name to the least, for sorting (bookmarked: sort events by tier).

export type Strength = 'yours' | 'human' | 'strong' | 'medium' | 'weak' | 'none';

interface TierInfo {
	label: string;
	description: string;
	strength: Strength;
}

const TIERS: Record<string, TierInfo> = {
	yours: { label: 'yours', description: 'Your own label, kept in this browser.', strength: 'yours' },
	human: { label: 'human', description: 'Written by hand in the ff6tools definition.', strength: 'human' },

	dialog: { label: 'dialog', description: 'Quotes the first dialog the event shows.', strength: 'strong' },
	'npc-dialog': { label: 'NPC dialog', description: 'Quotes the dialog this event shows from the NPC that runs it.', strength: 'strong' },
	'call-dialog': { label: 'called dialog', description: 'Quotes dialog from a subroutine the event calls.', strength: 'medium' },
	shop: { label: 'shop', description: 'Opens this shop.', strength: 'strong' },
	inn: { label: 'inn', description: 'Opens an inn at this price.', strength: 'strong' },
	'map-change': { label: 'map change', description: 'Named for the map it sends the party to.', strength: 'medium' },
	content: { label: 'content', description: 'Describes what the script does; it shows no dialog.', strength: 'weak' },

	'map+dialog': { label: 'map + dialog', description: 'Where the NPC stands and what it says.', strength: 'strong' },
	'map+event': { label: 'map + event', description: 'Where it is placed and the best-named event it runs.', strength: 'medium' },
	'map-only': { label: 'map only', description: 'Only where it is placed is known.', strength: 'weak' },
	'dialog-only': { label: 'dialog only', description: 'What it says; not placed on any map.', strength: 'medium' },
	'event-only': { label: 'event only', description: 'Named for an event it runs; not placed on any map.', strength: 'weak' },

	'global-dialog': { label: 'global + dialog', description: 'Set on many maps; quotes a setter event.', strength: 'medium' },
	'setter-dialog': { label: 'setter dialog', description: 'Quotes the event that turns it ON, on the map where that runs.', strength: 'strong' },
	'setter-dialog+map': { label: 'setter dialog', description: 'Quotes one of several events that turn it ON.', strength: 'strong' },
	'npc-gated': { label: 'NPC gated', description: 'Named for an NPC script that checks it.', strength: 'medium' },
	'setter+map': { label: 'setter + map', description: 'Where it is turned ON, and by what.', strength: 'medium' },
	'global-nodialog': { label: 'global', description: 'Set on many maps by events with no dialog.', strength: 'weak' },
	'setter-only': { label: 'setter only', description: 'Turned ON by an event that runs nowhere known.', strength: 'weak' },
	'clear-only': { label: 'clear only', description: 'Only ever turned OFF.', strength: 'weak' },
	'check-only': { label: 'check only', description: 'Checked by scripts but never set by an event.', strength: 'weak' },

	'map+switch': { label: 'map + switch', description: 'Where it is placed and the switch it checks.', strength: 'medium' },
	'map+event-id': { label: 'map + event', description: 'Where it is placed and which event it runs.', strength: 'weak' },
	'switch-only': { label: 'switch only', description: 'Only the switch it checks is known.', strength: 'weak' },
	'event-id': { label: 'event', description: 'Only which event it runs is known.', strength: 'weak' },

	'map+monsters': { label: 'map + monsters', description: 'Its monsters, and where it is fought.', strength: 'strong' },
	monsters: { label: 'monsters', description: 'Its monsters.', strength: 'strong' },
	'map-list': { label: 'map list', description: 'From the map name list.', strength: 'human' },
	text: { label: 'text', description: 'The dialog text itself.', strength: 'strong' },
	unnamed: { label: 'unnamed', description: 'Nothing found to name it by.', strength: 'none' }
};

const STRENGTH_RANK: Record<Strength, number> = { yours: 0, human: 1, strong: 2, medium: 3, weak: 4, none: 5 };

export function tierInfo(tier: string): TierInfo {
	return TIERS[tier] ?? { label: tier, description: tier, strength: 'medium' };
}

/** Lower is more trustworthy. */
export function tierRank(tier: string): number {
	return STRENGTH_RANK[tierInfo(tier).strength];
}
