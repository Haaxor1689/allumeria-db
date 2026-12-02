import { notFound } from 'next/navigation';

import fluids from '#data/fluids.json';
import items from '#data/items.json';
import { entryOgSize, renderEntryOg } from '#server/entryOg.tsx';
import { getFluidName } from '#utils/fluid.ts';
import { getItemIcon } from '#utils/helpers.ts';

export const alt = 'AllumeriaDB fluid details';
export const size = entryOgSize;
export const contentType = 'image/png';

export const generateStaticParams = () =>
	Array.from(new Set(fluids.map(fluid => fluid.id))).map(id => ({ id }));

export default async function Image({ params }: PageProps<'/fluids/[id]'>) {
	const { id } = await params;
	const fluid = fluids.find(fluid => fluid.id === id);
	if (!fluid) notFound();

	const item = items.find(item => item.id === `fluid.${fluid.id}`);
	if (!item)
		throw new Error(
			`Fluid ${fluid.id} references missing item fluid.${fluid.id}`
		);

	return await renderEntryOg({
		name: getFluidName(fluid),
		category: 'Fluid',
		previewKind: 'item',
		images: [getItemIcon(item)]
	});
}
