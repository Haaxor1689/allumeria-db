import ScrollArea from '#components/styled/ScrollArea.tsx';

import { ShapeLayerList } from './ShapeLayersList';

const SidePanel = () => (
	<ScrollArea
		offset={28}
		containerClassName="h-full"
		contentClassName="flex flex-col gap-4 p-1"
	>
		<ShapeLayerList kind="quads" />
		<ShapeLayerList kind="cuboids" />
		<ShapeLayerList kind="colliders" />
	</ScrollArea>
);

export default SidePanel;
