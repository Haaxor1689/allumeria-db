'use client';

import FluidSlot from '#components/database/fluid/FluidSlot.tsx';
import Button from '#components/styled/Button.tsx';
import { type FluidEntry } from '#server/types.ts';
import { type SearchCatalog } from '#utils/searchQuery.ts';
import useGridSearch from '#utils/useGridSearch.ts';

const FluidGrid = ({ catalog }: { catalog: SearchCatalog<FluidEntry> }) => {
	const { visible, reset } = useGridSearch(catalog);

	return visible.size === 0 ? (
		<div className="flex flex-col items-center justify-center gap-2 ns-dialog p-8">
			<p className="text-lg pixel-shadow">No fluids found</p>
			<Button onClick={reset}>Clear search</Button>
		</div>
	) : (
		<div className="grid grid-cols-[repeat(auto-fill,--spacing(18))] justify-center gap-2 ns-dialog p-3">
			{catalog.entries.map(({ record }) => (
				<div
					key={record.fluid.id}
					hidden={!visible.has(record)}
					className="contents"
				>
					<FluidSlot {...record} />
				</div>
			))}
		</div>
	);
};

export default FluidGrid;
