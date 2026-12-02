'use client';

import Link from 'next/link';
import { type ReactNode } from 'react';

import Img from '#components/Img.tsx';
import ButtonLink from '#components/styled/ButtonLink.tsx';
import Tooltip from '#components/styled/Tooltip.tsx';
import { type Entity } from '#server/types.ts';
import { getCreatureLink, getCreatureName } from '#utils/helpers.ts';

import CreatureTooltip from './CreatureTooltip';

type Props = {
	creature: Entity;
	overlay?: ReactNode;
	tooltipExtra?: ReactNode;
};

const CreatureSlot = ({ creature, overlay, tooltipExtra }: Props) => {
	const name = getCreatureName(creature);
	const link = getCreatureLink(creature);
	return (
		<Tooltip<HTMLAnchorElement>
			tooltip={() => (
				<div className="flex flex-col items-start gap-1">
					<CreatureTooltip creature={creature} />
					{tooltipExtra}
				</div>
			)}
			actions={() => <ButtonLink href={link}>Open detail</ButtonLink>}
		>
			{props => (
				<Link
					href={link}
					aria-label={name}
					prefetch={false}
					{...props}
					className="group relative flex aspect-2/3 w-54 items-center justify-center ns-borderless-slot bg-cover hocus:ns-borderless-slot-hover tooltip-only:ns-borderless-slot!"
				>
					<Img
						src={`/previews/entities/${creature.id}.webp`}
						alt={name}
						loading="lazy"
						fetchPriority="low"
						fallback="/previews/blocks/missing.webp"
						className="w-52 group-hocus:-translate-y-1 tooltip-only:translate-y-0!"
					/>
					{overlay}
				</Link>
			)}
		</Tooltip>
	);
};

export default CreatureSlot;
