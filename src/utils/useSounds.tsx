'use client';

import { getDefaultStore, useAtom } from 'jotai';
import { atomWithStorage } from 'jotai/utils';
import { type FocusEvent, type PointerEvent } from 'react';

const soundsMutedAtom = atomWithStorage('sounds-muted', false);
const store = getDefaultStore();

const HOVER_SOUND = '/audio/pop.ogg';
const HOVER_VOLUME = 0.06;
const CLICK_SOUND = '/audio/button1.ogg';

const cache = new Map<string, HTMLAudioElement>();

const getAudio = (src: string) => {
	let audio = cache.get(src);
	if (!audio) {
		audio = new Audio(src);
		audio.preload = 'auto';
		cache.set(src, audio);
	}
	return audio;
};

const play = (src: string, volume = 1) => {
	if (typeof window === 'undefined' || store.get(soundsMutedAtom)) return;
	const audio = getAudio(src);
	audio.volume = volume;
	audio.currentTime = 0;
	// Browsers reject play() before the first user gesture; ignore silently.
	void audio.play().catch(() => {});
};

export const playHoverSound = (e?: PointerEvent) => {
	if (e?.pointerType === 'touch') return;
	play(HOVER_SOUND, HOVER_VOLUME);
};

export const playFocusSound = (e: FocusEvent<HTMLElement>) => {
	// Only keyboard focus; pointer focus already triggered the hover sound.
	if (!e.currentTarget.matches(':focus-visible')) return;
	play(HOVER_SOUND, HOVER_VOLUME);
};

export const playClickSound = () => play(CLICK_SOUND);

export const SoundToggle = () => {
	const [soundsMuted, setSoundsMuted] = useAtom(soundsMutedAtom);
	return (
		<button
			onClick={() => setSoundsMuted(!soundsMuted)}
			className="cursor-pointer self-start p-3 active:ns-borderless-card-pressed hocus:ns-borderless-card-hover"
		>
			<img
				src={soundsMuted ? '/custom/sound_off.png' : '/custom/sound_on.png'}
				alt={soundsMuted ? 'Unmute Sounds' : 'Mute Sounds'}
				width={16}
				height={16}
				className="size-8"
			/>
		</button>
	);
};
