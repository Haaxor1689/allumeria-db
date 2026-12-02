import cn from 'classnames';
import { type Metadata } from 'next';
import { notFound } from 'next/navigation';

import Breadcrumbs from '#components/Breadcrumbs.tsx';
import BlockSlot from '#components/database/block/BlockSlot.tsx';
import EffectTooltip from '#components/database/effect/EffectTooltip.tsx';
import ItemSlot from '#components/database/item/ItemSlot.tsx';
import JsonData from '#components/JsonData.tsx';
import ScrollArea from '#components/styled/ScrollArea.tsx';
import TooltipEntry from '#components/TooltipEntry.tsx';
import blocks from '#data/blocks.json';
import effects from '#data/effects.json';
import items from '#data/items.json';
import { getTranslation } from '#utils/helpers.ts';
import { toDisplayName } from '#utils/index.ts';
import { getEffectDescription, getEntrySocialMetadata } from '#utils/seo.ts';

export const generateStaticParams = () =>
	Array.from(new Set(effects.map(effect => effect.id))).map(id => ({ id }));

export const generateMetadata = async ({
	params
}: PageProps<'/effects/[id]'>): Promise<Metadata> => {
	const { id } = await params;
	const effect = effects.find(effect => effect.id === id);
	if (!effect) return { title: 'Effect not found' };
	const name = getTranslation(`effect.${effect.id}`, toDisplayName(effect.id));
	return {
		title: name,
		description: getEffectDescription(effect),
		...getEntrySocialMetadata(
			name,
			getEffectDescription(effect),
			`/effects/${id}`
		),
		alternates: { canonical: `/effects/${id}` }
	};
};

const Page = async ({ params }: PageProps<'/effects/[id]'>) => {
	const { id } = await params;
	const effect = effects.find(effect => effect.id === id);

	if (!effect) notFound();

	const name = getTranslation(`effect.${effect.id}`, toDisplayName(effect.id));

	const sourceItems = items.filter(
		item =>
			item.effect === effect.id ||
			item.secondaryEffect === effect.id ||
			item.passiveEffect === effect.id
	);
	const sourceBlocks = blocks.filter(
		block => block.standOnEffect === effect.id
	);

	return (
		<>
			<Breadcrumbs
				items={[
					{ label: 'Home', href: '/' },
					{ label: 'Effects', href: '/effects' },
					{ label: name }
				]}
				className="mx-auto -mb-6 w-full max-w-294"
			/>
			<div className="container mx-auto flex w-full max-w-294 flex-col gap-10 ns-dialog p-4 2xl:block 2xl:space-y-10">
				<h1 className="flex items-center gap-2 pb-4 text-4xl font-bold pixel-shadow md:text-5xl">
					<div
						className={cn(
							'relative flex size-18 items-center justify-center before:pointer-events-none before:absolute before:inset-0 before:bg-cover',
							effect.effectType === 'Debuff'
								? 'before:bg-[url(/assets/icons/effect_debuff.webp)]'
								: effect.effectType === 'Buff'
									? 'before:bg-[url(/assets/icons/effect_buff.webp)]'
									: 'before:bg-[url(/assets/icons/effect_neutral.webp)]',
							effect.effectType === 'Hidden' && 'before:grayscale',
							effect.effectType === 'Passive' && 'before:grayscale-50'
						)}
					>
						<img
							src={`/assets/effects/${effect.textureX}x${effect.textureY}.webp`}
							alt={effect.id}
							loading="lazy"
							fetchPriority="low"
							className="z-0 size-16"
						/>
					</div>
					{name}
				</h1>

				<div className="-mt-12 self-start">
					<EffectTooltip effect={effect} />
				</div>

				<div className="flex flex-col gap-4">
					<TooltipEntry>Numeric Id: {effect.intId}</TooltipEntry>

					{effect.speedModifier !== undefined && (
						<TooltipEntry>Speed modifier: {effect.speedModifier}x</TooltipEntry>
					)}
					{effect.modifier !== undefined && (
						<TooltipEntry>Modifier: {effect.modifier}x</TooltipEntry>
					)}
					{effect.amount !== undefined && (
						<TooltipEntry>Amount: {effect.amount}</TooltipEntry>
					)}
					{effect.strength !== undefined && (
						<TooltipEntry>Strength: {effect.strength}</TooltipEntry>
					)}
					{effect.delay !== undefined && (
						<TooltipEntry>Delay: {effect.delay} ticks</TooltipEntry>
					)}
				</div>

				{(sourceItems.length > 0 || sourceBlocks.length > 0) && (
					<div className="flex flex-col gap-4">
						<h2 className="text-3xl font-bold text-dark-aqua pixel-shadow">
							Granted by:
						</h2>

						{sourceItems.length > 0 && (
							<>
								<p>Following items grant this effect when consumed or used:</p>
								<ScrollArea offset={32} contentClassName="flex flex-wrap gap-2">
									{sourceItems.map(item => (
										<ItemSlot key={item.id} item={item} />
									))}
								</ScrollArea>
							</>
						)}

						{sourceBlocks.length > 0 && (
							<>
								<p>Standing on the following blocks grants this effect:</p>
								<ScrollArea offset={32} contentClassName="flex flex-wrap gap-2">
									{sourceBlocks.map(block => (
										<BlockSlot key={block.id} block={block} />
									))}
								</ScrollArea>
							</>
						)}
					</div>
				)}

				<JsonData data={effect} />
			</div>
		</>
	);
};

export default Page;
