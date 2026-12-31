import { fileURLToPath } from 'node:url';
import { defineConfig } from 'astro/config';
import { loadEnv } from 'vite';
import tailwind from '@astrojs/tailwind';
import { readFileSync } from 'node:fs';
import sitemap from '@astrojs/sitemap';
import preact from '@astrojs/preact';

// The canonical URL is env-driven (PUBLIC_SITE_URL), but custom env vars are NOT
// auto-injected at config-load time — so we read it explicitly with loadEnv, using
// the same value the app code sees. The fallback keeps the build safe if it's ever
// missing (prevents an undefined `site:`, which would break the sitemap).
const { PUBLIC_SITE_URL } = loadEnv(process.env.NODE_ENV ?? 'production', process.cwd(), 'PUBLIC_');

// Pages that carry noindex stay out of the sitemap (LLD-01 section 3). It is written after the pages, so the page itself
// says it: also a festival or type page that has no pieces yet.
let built;
const folder = { name: 'built-folder', hooks: { 'astro:config:done': ({ config }) => void (built = config.outDir) } };
const isIndexed = (page) => {
  const html = readFileSync(new URL(`.${new URL(page).pathname}index.html`, built), 'utf8');
  return !/<meta name="robots" content="noindex/.test(html);
};

// https://astro.build
export default defineConfig({
  // Used for canonical URLs, sitemap, and absolute OG image URLs.
  site: PUBLIC_SITE_URL || 'https://tantukala.embox.in',
  // applyBaseStyles:false because we ship our own base layer in src/styles/global.css
  integrations: [tailwind({ applyBaseStyles: false }), folder, sitemap({ filter: isIndexed }), preact()],
  build: { format: 'directory' },
  // Prefetch linked pages on hover for snappy catalog browsing (tiny runtime).
  prefetch: { prefetchAll: true, defaultStrategy: 'hover' },
  // The agents' working copies are in .claude/worktrees. Watching all of them, the development server in the main
  // folder never answered. The path is absolute, so a server started inside such a copy still watches its own files.
  vite: { server: { watch: { ignored: [fileURLToPath(new URL('./.claude/', import.meta.url)).replaceAll('\\', '/') + '**'] } } },
});
