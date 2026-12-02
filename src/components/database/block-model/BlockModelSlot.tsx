'use client';

import Link from 'next/link';

import Img from '#components/Img.tsx';
import ButtonLink from '#components/styled/ButtonLink.tsx';
import Tooltip from '#components/styled/Tooltip.tsx';
import { type BlockModel } from '#utils/blockModel.ts';
import { toDisplayName } from '#utils/index.ts';

import BlockModelTooltip from './BlockModelTooltip';

type Props = {
	model: BlockModel;
	blockCount: number;
};

const BlockModelSlot = ({ model, blockCount }: Props) => {
	const name = toDisplayName(model.id);
	const link = `/block-models/${model.id}`;
	const hasVisibleGeometry = !!model.cuboids?.length || !!model.quads?.length;

	return (
		<Tooltip<HTMLAnchorElement>
			tooltip={() => (
				<BlockModelTooltip model={model} blockCount={blockCount} />
			)}
			actions={() => <ButtonLink href={link}>Open detail</ButtonLink>}
		>
			{props => (
				<Link
					href={link}
					aria-label={name}
					prefetch={false}
					{...props}
					className="group relative flex size-26 items-center justify-center ns-borderless-slot bg-cover hocus:ns-borderless-slot-hover tooltip-only:ns-borderless-slot!"
				>
					{hasVisibleGeometry ? (
						<Img
							src={`/previews/models/${model.id}.webp`}
							alt={name}
							fallback="/previews/blocks/missing.webp"
							loading="lazy"
							fetchPriority="low"
							className="size-24 group-hocus:-translate-y-1 tooltip-only:translate-y-0!"
						/>
					) : (
						<img
							src="/custom/eye_off.png"
							alt="No visible geometry"
							className="size-12"
						/>
					)}
				</Link>
			)}
		</Tooltip>
	);
};

export default BlockModelSlot;
