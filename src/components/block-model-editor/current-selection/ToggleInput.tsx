import cn from 'classnames';

import Button from '#components/styled/Button.tsx';

const ToggleInput = ({
	label,
	value = false,
	onChange
}: {
	label: string;
	value?: boolean;
	onChange: (value: boolean) => void;
}) => (
	<Button
		variant={value ? 'positive' : 'negative'}
		onClick={() => onChange(!value)}
		className={cn('grow')}
	>
		{label}: <span className="text-icon">{value ? 'Yes' : 'No'}</span>
	</Button>
);

export default ToggleInput;
