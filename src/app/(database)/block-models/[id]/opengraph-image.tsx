import { notFound } from 'next/navigation';

import { entryOgSize, renderEntryOg } from '#server/entryOg.tsx';
import { blockModels } from '#utils/blockModel.ts';
import { toDisplayName } from '#utils/index.ts';

export const alt = 'AllumeriaDB block model details';
export const size = entryOgSize;
export const contentType = 'image/png';

export const generateStaticParams = () =>
	blockModels.map(model => ({ id: model.id }));

export default async function Image({
	params
}: PageProps<'/block-models/[id]'>) {
	const { id } = await params;
	const model = blockModels.find(model => model.id === id);
	if (!model) notFound();

	return await renderEntryOg({
		name: toDisplayName(model.id),
		category: 'Block Model',
		previewKind: 'block',
		images: [`/previews/models/${model.id}.webp`]
	});
}
