'use client';

import Link from 'next/link';

import Img from '#components/Img.tsx';
import ButtonLink from '#components/styled/ButtonLink.tsx';
import Tooltip from '#components/styled/Tooltip.tsx';
import { type BlockModel } from '#utils/blockModel.ts';
import { toDisplayName } from '#utils/index.ts';

import BlockModelTooltip from './BlockModelTooltip';

const BlockModelLink = ({ model }: { model: BlockModel }) => {
	const name = toDisplayName(model.id);
	const link = `/block-models/${model.id}`;
	const hasVisibleGeometry = !!model.cuboids?.length || !!model.quads?.length;

	return (
		<Tooltip<HTMLAnchorElement>
			tooltip={() => <BlockModelTooltip model={model} />}
			actions={() => <ButtonLink href={link}>Open detail</ButtonLink>}
		>
			{props => (
				<Link
					href={link}
					className="text-aqua underline hocus:text-white"
					{...props}
				>
					<Img
						src={
							hasVisibleGeometry
								? `/previews/models/${model.id}.webp`
								: '/custom/eye_off.png'
						}
						alt=""
						fallback="/previews/blocks/missing.webp"
						className="mr-1 inline size-6 -translate-y-0.5"
					/>
					{name}
				</Link>
			)}
		</Tooltip>
	);
};

export default BlockModelLink;
