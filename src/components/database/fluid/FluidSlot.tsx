'use client';

import Link from 'next/link';

import Img from '#components/Img.tsx';
import ButtonLink from '#components/styled/ButtonLink.tsx';
import Tooltip from '#components/styled/Tooltip.tsx';
import { type FluidEntry } from '#server/types.ts';
import { getFluidName } from '#utils/fluid.ts';
import { getItemIcon } from '#utils/helpers.ts';

import FluidTooltip from './FluidTooltip';

const FluidSlot = ({ fluid, item }: FluidEntry) => {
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
					aria-label={name}
					prefetch={false}
					{...props}
					className="group flex size-18 items-center justify-center ns-borderless-slot hocus:ns-borderless-slot-hover tooltip-only:ns-borderless-slot!"
				>
					<Img
						src={getItemIcon(item)}
						alt={name}
						fallback="/assets/items/missing.webp"
						loading="lazy"
						fetchPriority="low"
						className="size-16 group-hocus:-translate-y-1 tooltip-only:translate-y-0!"
					/>
				</Link>
			)}
		</Tooltip>
	);
};

export default FluidSlot;
