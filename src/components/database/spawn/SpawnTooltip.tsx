import cn from 'classnames';
import { type ReactNode } from 'react';

import entities from '#data/entities.json';
import { toDisplayName } from '#utils/index.ts';
import type { SpawnEntry } from '#utils/spawn.ts';

import CreatureSlot from '../creature/CreatureSlot';
import LootTooltip from '../loot/LootTooltip';

const SpawnRow = ({
	children,
	columns
}: {
	children: ReactNode;
	columns?: number;
}) => (
	<div
		className="relative z-10 grid items-start gap-2 self-start p-4"
		style={
			columns
				? { gridTemplateColumns: Array(columns).fill('min-content').join(' ') }
				: undefined
		}
	>
		<div className="absolute inset-0 ns-borderless-dialog" />
		{children}
	</div>
);

const SpawnEntries = ({
	entry,
	depth,
	totalWeight
}: {
	entry: SpawnEntry;
	depth: number;
	totalWeight?: number;
}) => {
	const entity = entities.find(entity => entity.id === entry.entity);
	const entries = entry.entries ?? [];
	const childrenWeight = entries.reduce(
		(total, child) => total + (child.weight ?? 0),
		0
	);
	const rows = Math.ceil(entries.length / 7);
	const columns = rows ? Math.ceil(entries.length / rows) : undefined;
	const leafGroup = entries.every(child => !child.entries?.length);
	const isLeaf = !!entity && depth > 0 && !entries.length;

	if (entry.entity && !entity && !entries.length) return null;

	const content = entity ? (
		<CreatureSlot
			creature={entity}
			tooltipExtra={
				entry.loot ? (
					<LootTooltip
						id={entry.loot}
						variant="red"
						title={toDisplayName(entry.loot)}
					/>
				) : (
					<LootTooltip id={entity.loot} variant="red" title="Drops" />
				)
			}
		/>
	) : null;

	return (
		<div className="flex flex-col items-start">
			{entry.oneOf && (
				<div className="z-0 -mb-5 ml-2 ns-btn-orange font-bold pixel-shadow">
					One Of
				</div>
			)}
			<div className="flex items-stretch">
				{isLeaf ? (
					<div className="relative z-10">{content}</div>
				) : (
					<SpawnRow
						columns={entity ? undefined : leafGroup ? columns : undefined}
					>
						{content}
						{entries.map((child, index) => (
							<SpawnEntries
								key={index}
								entry={child}
								depth={depth + 1}
								totalWeight={childrenWeight}
							/>
						))}
					</SpawnRow>
				)}
				{((entry.weight !== undefined &&
					totalWeight !== undefined &&
					totalWeight > 0) ||
					entry.biome) && (
					<div className="flex flex-col items-start justify-between">
						{entry.weight !== undefined &&
						totalWeight !== undefined &&
						totalWeight > 0 ? (
							<div className="z-0 mt-1 -mr-4 -ml-1 ns-borderless-ribbon p-3.5 pr-6 pl-2 text-xs font-bold pixel-shadow">
								{Math.round((entry.weight / totalWeight) * 100)}%
							</div>
						) : (
							<div />
						)}
						{entry.biome && (
							<div
								className={cn(
									'z-0 mb-2 -ml-5 -mr-5 ns-btn-orange pl-2 font-bold pixel-shadow [writing-mode:vertical-rl]',
									isLeaf && '[clip-path:inset(0_0_0_--spacing(5))]'
								)}
							>
								Biome: {toDisplayName(entry.biome)}
							</div>
						)}
					</div>
				)}
			</div>
		</div>
	);
};

const SpawnTooltip = ({ table }: { table: SpawnEntry }) => (
	<SpawnEntries entry={table} depth={0} />
);

export default SpawnTooltip;
