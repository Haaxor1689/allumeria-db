'use client';

import EffectSlot from '#components/database/effect/EffectSlot.tsx';
import Button from '#components/styled/Button.tsx';
import { type Effect } from '#server/types.ts';
import { type SearchCatalog } from '#utils/searchQuery.ts';
import useGridSearch from '#utils/useGridSearch.ts';

const EffectGridEntry = ({
	effect,
	visible
}: {
	effect: Effect;
	visible: boolean;
}) => (
	<div hidden={!visible} className="contents">
		<EffectSlot effect={effect} />
	</div>
);

const EffectGrid = ({ catalog }: { catalog: SearchCatalog<Effect> }) => {
	const { visible, reset } = useGridSearch(catalog);

	return visible.size === 0 ? (
		<div className="flex flex-col items-center justify-center gap-2 ns-dialog p-8">
			<p className="text-lg pixel-shadow">No effects found</p>
			<Button onClick={reset}>Clear search</Button>
		</div>
	) : (
		<div className="grid grid-cols-[repeat(auto-fill,--spacing(18))] justify-center gap-2 ns-dialog p-3">
			{catalog.entries.map(({ record: effect }) => (
				<EffectGridEntry
					key={effect.id}
					effect={effect}
					visible={visible.has(effect)}
				/>
			))}
		</div>
	);
};

export default EffectGrid;
