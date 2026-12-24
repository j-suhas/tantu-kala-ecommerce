/**
 * Matching, counts, sorting and empty state for the catalog (LLD-03 section 3; CAT-2, CX-4).
 * Pure and browser-safe: shared by the build (pre-sorted pages, counts in the HTML) and the
 * filter island. Only types are imported, so nothing else is pulled into the page.
 */
import type { ProductSummary } from './catalog';
import type { ShopState, Sort } from './urls';

export type ChipKind = 'type' | 'occasion';

export interface ChipCounts {
  types: Record<string, number>;
  occasions: Record<string, number>;
}

const matchType = (p: ProductSummary, state: ShopState) =>
  state.types.length === 0 || p.types.some((t) => state.types.includes(t));

const matchOccasion = (p: ProductSummary, state: ShopState) =>
  state.occasions.length === 0 || p.anyOccasion || p.occasions.some((o) => state.occasions.includes(o));

/** Any-of inside a group, both groups must match. `occasion:any` pieces match every occasion. */
export function matchProduct(p: ProductSummary, state: ShopState): boolean {
  return matchType(p, state) && matchOccasion(p, state);
}

const soldOut = (p: ProductSummary) => p.status === 'sold-out';

/** Newest first; undated pieces come after dated ones. */
function byNewest(a: ProductSummary, b: ProductSummary): number {
  if (a.addedOn && b.addedOn) return a.addedOn < b.addedOn ? 1 : a.addedOn > b.addedOn ? -1 : 0;
  return a.addedOn ? -1 : b.addedOn ? 1 : 0;
}

/**
 * Returns a new array. Sold-out last in every sort (D-50); ties keep featured order. "Featured" puts
 * the season first when the list carries `seasonRank` (`src/lib/season.ts`).
 */
export function sortProducts(list: ProductSummary[], sort: Sort): ProductSummary[] {
  const key = (a: ProductSummary, b: ProductSummary): number => {
    if (sort === 'price-asc') return a.payable - b.payable;
    if (sort === 'price-desc') return b.payable - a.payable;
    if (sort === 'new') return byNewest(a, b);
    return (a.seasonRank ?? 0) - (b.seasonRank ?? 0);
  };
  return [...list].sort(
    (a, b) => Number(soldOut(a)) - Number(soldOut(b)) || key(a, b) || a.featured - b.featured,
  );
}

export function applyFilters(catalog: ProductSummary[], state: ShopState): ProductSummary[] {
  return sortProducts(
    catalog.filter((p) => matchProduct(p, state)),
    state.sort,
  );
}

/** The "new" sort is offered only when at least one product has a date (F-3). */
export function canSortNew(catalog: ProductSummary[]): boolean {
  return catalog.some((p) => !!p.addedOn);
}

/**
 * "What would I get if I tapped this" counts. Pass `index` to include slugs no product uses,
 * so empty chips can be shown dimmed with a 0.
 */
export function chipCounts(
  catalog: ProductSummary[],
  state: ShopState,
  index?: { types: string[]; occasions: string[] },
): ChipCounts {
  const types: Record<string, number> = {};
  const occasions: Record<string, number> = {};
  for (const t of index?.types ?? []) types[t] = 0;
  for (const o of index?.occasions ?? []) occasions[o] = 0;
  for (const p of catalog) {
    if (matchOccasion(p, state)) for (const t of p.types) types[t] = (types[t] ?? 0) + 1;
    if (matchType(p, state)) {
      const os = new Set(p.occasions);
      if (p.anyOccasion) for (const o of Object.keys(occasions)) os.add(o);
      for (const o of os) occasions[o] = (occasions[o] ?? 0) + 1;
    }
  }
  return { types, occasions };
}

/** A zero-count chip is dimmed and can't be picked, but a chip already selected can always be undone (F-2). */
export function isChipDisabled(counts: ChipCounts, kind: ChipKind, slug: string, state: ShopState): boolean {
  const selected = (kind === 'type' ? state.types : state.occasions).includes(slug);
  if (selected) return false;
  return ((kind === 'type' ? counts.types : counts.occasions)[slug] ?? 0) === 0;
}

/** F-1: with an occasion chosen, its own pieces first, then the `occasion:any` pieces. Order kept. */
export function groupForOccasion(
  results: ProductSummary[],
  state: ShopState,
): { main: ProductSummary[]; also: ProductSummary[] } {
  if (state.occasions.length === 0) return { main: results, also: [] };
  const main: ProductSummary[] = [];
  const also: ProductSummary[] = [];
  for (const p of results) (p.occasions.some((o) => state.occasions.includes(o)) ? main : also).push(p);
  return { main, also };
}

export interface EmptySuggestion {
  kind: ChipKind;
  slug: string;
  /** Pieces you would get by removing just this filter. */
  count: number;
  /** The state after removing it (sort kept). */
  state: ShopState;
}

export interface EmptyState {
  suggestions: EmptySuggestion[];
  clearAll: { count: number; state: ShopState };
  /** Always true: the page links to the custom-order form. */
  customOrder: true;
}

export function emptyState(state: ShopState, catalog: ProductSummary[]): EmptyState {
  const suggestions: EmptySuggestion[] = [];
  for (const slug of state.types) {
    const next = { ...state, types: state.types.filter((t) => t !== slug) };
    suggestions.push({ kind: 'type', slug, count: catalog.filter((p) => matchProduct(p, next)).length, state: next });
  }
  for (const slug of state.occasions) {
    const next = { ...state, occasions: state.occasions.filter((o) => o !== slug) };
    suggestions.push({ kind: 'occasion', slug, count: catalog.filter((p) => matchProduct(p, next)).length, state: next });
  }
  const cleared: ShopState = { types: [], occasions: [], sort: state.sort };
  return { suggestions, clearAll: { count: catalog.length, state: cleared }, customOrder: true };
}
