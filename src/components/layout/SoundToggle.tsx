'use client';

import ButtonCard from '#components/styled/ButtonCard.tsx';
import { useSounds } from '#utils/useSounds.ts';

const SoundToggle = () => {
	const [soundsMuted, setSoundsMuted] = useSounds();
	return (
		<ButtonCard
			variant="transparent"
			onClick={() => setSoundsMuted(!soundsMuted)}
			className="self-start"
		>
			<img
				src={
					soundsMuted
						? '/custom/sound_off.png'
						: '/assets/icons/menu_sound.webp'
				}
				alt={soundsMuted ? 'Unmute Sounds' : 'Mute Sounds'}
				width={16}
				height={16}
				className="size-8"
			/>
		</ButtonCard>
	);
};

export default SoundToggle;
