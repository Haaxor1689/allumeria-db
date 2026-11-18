'use client';

import cn from 'classnames';
import { type MouseEvent, type ReactNode, type Ref } from 'react';

import {
	playClickSound,
	playFocusSound,
	playHoverSound
} from '#utils/useSounds.ts';

type Props = {
	'ref'?: Ref<HTMLButtonElement>;
	'variant'?: 'negative' | 'transparent';
	'type'?: 'submit';
	'aria-label'?: string;
	'onClick'?: (e: MouseEvent<HTMLButtonElement>) => void;
	'className'?: string;
	'children'?: ReactNode;
};

const ButtonCard = ({
	ref,
	variant,
	type,
	'aria-label': ariaLabel,
	onClick,
	className,
	children
}: Props) => (
	<button
		ref={ref}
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
			variant === 'negative'
				? 'ns-borderless-card-negative'
				: variant === 'transparent'
					? ''
					: 'ns-borderless-card',
			className
		)}
	>
		{children}
	</button>
);

export default ButtonCard;
