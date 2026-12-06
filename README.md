# ff5kit

A Final Fantasy V explorer that runs in the browser. Open a ROM (RPGe, or a hack built on
it) and browse its events, switches, maps and the links between them.

The ROM is read with the File API and stays in the browser tab. The app is static files
with no server code, so there is nowhere for a ROM to be uploaded to.

## Status

Sprint 0 (base and ROM loading) is done:

- Opens a ROM, strips a copier header if present, matches it by CRC32, and decodes it with
  the ff6tools ROM layer.
- Hacked ROMs that match no CRC can be opened with the RPGe definition as a fallback.
- Address tooltips show the SNES address, file offset and mirror banks for any location.
- Address lookup converts between `$C8:49DC` and `0x0849DC`.

Next: in-browser crawler (Sprint 1), search (2), readable scripts (3), and the
switch and map-connection views (4).

## Commands

```bash
npm install
npm run dev                 # dev server on :5173
npm run build               # static site in build/
npm run check               # svelte-check
npm run smoke -- <rom>...   # load ROMs through the app's code and check known facts
npm run vendor [-- <tools>] # re-copy the ff6tools ROM layer and definition
```

On Windows with Git Bash, give `npm run smoke` a `C:/...` path.

Crawler checks (run with node directly):

```bash
node scripts/parity-crawl.mjs <RPGe rom> <ffv-decomp/generated-data>  # facts vs the Python crawler
node scripts/names-diff.mjs <rom> [out.tsv] [ffv_event_switches json]  # new names vs shipped labels
node scripts/test-relocate.mjs <RPGe rom>     # hack override layer on a synthetic moved table
node scripts/test-search.mjs <RPGe rom>       # search: names, ids, kind prefixes, addresses, your labels
node scripts/test-labels.mjs                  # label store: merge rules on import, per-definition sets
node scripts/test-readable.mjs <RPGe rom>     # readable scripts: every byte covered, branch rules, sentences
node scripts/build-anchors.mjs <RPGe rom>     # regenerate src/lib/rom/anchors.json
```

## Layout

```
scripts/
  vendor-ff6tools.mjs   copies ff6tools rom/*.js + ff5-script.js into one ES module
  smoke-rom.mjs         ROM load checks (address math, counts, labels, full event decode, crawl, names)
  parity-crawl.mjs      crawler facts vs the Python crawler's generated-data
  names-diff.mjs        crawler names vs the labels shipped in ff5u-sfc.json
  extract-human-names.mjs  hand-written labels from the pre-crawler ff5u-sfc.json -> human-names.json
  extract-map-names.py  short map names from the Python scripts -> map-names.json
  build-anchors.mjs     RPGe code sites that read each table by 24-bit address -> anchors.json
  test-relocate.mjs     moves the event pointer table in a copy of RPGe and checks it's followed
src/lib/
  ff6tools/ff6tools.js  GENERATED: the ff6tools ROM layer as a module. Don't edit.
  rom/address.ts        SNES address <-> file offset (HiROM and LoROM)
  rom/definitions.ts    built-in definitions and their CRC32s
  rom/load.ts           header strip, CRC match, decode
  rom/objects.ts        typed helpers over the ff6tools object graph
  rom/relocate.ts       hacks: tables moved (followed when safe) and table reads hooked
  entities.ts           the kinds of thing you can open (event, trigger, npc, switch, map, battle, dialog)
  search/index.ts       one flat index of names, labels, dialog and byte ranges; scoring
  script/readable.ts    event scripts as readable steps, segments and the branches that reach them
  tiers.ts              what each naming tier means and how far to trust it
  stores/labels.ts      your labels and notes in localStorage, export/import as JSON
  components/detail/    one view per kind, linked to each other
  crawl/facts.ts        crawler part 1: facts and reverse links (who sets/checks/calls what)
  crawl/names.ts        crawler part 2: names with a tier and a reason for each
  crawl/text.ts         dialog text cleanup and snippets
  crawl/analyze.ts      crawl + names for the app
  stores/rom.ts         the loaded ROM as a Svelte store
  components/Addr.svelte       address with hover tooltip
  components/RomPicker.svelte  drag-and-drop ROM picker
static/defs/ff5u-sfc.json  RPGe definition with the 3,803 generated labels
```

## How the ff6tools code is reused

The upstream files are plain browser scripts that share globals. `vendor-ff6tools.mjs`
puts them together into one module and applies two small patches, each of which must match
exactly once or the script stops:

1. `gfx.js` declares `var Uint8Array;` at the top level. In a module that would hide the
   real `Uint8Array`, so it is removed.
2. `ROM.getScriptDelegate` found delegate classes with `eval(name)`, which breaks when the
   bundler renames identifiers. It now uses a lookup table.

`ff5-script.js` (the `FF5Script` delegate) is required. FF5 encodes switch numbers
256-511 partly in the opcode, and the delegate rebuilds the full number while decoding.

## Credits and license

The ROM layer and the FF5 definition come from
[ff6tools](https://github.com/everything8215/ff6tools) by everything8215, through the
[jacksmedia/tools](https://github.com/jacksmedia/tools) fork. ff6tools is GPLv3, so ff5kit
is GPLv3 too (see `LICENSE`). The app shell started from the boiler-sk SvelteKit template.

You need your own ROM. None is included.
