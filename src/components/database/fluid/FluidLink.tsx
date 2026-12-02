'use client';

import Link from 'next/link';

import Img from '#components/Img.tsx';
import ButtonLink from '#components/styled/ButtonLink.tsx';
import Tooltip from '#components/styled/Tooltip.tsx';
import { type FluidEntry } from '#server/types.ts';
import { getFluidName } from '#utils/fluid.ts';
import { getItemIcon } from '#utils/helpers.ts';

import FluidTooltip from './FluidTooltip';

const FluidLink = ({ fluid, item }: FluidEntry) => {
	const name = getFluidName(fluid);
	const link = `/fluids/${fluid.id}`;
	return (
		<Tooltip<HTMLAnchorElement>
			tooltip={() => <FluidTooltip fluid={fluid} />}
			actions={() => <ButtonLink href={link}>Open detail</ButtonLink>}
		>
			{props => (
				<Link
					href={link}
					className="text-aqua underline hocus:text-white"
					{...props}
				>
					<Img
						src={getItemIcon(item)}
						alt=""
						fallback="/assets/items/missing.webp"
						className="mr-1 inline size-6 -translate-y-0.5"
					/>
					{name}
				</Link>
			)}
		</Tooltip>
	);
};

export default FluidLink;
