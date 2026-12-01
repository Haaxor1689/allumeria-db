import { type Metadata } from 'next';

import BlockModelEditor from '#components/block-model-editor/BlockModelEditor.tsx';
import Breadcrumbs from '#components/Breadcrumbs.tsx';

export const metadata: Metadata = {
	title: 'Block Model Editor',
	description:
		'Preview custom Allumeria block models and export them as game code.',
	alternates: { canonical: '/block-model-editor' }
};

const Page = () => (
	<>
		<Breadcrumbs
			items={[{ label: 'Home', href: '/' }, { label: 'Block Model Editor' }]}
			className="mx-auto -mb-6 w-full max-w-294"
		/>

		<BlockModelEditor />
	</>
);

export default Page;
