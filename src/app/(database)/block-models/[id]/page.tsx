import { type Metadata } from 'next';
import { notFound } from 'next/navigation';

import Breadcrumbs from '#components/Breadcrumbs.tsx';
import BlockSlot from '#components/database/block/BlockSlot.tsx';
import Img from '#components/Img.tsx';
import JsonData from '#components/JsonData.tsx';
import BlockModelRender from '#components/renderer/BlockModelRender.tsx';
import ScrollArea from '#components/styled/ScrollArea.tsx';
import blocks from '#data/blocks.json';
import { blockModels } from '#utils/blockModel.ts';
import { toDisplayName } from '#utils/index.ts';
import { getEntrySocialMetadata } from '#utils/seo.ts';

export const generateStaticParams = () =>
	blockModels.map(model => ({ id: model.id }));

export const generateMetadata = async ({
	params
}: PageProps<'/block-models/[id]'>): Promise<Metadata> => {
	const { id } = await params;
	const model = blockModels.find(model => model.id === id);
	if (!model) return { title: 'Block model not found' };

	const name = toDisplayName(model.id);
	const description = `Inspect the ${name} Allumeria block model, including its geometry, colliders, and blocks that use it.`;
	return {
		title: `${name} (block model)`,
		description,
		...getEntrySocialMetadata(name, description, `/block-models/${id}`),
		alternates: { canonical: `/block-models/${id}` }
	};
};

const Page = async ({ params }: PageProps<'/block-models/[id]'>) => {
	const { id } = await params;
	const model = blockModels.find(model => model.id === id);
	if (!model) notFound();

	const name = toDisplayName(model.id);
	const modelBlocks = blocks.filter(
		block => (block.blockModel ?? 'cube') === model.id
	);
	const cuboidCount = model.cuboids?.length ?? 0;
	const quadCount = model.quads?.length ?? 0;
	const colliderCount = model.colliders?.length ?? 0;
	const hasVisibleGeometry = cuboidCount > 0 || quadCount > 0;

	return (
		<>
			<Breadcrumbs
				items={[
					{ label: 'Home', href: '/' },
					{ label: 'Block Models', href: '/block-models' },
					{ label: name }
				]}
				className="mx-auto -mb-6 w-full max-w-294"
			/>
			<div className="container mx-auto flex w-full max-w-294 flex-col gap-10 ns-dialog p-4 2xl:block 2xl:space-y-10">
				<div className="mx-auto -mt-6 mb-0 w-full max-w-120 2xl:float-right 2xl:mt-0 2xl:ml-6">
					<BlockModelRender model={model} />
				</div>

				<h1 className="-order-1 flex items-center gap-2 pb-4 text-4xl font-bold pixel-shadow md:text-5xl">
					<div className="flex size-18 items-center justify-center ns-borderless-slot">
						{hasVisibleGeometry ? (
							<Img
								src={`/previews/models/${model.id}.webp`}
								alt={name}
								fallback="/previews/blocks/missing.webp"
								className="size-16"
							/>
						) : (
							<span className="text-center text-xs text-muted">
								Collider only
							</span>
						)}
					</div>
					{name}
				</h1>

				<section className="flex flex-col gap-4">
					<h2 className="text-3xl font-bold text-dark-aqua pixel-shadow">
						Geometry:
					</h2>
					<ul className="list-inside list-disc">
						<li>
							{cuboidCount} cuboid{cuboidCount === 1 ? '' : 's'}
						</li>
						<li>
							{quadCount} quad{quadCount === 1 ? '' : 's'}
						</li>
						<li>
							{colliderCount} collider{colliderCount === 1 ? '' : 's'}
							{model.colliders?.length ? (
								<ul className="ml-6 list-inside list-[circle]">
									{model.colliders.map((collider, index) => (
										<li key={`${collider.type}-${index}`}>{collider.type}</li>
									))}
								</ul>
							) : null}
						</li>
					</ul>
				</section>

				{modelBlocks.length > 0 && (
					<section className="flex flex-col gap-4">
						<h2 className="text-3xl font-bold text-dark-aqua pixel-shadow">
							Used by:
						</h2>
						<p>{name} is used by the following blocks:</p>
						<ScrollArea offset={32} contentClassName="flex w-max gap-3">
							{modelBlocks.map(block => (
								<BlockSlot key={block.id} block={block} />
							))}
						</ScrollArea>
					</section>
				)}

				<JsonData data={model} />
			</div>
		</>
	);
};

export default Page;
