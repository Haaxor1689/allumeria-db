import cn from 'classnames';

import { DatabaseLinks, ToolsLinks } from '#utils/constants.ts';
import { SoundToggle } from '#utils/useSounds.tsx';

import NavLink from './NavLink';

const Navigation = ({ className }: { className?: string }) => (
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
		<SoundToggle />
	</div>
);

export default Navigation;
