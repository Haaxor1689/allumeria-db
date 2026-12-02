import { type Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Fragment } from 'react/jsx-runtime';

import Breadcrumbs from '#components/Breadcrumbs.tsx';
import BlockLink from '#components/database/block/BlockLink.tsx';
import BlockSlot from '#components/database/block/BlockSlot.tsx';
import CreatureTooltip from '#components/database/creature/CreatureTooltip.tsx';
import ItemLink from '#components/database/item/ItemLink.tsx';
import LootTooltip from '#components/database/loot/LootTooltip.tsx';
import Img from '#components/Img.tsx';
import JsonData from '#components/JsonData.tsx';
import EntityRenderer from '#components/renderer/EntityRenderer.tsx';
import AlertMessage from '#components/styled/AlertMessage.tsx';
import ScrollArea from '#components/styled/ScrollArea.tsx';
import blocks from '#data/blocks.json';
import entities from '#data/entities.json';
import items from '#data/items.json';
import spawnEntries from '#data/spawn_entries.json';
import { getCreatureIcon } from '#utils/helpers.ts';
import { toDisplayName } from '#utils/index.ts';
import { getCreatureDescription, getEntrySocialMetadata } from '#utils/seo.ts';
import { getSpawnEntities } from '#utils/spawn.ts';

const creatures = entities.filter(e => e.category === 'creature');

export const generateStaticParams = () =>
	creatures.map(creature => ({ id: creature.id }));

export const generateMetadata = async ({
	params
}: PageProps<'/creatures/[id]'>): Promise<Metadata> => {
	const { id } = await params;
	const creature = creatures.find(c => c.id === id);
	if (!creature) return { title: 'Creature not found' };
	const name = toDisplayName(creature.id);
	return {
		title: name,
		description: getCreatureDescription(creature),
		...getEntrySocialMetadata(
			name,
			getCreatureDescription(creature),
			`/creatures/${id}`
		),
		alternates: { canonical: `/creatures/${id}` }
	};
};

const Page = async ({ params }: PageProps<'/creatures/[id]'>) => {
	const { id } = await params;
	const creature = creatures.find(c => c.id === id);

	if (!creature) notFound();

	const name = toDisplayName(creature.id);

	const creatureSpawnEntries = spawnEntries.map(table => ({
		id: table.id,
		entries: getSpawnEntities(table).filter(e => e.entity === creature.id)
	}));

	const spawnsOn = creatureSpawnEntries
		.flatMap(c => {
			if (!c.entries.length) return null;
			return blocks.filter(b => b.spawn === c.id);
		})
		.filter(v => v !== null);

	const spawnedBy = items.find(i => i.entityType === creature.id);

	const lootOverrides = creatureSpawnEntries
		.flatMap(c => {
			const lootIds = new Set(
				c.entries.map(e => e.loot).filter(loot => loot !== undefined)
			);
			return [...lootIds].flatMap(loot =>
				blocks.filter(b => b.spawn === c.id).map(b => [loot, b] as const)
			);
		})
		.reduce(
			(acc, [loot, block]) => {
				const lootBlocks = acc[loot] ?? [];
				lootBlocks.push(block);
				acc[loot] = lootBlocks;
				return acc;
			},
			{} as Record<string, typeof blocks>
		);

	return (
		<>
			<Breadcrumbs
				items={[
					{ label: 'Home', href: '/' },
					{ label: 'Creatures', href: '/creatures' },
					{ label: name }
				]}
				className="mx-auto -mb-6 w-full max-w-294"
			/>
			<div className="container mx-auto flex w-full max-w-294 flex-col gap-10 ns-dialog p-4 2xl:block 2xl:space-y-10">
				<div className="mx-auto -mt-6 mb-0 w-full max-w-90 2xl:float-right 2xl:mt-0 2xl:ml-6">
					{creature.model && creature.texture ? (
						<EntityRenderer model={creature.model} texture={creature.texture} />
					) : (
						<div className="flex aspect-2/3 w-full items-center ns-slot">
							<p className="font bold mx-auto w-min text-center text-4xl text-tooltip/50 pixel-shadow select-none">
								Preview unavailable
							</p>
						</div>
					)}
				</div>

				<h1 className="-order-1 flex items-center gap-2 pb-4 text-4xl font-bold pixel-shadow md:text-5xl">
					<div className="flex size-18 items-center justify-center ns-borderless-slot">
						<Img
							src={getCreatureIcon(creature.id)}
							alt={name}
							fallback="/previews/blocks/missing.webp"
							className="size-16"
						/>
					</div>
					{name}
				</h1>

				<div className="-order-1 -mt-12 w-fit self-start">
					<CreatureTooltip creature={creature} />
				</div>

				<div className="flex flex-col gap-4">
					{spawnedBy && (
						<AlertMessage>
							{name} can also be spawned using <ItemLink item={spawnedBy} /> in
							creative mode.
						</AlertMessage>
					)}
				</div>

				{creature.loot && (
					<div className="flex flex-col gap-4">
						<h2 className="text-3xl font-bold text-dark-aqua pixel-shadow">
							Loot:
						</h2>

						<p>{name} normally drops following items when killed:</p>
						<ScrollArea offset={32} contentClassName="w-max">
							<LootTooltip id={creature.loot} variant="red" />
						</ScrollArea>
					</div>
				)}

				{Object.entries(lootOverrides).length > 0 && (
					<div className="flex flex-col gap-4">
						<h2 className="text-3xl font-bold text-dark-aqua pixel-shadow">
							Loot overrides:
						</h2>

						<p>
							{name} can drop different loot when spawned on certain blocks. The
							following blocks override the normal loot table:
						</p>

						{Object.entries(lootOverrides).map(([loot, blocks]) => (
							<Fragment key={loot}>
								<p>
									Blocks:{' '}
									{blocks.flatMap((block, i) => [
										i > 0 && ', ',
										<BlockLink key={block.id} block={block} />
									])}
								</p>
								<ScrollArea offset={32} contentClassName="w-max">
									<LootTooltip
										id={loot}
										variant="red"
										title={toDisplayName(loot)}
									/>
								</ScrollArea>
							</Fragment>
						))}
					</div>
				)}

				{spawnsOn.length > 0 && (
					<div className="flex flex-col gap-4">
						<h2 className="text-3xl font-bold text-dark-aqua pixel-shadow">
							Spawns on:
						</h2>

						<p>
							{name} can spawn on the following blocks. Some blocks may change
							what loot is dropped:
						</p>
						<div className="flex flex-wrap gap-2">
							{spawnsOn.map(b => (
								<BlockSlot key={b.id} block={b} />
							))}
						</div>
					</div>
				)}

				<JsonData data={creature} />
			</div>
		</>
	);
};

export default Page;
