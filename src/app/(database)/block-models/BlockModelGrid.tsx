'use client';

import BlockModelSlot from '#components/database/block-model/BlockModelSlot.tsx';
import Button from '#components/styled/Button.tsx';
import { type Block } from '#server/types.ts';
import { type BlockModel } from '#utils/blockModel.ts';
import { type SearchCatalog } from '#utils/searchQuery.ts';
import useGridSearch from '#utils/useGridSearch.ts';

type Props = {
	catalog: SearchCatalog<BlockModel>;
	blocksByModel: Map<string, Block[]>;
};

const BlockModelGrid = ({ catalog, blocksByModel }: Props) => {
	const { visible, reset } = useGridSearch(catalog);

	return visible.size === 0 ? (
		<div className="flex flex-col items-center justify-center gap-2 ns-dialog p-8">
			<p className="text-lg pixel-shadow">No block models found</p>
			<Button onClick={reset}>Clear search</Button>
		</div>
	) : (
		<div className="grid grid-cols-[repeat(auto-fill,--spacing(26))] justify-center gap-2 ns-dialog p-3">
			{catalog.entries.map(({ record: model }) => {
				const modelBlocks = blocksByModel.get(model.id) ?? [];
				return (
					<div key={model.id} hidden={!visible.has(model)} className="contents">
						<BlockModelSlot model={model} blockCount={modelBlocks.length} />
					</div>
				);
			})}
		</div>
	);
};

export default BlockModelGrid;
