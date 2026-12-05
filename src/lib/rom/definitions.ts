// Built-in ROM definitions. Each definition is an ff6tools-format JSON file that
// describes where every table lives in one specific ROM and how to decode it.
//
// CRC lists come from tools/rom/def.json in the ff6tools fork.

export interface DefinitionInfo {
	key: string;
	name: string;
	/** Path under static/ that the browser fetches. */
	url: string;
	crc32: number[];
}

export const DEFINITIONS: DefinitionInfo[] = [
	{
		key: 'ff5u-sfc',
		name: 'Final Fantasy V (RPGe), SFC',
		url: 'defs/ff5u-sfc.json',
		crc32: [
			0x8d66f796, 0xad0ab846, 0x22aee723, 0xe6ebf451, 0xadbfe210, 0xfe3b6d9a, 0x892e44be,
			0x17444605, 0xd19f6cb5
		]
	}
];

export function definitionForCrc(crc: number): DefinitionInfo | undefined {
	return DEFINITIONS.find((d) => d.crc32.includes(crc));
}
