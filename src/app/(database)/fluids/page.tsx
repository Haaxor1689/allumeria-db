import { type Metadata } from 'next';

import Breadcrumbs from '#components/Breadcrumbs.tsx';
import QuerySearch from '#components/QuerySearch.tsx';
import fluids from '#data/fluids.json';
import items from '#data/items.json';
import { type FluidEntry } from '#server/types.ts';
import { getFluidName } from '#utils/fluid.ts';
import { createSearchCatalog } from '#utils/searchQuery.ts';

import FluidGrid from './FluidGrid';

const fluidEntries: FluidEntry[] = fluids.map(fluid => {
	const item = items.find(item => item.id === `fluid.${fluid.id}`);
	if (!item)
		throw new Error(
			`Fluid ${fluid.id} references missing item fluid.${fluid.id}`
		);
	return { fluid, item };
});

const fluidSearch = createSearchCatalog({
	records: fluidEntries,
	getView: ({ fluid, item }) => ({
		...fluid,
		name: getFluidName(fluid),
		item: item.id
	}),
	descriptions: {
		id: 'String identifier',
		name: 'English fluid name',
		class: 'Class name of the fluid subclass',
		flowDelay: 'Delay between fluid flow updates in ticks',
		flowSteps: 'Number of steps the fluid flows per update',
		lightEmission: 'Light emitted by the fluid',
		mapColour: 'Fluid color on the map'
	}
});

export const metadata: Metadata = {
	title: 'Fluids',
	description:
		'Browse Allumeria fluids and inspect their flow, lighting, transparency, and map properties.',
	alternates: { canonical: '/fluids' }
};

const Page = () => (
	<div className="mx-auto flex w-full max-w-294 flex-col gap-1">
		<Breadcrumbs
			items={[{ label: 'Home', href: '/' }, { label: 'Fluids' }]}
			className="self-start"
		/>
		<div className="my-3 grid grid-cols-1 items-start gap-3 md:grid-cols-[auto_minmax(0,1fr)] md:items-center md:gap-6">
			<h1 className="text-3xl font-bold pixel-shadow md:text-4xl">Fluids</h1>
			<QuerySearch catalog={fluidSearch} label="Search fluids" />
		</div>

		<FluidGrid catalog={fluidSearch} />
	</div>
);

export default Page;
