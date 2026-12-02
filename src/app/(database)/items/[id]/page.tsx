import { type Metadata } from 'next';
import { notFound } from 'next/navigation';

import Breadcrumbs from '#components/Breadcrumbs.tsx';
import BlockLink from '#components/database/block/BlockLink.tsx';
import BlockSlot from '#components/database/block/BlockSlot.tsx';
import CreatureLink from '#components/database/creature/CreatureLink.tsx';
import CreatureSlot from '#components/database/creature/CreatureSlot.tsx';
import EffectLink from '#components/database/effect/EffectLink.tsx';
import FluidLink from '#components/database/fluid/FluidLink.tsx';
import CostTooltip from '#components/database/item/CostTooltip.tsx';
import ItemSlot from '#components/database/item/ItemSlot.tsx';
import ItemTooltip from '#components/database/item/ItemTooltip.tsx';
import RecipeTooltip from '#components/database/item/RecipeTooltip.tsx';
import LootTooltip from '#components/database/loot/LootTooltip.tsx';
import JsonData from '#components/JsonData.tsx';
import BlockRender from '#components/renderer/BlockRender.tsx';
import EntityRenderer from '#components/renderer/EntityRenderer.tsx';
import ScrollArea from '#components/styled/ScrollArea.tsx';
import blocks from '#data/blocks.json';
import catalogues from '#data/catalogues.json';
import craftingRecipes from '#data/crafting_recipes.json';
import effects from '#data/effects.json';
import creatures from '#data/entities.json';
import fluids from '#data/fluids.json';
import items from '#data/items.json';
import lootDescriptions from '#data/loot_descriptions.json';
import recipeAliases from '#data/recipe_aliases.json';
import spawnEntries from '#data/spawn_entries.json';
import structureBuilders from '#data/structure_builders.json';
import {
	getItemIcon,
	getTranslation,
	npcDataExt,
	type LootEntry
} from '#utils/helpers.ts';
import { toDisplayName } from '#utils/index.ts';
import { getEntrySocialMetadata, getItemDescription } from '#utils/seo.ts';
import { getSpawnEntities } from '#utils/spawn.ts';

export const generateStaticParams = () =>
	Array.from(new Set(items.map(item => item.id))).map(id => ({ id }));

export const generateMetadata = async ({
	params
}: PageProps<'/items/[id]'>): Promise<Metadata> => {
	const { id } = await params;
	const item = items.find(item => item.id === id);
	if (!item) return { title: 'Item not found' };
	const name = getTranslation(`item.${item.id}`);
	return {
		title: `${name} (Item)`,
		description: getItemDescription(item),
		...getEntrySocialMetadata(name, getItemDescription(item), `/items/${id}`),
		alternates: { canonical: `/items/${id}` }
	};
};

const getLootItemIds = (entry: LootEntry): string[] => {
	const ret = entry.entries?.flatMap(getLootItemIds) ?? [];
	if (entry.item) ret.push(entry.item);
	return ret;
};

const lootTableItems = lootDescriptions.map(entry => ({
	id: entry.id,
	items: new Set(getLootItemIds(entry))
}));

const Page = async ({ params }: PageProps<'/items/[id]'>) => {
	const { id } = await params;
	const item = items.find(item => item.id === id);

	if (!item) notFound();
	const name = getTranslation(`item.${item.id}`);

	const block = blocks.find(b => b.id === item.block);
	const fluid = fluids.find(fluid => fluid.id === item.fluid);

	const itemEffecs = [
		{
			effect: item.effect,
			ticks: item.ticks,
			action: item.class === 'ItemMeleeEffect' ? 'Applies' : 'Grants'
		},
		{
			effect: item.secondaryEffect,
			ticks: item.secondaryTicks,
			action: 'Grants'
		},
		{ effect: item.passiveEffect, ticks: -1, action: 'Grants' }
	]
		.map((v, idx) => {
			const effect = effects.find(e => e.id === v.effect);
			if (!effect) return undefined;
			if (!v.ticks || v.ticks === 1)
				return (
					<p key={idx} className="text-muted">
						{v.action} <EffectLink effect={effect} /> instantly.
					</p>
				);
			if (v.ticks > 1)
				return (
					<p key={idx} className="text-muted">
						{v.action} <EffectLink effect={effect} /> for{' '}
						{(v.ticks / 60).toFixed(2)}s.
					</p>
				);
			return (
				<p key={idx} className="text-muted">
					{v.action} <EffectLink effect={effect} /> passively.
				</p>
			);
		})
		.filter(v => v !== undefined);

	const itemRecipes = craftingRecipes.filter(r => r.result === item.id);

	const inAliases = recipeAliases
		.filter(r => r.items?.includes(item.id))
		.map(r => r.id);
	const ingredientIds = new Set([item.id, ...inAliases]);
	const ingredientFor = craftingRecipes
		.filter(r => Object.keys(r.requirements).some(id => ingredientIds.has(id)))
		.map(r => items.find(i => i.id === r.result))
		.filter(i => i !== undefined);

	const lootTableIds = new Set(
		lootTableItems.filter(l => l.items.has(item.id)).map(l => l.id)
	);

	const dropsFrom = {
		blocks: blocks.filter(b => lootTableIds.has(b.loot ?? '')),
		harvesting: blocks.filter(b => lootTableIds.has(b.harvestLoot ?? '')),
		creatures: creatures.filter(c => lootTableIds.has(c.loot ?? '')),
		spawns: spawnEntries
			.map(s =>
				getSpawnEntities(s)
					.map(e =>
						e.loot && lootTableIds.has(e.loot)
							? creatures.find(c => c.id === e.entity)
							: undefined
					)
					.filter(l => l !== undefined)
			)
			.flat(),
		structures: structureBuilders.filter(s =>
			s.chests.some(c => lootTableIds.has(c.loot ?? ''))
		)
	};

	const creature = creatures.find(c => c.id === item.entityType);

	const joinedEffects = [
		...itemEffecs,
		creature ? (
			<p key="creature">
				Spawns a <CreatureLink creature={creature} /> creature.
			</p>
		) : null
	].filter(v => v !== null);

	const soldBy = catalogues
		.flatMap(c => {
			const entry = c.entries.find(e => e.item === item.id);
			if (!entry) return null;
			return npcDataExt
				.filter(b => b.catalogue === c.id)
				.map(npc => ({
					entity: npc.entity,
					price: entry.price,
					amount: entry.amount
				}));
		})
		.filter(v => v !== null);

	const models = [
		item.model && item.texture ? (
			<EntityRenderer key="item" model={item.model} texture={item.texture} />
		) : null,
		creature?.model && creature?.texture ? (
			<EntityRenderer
				key="creature"
				model={creature.model}
				texture={creature.texture}
			/>
		) : null,
		block ? <BlockRender key="block" block={block} /> : null,
		item.projectileModel && item.projectileTexture ? (
			<EntityRenderer
				key="ammo"
				model={item.projectileModel}
				texture={item.projectileTexture}
			/>
		) : null
	].filter(v => v !== null);

	return (
		<>
			<Breadcrumbs
				items={[
					{ label: 'Home', href: '/' },
					{ label: 'Items', href: '/items' },
					{ label: name }
				]}
				className="mx-auto -mb-6 w-full max-w-294"
			/>
			<div className="container mx-auto flex w-full max-w-294 flex-col gap-10 ns-dialog p-4 2xl:block 2xl:space-y-10">
				{models.length > 0 ? (
					<div className="mx-auto -mt-6 mb-0 w-full max-w-90 2xl:float-right 2xl:mt-0 2xl:ml-6">
						{models}
					</div>
				) : null}

				<h1 className="-order-1 flex items-center gap-2 pb-4 text-4xl font-bold pixel-shadow md:text-5xl">
					<div className="flex size-18 items-center justify-center ns-borderless-slot">
						<img
							src={getItemIcon(item)}
							alt={item.id}
							loading="lazy"
							fetchPriority="low"
							className="size-16"
						/>
					</div>
					{name}
				</h1>

				<div className="-order-1 -mt-12 w-fit self-start">
					<ItemTooltip item={item} />
				</div>

				<div className="flex flex-col gap-4">
					{block && (
						<p>
							This item is also a <BlockLink block={block} /> block. For more
							information about its material, drops, and other properties,
							please visit the block's detail page.
						</p>
					)}
					{fluid && (
						<p>
							This is the item representation of the{' '}
							<FluidLink fluid={fluid} item={item} /> fluid.
						</p>
					)}

					{item.slotType && (
						<p>
							{name} can be equipped in the{' '}
							<span className="text-aqua">
								<img
									src={`/assets/icons/slot_${item.slotType.toLocaleLowerCase()}.webp`}
									alt={item.slotType}
									className="-m-1.5 inline size-8"
								/>{' '}
								{item.slotType}
							</span>{' '}
							slot.
						</p>
					)}
				</div>

				{joinedEffects.length > 0 && (
					<div className="flex flex-col gap-4">
						<h2 className="text-3xl font-bold text-dark-aqua pixel-shadow">
							Effects:
						</h2>
						{joinedEffects}
					</div>
				)}

				{itemRecipes.length > 0 && (
					<div className="flex flex-col gap-4">
						<h2 className="text-3xl font-bold text-dark-aqua pixel-shadow">
							How to make:
						</h2>

						<p>You can craft {name} using the following ingredients:</p>

						{itemRecipes.map((recipe, idx) => (
							<RecipeTooltip key={idx} recipe={recipe} />
						))}
					</div>
				)}

				{ingredientFor.length > 0 && (
					<div className="flex flex-col gap-4">
						<h2 className="text-3xl font-bold text-dark-aqua pixel-shadow">
							Used to make:
						</h2>

						<p>{name} is used to craft the following items:</p>
						<div className="flex flex-wrap gap-2">
							{ingredientFor.map((item, idx) => (
								<ItemSlot
									key={idx}
									item={item}
									tooltipExtra={craftingRecipes
										.filter(r => r.result === item.id)
										.map((recipe, idx) => (
											<RecipeTooltip key={idx} recipe={recipe} />
										))}
								/>
							))}
						</div>
					</div>
				)}

				{item.sellValue ? (
					<div className="flex flex-col gap-4">
						<h2 className="text-3xl font-bold text-dark-aqua pixel-shadow">
							Sell value:
						</h2>

						<p>{name} can be sold for the following value:</p>
						<CostTooltip value={item.sellValue} />
					</div>
				) : null}

				{Object.values(dropsFrom).some(arr => arr.length > 0) && (
					<div className="flex flex-col gap-4">
						<h2 className="text-3xl font-bold text-dark-aqua pixel-shadow">
							Drops from:
						</h2>

						<p>{name} can be obtained from the following sources:</p>

						{(dropsFrom.blocks.length > 0 ||
							dropsFrom.harvesting.length > 0 ||
							dropsFrom.structures.length > 0) && (
							<div className="flex flex-wrap gap-2">
								{dropsFrom.blocks.map(block => (
									<BlockSlot
										key={block.id}
										block={block}
										tooltipExtra={[
											<LootTooltip
												key="loot"
												id={block.loot}
												fallbackItem={block.item ?? block.id}
												title="Drops"
											/>
										]}
									/>
								))}
								{dropsFrom.harvesting.map(block => (
									<BlockSlot
										key={block.id}
										block={block}
										tooltipExtra={[
											<LootTooltip
												key="harvest"
												id={block.harvestLoot}
												variant="green"
												title="Harvest"
											/>
										]}
									/>
								))}
								{dropsFrom.structures.map(s =>
									s.chests.map(c => {
										const chest = blocks.find(b => b.id === c.chest);
										if (!chest) return null;
										return (
											<BlockSlot
												key={`${s.id}-${c.chest}`}
												block={chest}
												tooltipExtra={
													<div className="flex gap-2 ns-borderless-ribbon p-3.5 pr-6 pl-2 text-muted">
														{toDisplayName(s.id)}
													</div>
												}
											/>
										);
									})
								)}
							</div>
						)}

						{(dropsFrom.creatures.length > 0 ||
							dropsFrom.spawns.length > 0) && (
							<ScrollArea offset={32} contentClassName="flex gap-2">
								{dropsFrom.creatures.map(creature => (
									<CreatureSlot key={creature.id} creature={creature} />
								))}
								{dropsFrom.spawns.map(spawn => (
									<CreatureSlot key={spawn.id} creature={spawn} />
								))}
							</ScrollArea>
						)}
					</div>
				)}

				{soldBy.length > 0 && (
					<div className="flex flex-col gap-4">
						<h2 className="text-3xl font-bold text-dark-aqua pixel-shadow">
							Sold by:
						</h2>

						<p>{name} can be purchased from the following NPCs:</p>

						<div className="flex flex-wrap gap-2">
							{soldBy.map(({ entity, price, amount }) => (
								<CreatureSlot
									key={entity.id}
									creature={entity}
									tooltipExtra={
										<div className="flex flex-col">
											<div className="-mb-5 w-fit ns-btn-dark font-bold pixel-shadow">
												{amount}x for:
											</div>
											<CostTooltip value={price ?? 0} className="ns-btn-teal" />
										</div>
									}
								/>
							))}
						</div>
					</div>
				)}

				<JsonData data={item} />
			</div>
		</>
	);
};

export default Page;
