import RawData from '#components/RawData.tsx';

type Props = { data: unknown };

const JsonData = ({ data }: Props) => (
	<div className="clear-both flex flex-col gap-4">
		<h2 className="text-3xl font-bold text-dark-aqua pixel-shadow">
			JSON data:
		</h2>

		<RawData data={data} />
	</div>
);

export default JsonData;
