export type SpawnEntry = {
	entity?: string;
	entries?: SpawnEntry[];
	oneOf?: boolean;
	weight?: number;
	biome?: string;
	loot?: string;
};

export const getSpawnEntities = (entry: SpawnEntry): SpawnEntry[] => [
	...(entry.entity ? [entry] : []),
	...(entry.entries?.flatMap(getSpawnEntities) ?? [])
];
