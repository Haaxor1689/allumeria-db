'use client';

import CostTooltip from '#components/database/item/CostTooltip.tsx';
import ItemMetaTooltip from '#components/database/item/ItemMetaTooltip.tsx';
import ItemSlot from '#components/database/item/ItemSlot.tsx';
import RecipeTooltip from '#components/database/item/RecipeTooltip.tsx';
import Button from '#components/styled/Button.tsx';
import craftingRecipes from '#data/crafting_recipes.json';
import { type Item } from '#server/types.ts';
import { type SearchCatalog } from '#utils/searchQuery.ts';
import useGridSearch from '#utils/useGridSearch.ts';

const recipesByResult = Map.groupBy(craftingRecipes, r => r.result);

const ItemGridEntry = ({ item, visible }: { item: Item; visible: boolean }) => (
	<div hidden={!visible} className="contents">
		<ItemSlot
			item={item}
			tooltipExtra={
				<>
					{recipesByResult.get(item.id)?.map((recipe, idx) => (
						<RecipeTooltip key={idx} recipe={recipe} />
					))}
					<CostTooltip value={item.sellValue ?? 0} />
					<ItemMetaTooltip item={item} />
				</>
			}
		/>
	</div>
);

const ItemGrid = ({ catalog }: { catalog: SearchCatalog<Item> }) => {
	const { visible, reset } = useGridSearch(catalog);

	return visible.size === 0 ? (
		<div className="flex flex-col items-center justify-center gap-2 ns-dialog p-8">
			<p className="text-lg pixel-shadow">No items found</p>
			<Button onClick={reset}>Clear search</Button>
		</div>
	) : (
		<div className="grid grid-cols-[repeat(auto-fill,--spacing(18))] justify-between gap-2 ns-dialog p-3">
			{catalog.entries.map(({ record: item }) => (
				<ItemGridEntry key={item.id} item={item} visible={visible.has(item)} />
			))}
		</div>
	);
};

export default ItemGrid;
