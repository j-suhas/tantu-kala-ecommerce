/**
 * The shop's settings and approved reviews, for every page. Pages read them here and never from
 * src/config/settings.mjs, or a change published from the Google Sheet would reach only half the site.
 *
 * The first step of the build (scripts/pull-site-data.mjs) writes the generated file, already checked.
 * Without it the committed settings count. Import this in pages only, not in browser scripts: it would send
 * every review to every phone.
 */
import { SETTINGS } from '../config/settings.mjs';
import type { PublicReview, SiteSettings } from '../lib/types';

export interface SiteData {
  settings: SiteSettings;
  reviews: PublicReview[];
  settingsVersion: string;
  /** `fallback`: the Sheet did not answer. `sample`: made-up data, never online. */
  source: 'sheet' | 'defaults' | 'fallback' | 'sample';
}

/** The generated file if there is one, else the committed settings. Pages use the four values below. */
export function choose(found: Record<string, SiteData>): SiteData {
  const committed: SiteData = { settings: SETTINGS, reviews: [], settingsVersion: 'committed', source: 'defaults' };
  return Object.values(found)[0] ?? committed;
}

// A glob, because a plain import of a file that may be missing stops the build.
export const { settings, reviews, settingsVersion, source } = choose(
  import.meta.glob<SiteData>('./generated/site-data.json', { eager: true, import: 'default' }),
);
