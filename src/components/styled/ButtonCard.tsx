'use client';

import cn from 'classnames';
import { type MouseEvent, type ReactNode } from 'react';

import {
	playClickSound,
	playFocusSound,
	playHoverSound
} from '#utils/useSounds.tsx';

type Props = {
	'negative'?: boolean;
	'type'?: 'submit';
	'aria-label'?: string;
	'onClick'?: (e: MouseEvent<HTMLButtonElement>) => void;
	'className'?: string;
	'children'?: ReactNode;
};

const ButtonCard = ({
	negative,
	type,
	'aria-label': ariaLabel,
	onClick,
	className,
	children
}: Props) => (
	<button
		type={type ?? 'button'}
		aria-label={ariaLabel}
		onPointerEnter={playHoverSound}
		onFocus={playFocusSound}
		onClick={e => {
			playClickSound();
			onClick?.(e);
		}}
		className={cn(
			'cursor-pointer select-none font-bold pixel-shadow active:ns-borderless-card-pressed hocus:ns-borderless-card-hover p-3',
			negative ? 'ns-borderless-card-negative' : 'ns-borderless-card',
			className
		)}
	>
		{children}
	</button>
);

export default ButtonCard;
