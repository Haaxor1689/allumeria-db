'use client';
import cn from 'classnames';
import { usePathname } from 'next/navigation';

import { closeDialog } from '#components/styled/Dialog.tsx';
import SoundLink from '#components/styled/SoundLink.tsx';

type Props = {
	href: string;
	icon: string;
	label: string;
};

const NavLink = ({ href, icon, label }: Props) => {
	const pathname = usePathname();
	return (
		<SoundLink
			href={href}
			onClick={closeDialog}
			className={cn(
				'flex items-center grow gap-3 transparent-btn active:ns-btn-pressed hocus:ns-btn-hover font-semibold pixel-shadow select-none text-xl',
				{ 'ns-btn-active': pathname === href }
			)}
		>
			<img
				src={icon}
				alt={`${label} icon`}
				width={16}
				height={16}
				className="size-8"
			/>
			<span className="pr-3">{label}</span>
		</SoundLink>
	);
};

export default NavLink;
