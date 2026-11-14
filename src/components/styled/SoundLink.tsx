'use client';

import Link from 'next/link';
import { type ComponentProps } from 'react';

import {
	playClickSound,
	playFocusSound,
	playHoverSound
} from '#utils/useSounds.tsx';

type Props = ComponentProps<typeof Link>;

const SoundLink = ({ onPointerEnter, onFocus, onClick, ...props }: Props) => (
	<Link
		{...props}
		onPointerEnter={e => {
			playHoverSound(e);
			onPointerEnter?.(e);
		}}
		onFocus={e => {
			playFocusSound(e);
			onFocus?.(e);
		}}
		onClick={e => {
			playClickSound();
			onClick?.(e);
		}}
	/>
);

export default SoundLink;
