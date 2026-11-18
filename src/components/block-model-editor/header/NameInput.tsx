'use client';

import { useSelector } from '@xstate/store-react';
import { useState } from 'react';

import { editorStore } from '../editorStore';

let transactionCount = 0;

const NameInput = () => {
	const modelId = useSelector(editorStore, s => s.context.model?.id ?? '');
	const { getTransactionId, onFocus, onBlur } = useState(() => {
		let transactionId: string | undefined;
		return {
			getTransactionId: () => transactionId,
			onFocus: () => {
				transactionId = `typing-${++transactionCount}`;
			},
			onBlur: () => {
				transactionId = undefined;
			}
		};
	})[0];

	return (
		<input
			aria-label="Model ID"
			value={modelId}
			placeholder="custom_model"
			onFocus={onFocus}
			onBlur={onBlur}
			onChange={event =>
				editorStore.trigger.setModelId({
					id: event.target.value,
					transactionId: getTransactionId()
				})
			}
			className="grow ns-input p-1 text-2xl font-bold pixel-shadow hover:ns-input-hover focus:ns-input-active"
		/>
	);
};

export default NameInput;
