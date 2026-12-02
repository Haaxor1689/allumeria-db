import { type Metadata } from 'next';
import { notFound } from 'next/navigation';

import Breadcrumbs from '#components/Breadcrumbs.tsx';
import FluidTooltip from '#components/database/fluid/FluidTooltip.tsx';
import ItemLink from '#components/database/item/ItemLink.tsx';
import ItemSlot from '#components/database/item/ItemSlot.tsx';
import JsonData from '#components/JsonData.tsx';
import ScrollArea from '#components/styled/ScrollArea.tsx';
import TooltipEntry from '#components/TooltipEntry.tsx';
import fluids from '#data/fluids.json';
import items from '#data/items.json';
import { getFluidDescription, getFluidName } from '#utils/fluid.ts';
import { getEntrySocialMetadata } from '#utils/seo.ts';

export const generateStaticParams = () =>
	Array.from(new Set(fluids.map(fluid => fluid.id))).map(id => ({ id }));

export const generateMetadata = async ({
	params
}: PageProps<'/fluids/[id]'>): Promise<Metadata> => {
	const { id } = await params;
	const fluid = fluids.find(fluid => fluid.id === id);
	if (!fluid) return { title: 'Fluid not found' };

	const name = getFluidName(fluid);
	const description = getFluidDescription(fluid);
	return {
		title: `${name} (fluid)`,
		description,
		...getEntrySocialMetadata(name, description, `/fluids/${id}`),
		alternates: { canonical: `/fluids/${id}` }
	};
};

const Page = async ({ params }: PageProps<'/fluids/[id]'>) => {
	const { id } = await params;
	const fluid = fluids.find(fluid => fluid.id === id);
	if (!fluid) notFound();

	const item = items.find(item => item.id === `fluid.${fluid.id}`);
	if (!item)
		throw new Error(
			`Fluid ${fluid.id} references missing item fluid.${fluid.id}`
		);
	const name = getFluidName(fluid);

	return (
		<>
			<Breadcrumbs
				items={[
					{ label: 'Home', href: '/' },
					{ label: 'Fluids', href: '/fluids' },
					{ label: name }
				]}
				className="mx-auto -mb-6 w-full max-w-294"
			/>
			<div className="container mx-auto flex w-full max-w-294 flex-col gap-10 ns-dialog p-4 2xl:block 2xl:space-y-10">
				<h1 className="flex items-center gap-2 pb-4 text-4xl font-bold pixel-shadow md:text-5xl">
					<div className="flex size-18 items-center justify-center ns-borderless-slot">
						<img
							src={`/assets/items/${item.sprite ?? item.id}.webp`}
							alt={name}
							loading="lazy"
							fetchPriority="low"
							className="size-16"
						/>
					</div>
					{name}
				</h1>

				<div className="flex flex-col gap-4">
					{item && (
						<p>
							This fluid is represented by the <ItemLink item={item} /> item.
						</p>
					)}
					{fluid.mapColour && (
						<TooltipEntry icon="/custom/map_pin.png">
							Fluid color on map:{' '}
							<div
								className="size-5 border border-white"
								style={{
									backgroundColor: `rgb(${fluid.mapColour.join(',')})`
								}}
							/>
						</TooltipEntry>
					)}
					{fluid.lightEmission && (
						<TooltipEntry icon="/custom/light.webp">
							Emits light:{' '}
							<div
								className="size-5 border border-white"
								style={{
									backgroundColor: `rgb(${fluid.lightEmission.map(value => value * 256).join(',')})`
								}}
							/>
						</TooltipEntry>
					)}
				</div>

				<JsonData data={fluid} />
			</div>
		</>
	);
};

export default Page;
