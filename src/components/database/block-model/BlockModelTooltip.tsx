import TooltipEntry from '#components/TooltipEntry.tsx';
import { type BlockModel } from '#utils/blockModel.ts';
import { toDisplayName } from '#utils/index.ts';

type Props = {
	model: BlockModel;
	blockCount?: number;
};

const BlockModelTooltip = ({ model, blockCount }: Props) => (
	<div className="ns-dialog px-2 py-1 text-2xl">
		<p className="font-bold">{toDisplayName(model.id)}</p>
		<TooltipEntry>Cuboids: {model.cuboids?.length ?? 0}</TooltipEntry>
		<TooltipEntry>Quads: {model.quads?.length ?? 0}</TooltipEntry>
		<TooltipEntry>
			Colliders: {model.colliders?.length ?? 0}
			{model.colliders?.length
				? ` (${[...new Set(model.colliders.map(collider => collider.type))].join(', ')})`
				: ''}
		</TooltipEntry>
		{blockCount !== undefined && (
			<TooltipEntry>
				Used by {blockCount} block{blockCount === 1 ? '' : 's'}
			</TooltipEntry>
		)}
	</div>
);

export default BlockModelTooltip;
