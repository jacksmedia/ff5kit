#!/usr/bin/env node
// Label store: set, clear, export, import merge rules, and refusals. Uses an in-memory localStorage.
// Usage: node scripts/test-labels.mjs

const mem = new Map();
globalThis.localStorage = {
	getItem: (k) => (mem.has(k) ? mem.get(k) : null),
	setItem: (k, v) => mem.set(k, String(v)),
	removeItem: (k) => mem.delete(k)
};
const { labels } = await import('../src/lib/stores/labels.ts');
const { get } = await import('svelte/store');

let failures = 0;
function check(label, actual, expected) {
	const a = JSON.stringify(actual);
	const ok = a === JSON.stringify(expected);
	if (!ok) failures++;
	console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${label}: ${a}${ok ? '' : ` (expected ${JSON.stringify(expected)})`}`);
}
const throws = (fn) => {
	try {
		fn();
		return null;
	} catch (e) {
		return e.message;
	}
};

labels.use('ff5u-sfc');
labels.update({ kind: 'event', id: 16 }, { label: '  Opening  ' });
check('label is trimmed', labels.get({ kind: 'event', id: 16 })?.label, 'Opening');
check('saved to localStorage', Object.keys(JSON.parse(mem.get('ff5kit_labels_ff5u-sfc')).labels), ['event:16']);
labels.update({ kind: 'event', id: 16 }, { note: 'runs first' });
check('note kept beside label', [labels.get({ kind: 'event', id: 16 })?.label, labels.get({ kind: 'event', id: 16 })?.note], ['Opening', 'runs first']);
labels.update({ kind: 'event', id: 16 }, { label: '', note: '' });
check('empty label and note removes the entry', labels.get({ kind: 'event', id: 16 }), undefined);

labels.update({ kind: 'switch', id: 12 }, { label: 'Jar' });
const exported = labels.export();
check('export format', [exported.format, exported.version, exported.definition], ['ff5kit-labels', 1, 'ff5u-sfc']);

const old = '2000-01-01T00:00:00.000Z';
const future = '2999-01-01T00:00:00.000Z';
const r = labels.import(
	JSON.stringify({
		format: 'ff5kit-labels',
		version: 1,
		definition: 'ff5u-sfc',
		labels: {
			'switch:12': { label: 'Older jar', updated: old },
			'map:281': { label: 'Quelb town', updated: old },
			'npc:41': { note: 'well', updated: future },
			'bogus:1': { label: 'skip me', updated: old },
			'event:5': { updated: old }
		}
	})
);
check('import counts', r, { added: 2, updated: 0, kept: 1 });
check('newer local label kept', labels.get({ kind: 'switch', id: 12 })?.label, 'Jar');
check('new label added', labels.get({ kind: 'map', id: 281 })?.label, 'Quelb town');
check('newer incoming wins', labels.import(JSON.stringify({ format: 'ff5kit-labels', labels: { 'switch:12': { label: 'Newest', updated: future } } })), { added: 0, updated: 1, kept: 0 });
check('not JSON', throws(() => labels.import('nope')), "That file isn't JSON.");
check('wrong format', throws(() => labels.import('{"a":1}')), "That file isn't an ff5kit label export.");
check('other definition refused', throws(() => labels.import(JSON.stringify({ format: 'ff5kit-labels', definition: 'ff5j', labels: {} }))), 'Those labels are for ff5j, and this ROM uses ff5u-sfc.');

labels.use('ff5j');
check('sets are per definition', Object.keys(get(labels).labels), []);
labels.use('ff5u-sfc');
check('switching back reloads', Object.keys(get(labels).labels).sort(), ['map:281', 'npc:41', 'switch:12']);

console.log(failures ? `\n${failures} check(s) failed` : '\nall checks passed');
process.exit(failures ? 1 : 0);
