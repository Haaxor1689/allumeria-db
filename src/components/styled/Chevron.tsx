import cn from 'classnames';

type Props = {
	direction: 'up' | 'down' | 'left' | 'right';
	className?: string;
};

const Chevron = ({ direction, className }: Props) => (
	<span
		aria-hidden
		className={cn(
			'inline-block text-center select-none',
			(direction === 'up' || direction === 'down') && 'rotate-90',
			className
		)}
	>
		{direction === 'left' || direction === 'up' ? '\u276E' : '\u276F'}
	</span>
);

export default Chevron;
