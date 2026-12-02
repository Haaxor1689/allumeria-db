'use client';

import BlockMetaTooltip from '#components/database/block/BlockMetaTooltip.tsx';
import BlockSlot from '#components/database/block/BlockSlot.tsx';
import LootTooltip from '#components/database/loot/LootTooltip.tsx';
import Button from '#components/styled/Button.tsx';
import { type Block } from '#server/types.ts';
import { type SearchCatalog } from '#utils/searchQuery.ts';
import useGridSearch from '#utils/useGridSearch.ts';

const BlockGridEntry = ({
	block,
	visible
}: {
	block: Block;
	visible: boolean;
}) => (
	<div hidden={!visible} className="contents">
		<BlockSlot
			block={block}
			tooltipExtra={[
				<LootTooltip
					key="loot"
					id={block.loot}
					fallbackItem={block.item ?? block.id}
					title="Drops"
				/>,
				<LootTooltip
					key="harvest"
					id={block.harvestLoot}
					variant="green"
					title="Harvest"
				/>,
				<BlockMetaTooltip key="meta" block={block} />
			]}
		/>
	</div>
);

const BlockGrid = ({ catalog }: { catalog: SearchCatalog<Block> }) => {
	const { visible, reset } = useGridSearch(catalog);

	return visible.size === 0 ? (
		<div className="flex flex-col items-center justify-center gap-2 ns-dialog p-8">
			<p className="text-lg pixel-shadow">No blocks found</p>
			<Button onClick={reset}>Clear search</Button>
		</div>
	) : (
		<div
			hidden={visible.size === 0}
			className="grid grid-cols-[repeat(auto-fill,--spacing(26))] justify-center gap-2 ns-dialog p-3"
		>
			{catalog.entries.map(({ record: block }) => (
				<BlockGridEntry
					key={block.id}
					block={block}
					visible={visible.has(block)}
				/>
			))}
		</div>
	);
};

export default BlockGrid;
