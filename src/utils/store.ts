import type {
	EventObject,
	EventPayloadMap,
	StoreContext,
	StoreExtension
} from '@xstate/store';
import { createBroadcastStorage, persist } from '@xstate/store/persist';
import {
	isHydrated,
	rehydrateStore,
	subscribeToBroadcastStorage
} from '@xstate/store/persist';
import { useEffect } from 'react';
import z from 'zod';

import { schemaParse } from '.';

export const persistExt = <
	TContext extends StoreContext,
	TEvents extends EventPayloadMap,
	TEmitted extends EventObject
>(
	name: string,
	schema: z.ZodType<TContext>
): StoreExtension<TContext, TEvents, {}, TEmitted> =>
	persist<TContext, TEvents, TEmitted>({
		name,
		storage: createBroadcastStorage({
			getItem: name => localStorage.getItem(name),
			setItem: (name, value) => localStorage.setItem(name, value),
			removeItem: name => localStorage.removeItem(name)
		}),
		skipHydration: true,
		deserialize: value => {
			const parsed = schemaParse(
				z.object({ context: schema, version: z.number() }),
				value
			);
			if (!parsed.ok) throw new Error(parsed.error);
			return parsed.data;
		},
		onError: err => console.error('Unable to access split panel sizes.', err)
	});

export const useHydrateStore = (store: {
	getSnapshot: () => any;
	send: (event: any) => void;
}) =>
	useEffect(() => {
		if (!isHydrated(store))
			void rehydrateStore(store).catch(err =>
				console.error('Unable to load store.', err)
			);
		return subscribeToBroadcastStorage(store);
		// oxlint-disable-next-line react-hooks/exhaustive-deps
	}, []);
