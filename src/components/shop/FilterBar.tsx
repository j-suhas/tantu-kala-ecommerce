/**
 * Shop filter island (L1-1b; LLD-03 section 4, CAT-2, CAT-2a, CAT-2b). Hydrated with client:idle.
 * Server-rendered, the chips are plain links to the landing pages, so the page works without
 * JavaScript. Once hydrated it hides and re-orders the cards that are already in the page.
 * All matching, counts, sorting and the empty state come from src/lib/filters.ts; URLs from urls.ts.
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import type { ProductSummary } from '../../lib/catalog';
import { applyFilters, chipCounts, emptyState, groupForOccasion, isChipDisabled, type ChipKind } from '../../lib/filters';
import { parseShopQuery, shop, type ShopState, type SiteIndex, type Sort } from '../../lib/urls';

interface Opt { slug: string; label: string }

interface Props {
  /** The few fields the filter functions read (see shopData.ts); cast because names and images are not needed here. */
  catalog: unknown[];
  index: SiteIndex;
  /** The state the page itself stands for (`/shop/jewellery/` is types: jewellery). */
  base: ShopState;
  types: Opt[];
  occasions: Opt[];
  canNew: boolean;
  customHref: string;
}

const SORT_LABELS: Record<Sort, string> = {
  featured: 'Featured',
  'price-asc': 'Price, low to high',
  'price-desc': 'Price, high to low',
  new: 'Newest',
};

const plural = (n: number) => `${n} ${n === 1 ? 'piece' : 'pieces'}`;

function toggled(state: ShopState, kind: ChipKind, slug: string): ShopState {
  const key = kind === 'type' ? 'types' : 'occasions';
  const has = state[key].includes(slug);
  return { ...state, [key]: has ? state[key].filter((s) => s !== slug) : [...state[key], slug] };
}

/** A plain click only: a new-tab or modified click keeps the normal link behaviour. */
const plainClick = (e: MouseEvent) => e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;

export default function FilterBar(props: Props) {
  const { index, base, types, occasions, canNew, customHref } = props;
  const catalog = props.catalog as ProductSummary[];
  const [state, setState] = useState<ShopState>(base);
  const [ready, setReady] = useState(false);
  const [why, setWhy] = useState('');
  const scope = useRef<Set<string>>(new Set());
  const nodes = useRef<Map<string, HTMLElement>>(new Map());

  const label = (slug: string) => [...types, ...occasions].find((o) => o.slug === slug)?.label ?? slug;
  const results = applyFilters(catalog, state);
  const counts = chipCounts(catalog, state, { types: types.map((t) => t.slug), occasions: occasions.map((o) => o.slug) });

  /** Change the filters. A choice the page has no cards for goes to the right URL instead (LLD-03 4.5). */
  function go(next: ShopState) {
    if (applyFilters(catalog, next).some((p) => !scope.current.has(p.slug))) {
      window.location.assign(shop(next, index));
      return;
    }
    window.history.pushState({ tkShop: next }, '', shop(next, index));
    setWhy('');
    setState(next);
  }

  // Once: find the cards, read the URL, listen for Back and Forward.
  useEffect(() => {
    const found = document.querySelectorAll<HTMLElement>('[data-shop-grid] [data-slug]');
    found.forEach((el) => {
      nodes.current.set(el.dataset.slug!, el);
      scope.current.add(el.dataset.slug!);
    });
    const pageIsShopRoot = base.types.length === 0 && base.occasions.length === 0;
    // A landing page keeps its own filters; a stray query string there may only change the sort.
    const fromQuery = window.location.search ? parseShopQuery(window.location.search, index).state : null;
    const start = !fromQuery ? base : pageIsShopRoot ? fromQuery : { ...base, sort: fromQuery.sort };
    window.history.replaceState({ tkShop: start }, '');
    setState(start);
    setReady(true);
    const onPop = (e: PopStateEvent) => {
      setWhy('');
      setState((e.state && e.state.tkShop) || base);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // Show, hide and re-order the real cards after every change.
  useEffect(() => {
    if (!ready) return;
    const { main, also } = groupForOccasion(results, state);
    const order = [...main, ...also].map((p) => p.slug);
    const shown = new Set(order);
    nodes.current.forEach((el, slug) => {
      el.hidden = !shown.has(slug);
    });
    document.querySelectorAll<HTMLElement>('[data-shop-grid]').forEach((grid) => {
      for (const slug of order) {
        const el = nodes.current.get(slug);
        if (el && el.parentElement === grid) grid.appendChild(el);
      }
      const section = grid.closest<HTMLElement>('[data-shop-section]');
      if (section) section.hidden = !order.some((slug) => nodes.current.get(slug)?.parentElement === grid);
    });
  }, [state, ready]);

  const active = state.types.length + state.occasions.length;
  const chosen = [...state.types, ...state.occasions].map(label).join(', ');
  const chosenAnd = [...state.types, ...state.occasions].map(label).join(' and ');
  const empty = results.length === 0 ? emptyState(state, catalog) : null;
  const sorts: Sort[] = canNew ? ['featured', 'price-asc', 'price-desc', 'new'] : ['featured', 'price-asc', 'price-desc'];

  function chip(kind: ChipKind, o: Opt) {
    const selected = (kind === 'type' ? state.types : state.occasions).includes(o.slug);
    const off = isChipDisabled(counts, kind, o.slug, state);
    const n = (kind === 'type' ? counts.types : counts.occasions)[o.slug] ?? 0;
    const next = toggled(state, kind, o.slug);
    return (
      <li key={o.slug}>
        <a
          class={off ? 'sh-chip off' : 'sh-chip'}
          href={off ? '#fb-why' : shop(next, index)}
          aria-current={selected ? 'true' : undefined}
          aria-disabled={off ? 'true' : undefined}
          data-testid={`chip-${kind}-${o.slug}`}
          onKeyDown={(e) => {
            // Space on a link scrolls the page; on a chip it should act like a button.
            if (e.key === ' ') {
              e.preventDefault();
              e.currentTarget.click();
            }
          }}
          onClick={(e) => {
            if (!ready || !plainClick(e)) return;
            e.preventDefault();
            if (off) {
              const others = [...state.types, ...state.occasions].map(label).join(', ');
              setWhy(others ? `Nothing for ${o.label} with ${others} yet.` : `Nothing for ${o.label} yet.`);
              return;
            }
            go(next);
          }}
        >
          {o.label} <span class="n">{n}</span>
        </a>
      </li>
    );
  }

  return (
    <div class="sh-bar" data-testid="filter-bar">
      <details class="sh-filters">
        <summary data-testid="filter-toggle">{active ? `Filter and sort (${active})` : 'Filter and sort'}</summary>
        <div class="sh-panel">
          <div class="sh-group">
            <p class="sh-label" id="fb-type">Type</p>
            <ul class="sh-chips" aria-labelledby="fb-type">{types.map((o) => chip('type', o))}</ul>
          </div>
          <div class="sh-group">
            <p class="sh-label" id="fb-occasion">Occasion</p>
            <ul class="sh-chips" aria-labelledby="fb-occasion">{occasions.map((o) => chip('occasion', o))}</ul>
          </div>
          <div id="fb-why" class="sh-why" tabIndex={-1}>
            <p role="status">{why || 'Dimmed choices have no pieces yet for what you picked.'}</p>
            <a class="sh-link" href={customHref}>Start a custom order</a>
          </div>
          {/* The sort box needs script, so it stays hidden until the island is ready. */}
          <div class="sh-group" hidden={!ready}>
            <label class="sh-label" for="fb-sort">Sort by</label>
            <select
              id="fb-sort"
              class="sh-select"
              value={state.sort}
              data-testid="sort"
              onChange={(e) => go({ ...state, sort: (e.currentTarget.value as Sort) })}
            >
              {sorts.map((s) => (
                <option value={s} key={s}>{SORT_LABELS[s]}</option>
              ))}
            </select>
          </div>
          {active > 0 && (
            <a
              class="sh-link"
              href={shop({ types: [], occasions: [], sort: state.sort }, index)}
              data-testid="clear-all"
              onClick={(e) => {
                if (!ready || !plainClick(e)) return;
                e.preventDefault();
                go({ types: [], occasions: [], sort: state.sort });
              }}
            >
              Clear all
            </a>
          )}
        </div>
      </details>
      <p class="sh-live" role="status" aria-live="polite" data-testid="live">
        Showing <strong>{plural(results.length)}</strong>
        {chosen ? `: ${chosen}` : ''}
      </p>
      {empty && (
        <section class="sh-empty" aria-labelledby="fb-empty-h" data-testid="empty-state">
          <h2 id="fb-empty-h">{active > 1 ? `Nothing matches ${chosenAnd} yet` : `Nothing for ${chosen} yet`}</h2>
          <p>{active > 1 ? 'Take one filter off to see pieces' : 'See what we have now'}, or ask us to make something new.</p>
          <div class="sh-btns">
            {empty.suggestions
              .filter((s) => s.count > 0 && active > 1) /* one filter: the button below already says the same */
              .map((s) => (
                <a
                  key={`${s.kind}-${s.slug}`}
                  class="sh-btn secondary"
                  href={shop(s.state, index)}
                  onClick={(e) => {
                    if (!ready || !plainClick(e)) return;
                    e.preventDefault();
                    go(s.state);
                  }}
                >
                  Remove {label(s.slug)}: {plural(s.count)}
                </a>
              ))}
            <a
              class="sh-btn"
              href={shop(empty.clearAll.state, index)}
              onClick={(e) => {
                if (!ready || !plainClick(e)) return;
                e.preventDefault();
                go(empty.clearAll.state);
              }}
            >
              {active > 1 ? 'Clear all' : 'See all pieces'}: {plural(empty.clearAll.count)}
            </a>
          </div>
          <a class="sh-link" href={customHref}>Start a custom order</a>
        </section>
      )}
    </div>
  );
}
