'use client';

import CreatureSlot from '#components/database/creature/CreatureSlot.tsx';
import Button from '#components/styled/Button.tsx';
import { type Entity } from '#server/types.ts';
import { type SearchCatalog } from '#utils/searchQuery.ts';
import useGridSearch from '#utils/useGridSearch.ts';

const CreatureGridEntry = ({
	creature,
	visible
}: {
	creature: Entity;
	visible: boolean;
}) => (
	<div hidden={!visible} className="contents">
		<CreatureSlot creature={creature} />
	</div>
);

const CreatureGrid = ({ catalog }: { catalog: SearchCatalog<Entity> }) => {
	const { visible, reset } = useGridSearch(catalog);

	return visible.size === 0 ? (
		<div className="flex flex-col items-center justify-center gap-2 ns-dialog p-8">
			<p className="text-lg pixel-shadow">No creatures found</p>
			<Button onClick={reset}>Clear search</Button>
		</div>
	) : (
		<div className="grid grid-cols-[repeat(auto-fill,--spacing(54))] justify-center gap-2 ns-dialog p-3">
			{catalog.entries.map(({ record: creature }) => (
				<CreatureGridEntry
					key={creature.id}
					creature={creature}
					visible={visible.has(creature)}
				/>
			))}
		</div>
	);
};

export default CreatureGrid;
