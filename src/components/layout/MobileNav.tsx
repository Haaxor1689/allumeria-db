'use client';

import { type ReactNode } from 'react';

import Button from '#components/styled/Button.tsx';
import Dialog from '#components/styled/Dialog.tsx';

const MobileNav = ({ children }: { children: ReactNode }) => (
	<Dialog
		trigger={open => (
			<Button
				variant="dark"
				onClick={open}
				className="fixed right-2 bottom-2 z-1100 p-1! lg:hidden"
			>
				<img
					src="/assets/icons/icon_menu.webp"
					alt="Menu"
					className="size-11"
				/>
			</Button>
		)}
	>
		{children}
	</Dialog>
);

export default MobileNav;
