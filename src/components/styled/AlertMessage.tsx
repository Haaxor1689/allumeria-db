import cn from 'classnames';
import { type ReactNode } from 'react';

type Props = {
	onClose?: () => void;
	className?: string;
	children: ReactNode;
};

const AlertMessage = ({ children, onClose, className }: Props) => (
	<div
		className={cn(
			'flex gap-3 self-start bg-black/70 pr-3 text-lg font-bold',
			className
		)}
	>
		<div className="bg-alert px-4">!</div>
		<p className="shrink">{children}</p>
		{onClose && (
			<button
				onClick={onClose}
				className="-mr-1 cursor-pointer self-start pt-1"
			>
				<img
					src="/assets/icons/icon_cross.webp"
					alt="Close"
					className="size-2.75"
				/>
			</button>
		)}
	</div>
);

export default AlertMessage;
