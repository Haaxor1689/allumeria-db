import type blocks from '#data/blocks.json';
import type craftingRecipes from '#data/crafting_recipes.json';
import type effects from '#data/effects.json';
import type entities from '#data/entities.json';
import type fluids from '#data/fluids.json';
import type items from '#data/items.json';

export type Item = (typeof items)[number];
export type Block = (typeof blocks)[number];
export type Entity = (typeof entities)[number];
export type Fluid = (typeof fluids)[number];
export type FluidEntry = { fluid: Fluid; item: Item };
export type Effect = (typeof effects)[number];
export type Recipe = (typeof craftingRecipes)[number];
