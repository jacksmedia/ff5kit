#!/usr/bin/env node
// Pulls the human-authored labels out of ff5u-sfc.json as it was before the crawler
// added its auto-generated names (tools commit 01c86e1, the last one with 8 event-switch
// names). Writes src/lib/crawl/human-names.json. names.ts keeps these as-is.
//
// Usage: node scripts/extract-human-names.mjs [<tools repo>]

import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const TOOLS = process.argv[2] ?? 'C:/Users/xj4x/Documents/5work/quests/tools';
const COMMIT = '01c86e1';
const def = JSON.parse(
	execFileSync('git', ['-C', TOOLS, 'show', `${COMMIT}:ff5/ff5u-sfc.json`], { encoding: 'utf8', maxBuffer: 64 << 20 })
);

const tables = {
	eventSwitch: def.stringTable.eventSwitch.string,
	npcSwitch: def.stringTable.npcSwitch.string,
	eventScript: def.assembly.eventScript.stringTable.string,
	triggerScript: def.assembly.triggerScript.stringTable.string
};
const out = {
	source: `ff6tools ff5/ff5u-sfc.json at tools commit ${COMMIT} (before the crawler's auto-generated names)`
};
for (const [key, strings] of Object.entries(tables)) {
	const entries = Object.entries(strings).map(([k, v]) => {
		if (!/^\d+$/.test(k)) throw new Error(`${key}: unexpected key ${k}`);
		return [Number(k), v];
	});
	entries.sort((a, b) => a[0] - b[0]);
	out[key] = Object.fromEntries(entries);
	console.log(`${key}: ${entries.length}`);
}
writeFileSync('src/lib/crawl/human-names.json', JSON.stringify(out, null, '\t') + '\n');
