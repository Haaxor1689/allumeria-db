'use client';

import { useSelector } from '@xstate/store-react';
import { Check, Copy } from 'lucide-react';
import { useMemo, useState } from 'react';
import Markdown from 'react-markdown';
import rehypeHighlight from 'rehype-highlight';

import Button from '#components/styled/Button.tsx';
import ScrollArea from '#components/styled/ScrollArea.tsx';
import { exportModel } from '#utils/blockModel.ts';

import { editorStore } from '../editorStore';

const CodeTab = () => {
	const model = useSelector(editorStore, s => s.context.model);

	const [copied, setCopied] = useState(false);
	const code = useMemo(() => (model ? exportModel(model) : ''), [model]);
	if (!model) return null;

	const handleCopy = async () => {
		try {
			await navigator.clipboard.writeText(
				JSON.stringify(
					model,
					(_key, value: unknown) =>
						value instanceof Uint8Array
							? { $type: 'Binary', $value: Array.from(value) }
							: value,
					2
				)
			);
			setCopied(true);
			setTimeout(() => setCopied(false), 2000);
		} catch (err) {
			console.error('Failed to copy raw data:', err);
		}
	};

	return (
		<ScrollArea offset={12} containerClassName="grow ns-slot relative group">
			<div className="absolute top-0 right-0 hidden justify-end gap-1 opacity-50 group-hover:flex hover:opacity-100">
				<Button
					variant="pink"
					className="flex items-center gap-1.5 text-xs"
					onClick={handleCopy}
				>
					{copied ? (
						<>
							<Check className="size-3.5 text-aqua" />
							<span>Copied!</span>
						</>
					) : (
						<>
							<Copy className="size-3.5" />
							<span>Copy code</span>
						</>
					)}
				</Button>
			</div>
			<Markdown rehypePlugins={[rehypeHighlight]}>
				{`\`\`\`csharp\n${code}\n\`\`\``}
			</Markdown>
		</ScrollArea>
	);
};

export default CodeTab;
