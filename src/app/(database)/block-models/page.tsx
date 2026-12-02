import { type Metadata } from 'next';

import Breadcrumbs from '#components/Breadcrumbs.tsx';
import QuerySearch from '#components/QuerySearch.tsx';
import blocks from '#data/blocks.json';
import { blockModels } from '#utils/blockModel.ts';
import { toDisplayName } from '#utils/index.ts';
import { createSearchCatalog } from '#utils/searchQuery.ts';

import BlockModelGrid from './BlockModelGrid';

const blocksByModel = Map.groupBy(blocks, block => block.blockModel ?? 'cube');

const blockModelSearch = createSearchCatalog({
	records: blockModels,
	getView: model => ({
		...model,
		name: toDisplayName(model.id),
		blockCount: blocksByModel.get(model.id)?.length ?? 0
	}),
	descriptions: {
		id: 'Static identifier',
		name: 'Human-readable name',
		blockCount: 'Number of blocks that use this model'
	}
});

export const metadata: Metadata = {
	title: 'Block Models',
	description:
		'Browse Allumeria block models, inspect their geometry and colliders, and find the blocks that use them.',
	alternates: { canonical: '/block-models' }
};

const Page = () => (
	<div className="mx-auto flex w-full max-w-294 flex-col gap-1">
		<Breadcrumbs
			items={[{ label: 'Home', href: '/' }, { label: 'Block Models' }]}
			className="self-start"
		/>
		<div className="my-3 grid grid-cols-1 items-start gap-3 md:grid-cols-[auto_minmax(0,1fr)] md:items-center md:gap-6">
			<h1 className="text-3xl font-bold pixel-shadow md:text-4xl">
				Block Models
			</h1>
			<QuerySearch catalog={blockModelSearch} label="Search block models" />
		</div>

		<BlockModelGrid catalog={blockModelSearch} blocksByModel={blocksByModel} />
	</div>
);

export default Page;
