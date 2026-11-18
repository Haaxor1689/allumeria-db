import cn from 'classnames';
import { type ReactNode } from 'react';

import { DatabaseLinks, ToolsLinks } from '#utils/constants.ts';

import NavLink from './NavLink';
import SoundToggle from './SoundToggle';

type Props = {
	className?: string;
	children?: ReactNode;
};

const Navigation = ({ className, children }: Props) => (
	<div className={cn('flex grow flex-col gap-3', className)}>
		<p className="-mb-2 text-xl font-semibold text-muted pixel-shadow">
			Database:
		</p>
		<nav className="ns-fade-borderless-panel/50 flex flex-col">
			{DatabaseLinks.map(item => (
				<NavLink
					key={item.href}
					href={item.href}
					icon={item.icon}
					label={item.label}
				/>
			))}
		</nav>
		<p className="-mb-2 text-xl font-semibold text-muted pixel-shadow">
			Tools:
		</p>
		<nav className="ns-fade-borderless-panel/50 flex flex-col">
			{ToolsLinks.map(item => (
				<NavLink
					key={item.href}
					href={item.href}
					icon={item.icon}
					label={item.label}
				/>
			))}
		</nav>

		<div className="flex">
			<SoundToggle />
			{children}
		</div>
	</div>
);

export default Navigation;
