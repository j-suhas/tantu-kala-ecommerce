/**
 * The script and style of the festival frameworks, published only while a festival is listed: with
 * an empty list there are no paths, so neither file is built and no page asks for one.
 */
import type { APIRoute } from 'astro';
import { transformWithEsbuild } from 'vite';
import { CAMPAIGNS } from '../../config/campaigns.mjs';
import { hasLive } from '../../components/campaign/view';
import script from '../../scripts/countdown.ts?raw';
import style from '../../styles/festival.css?raw';

export function getStaticPaths() {
  return hasLive(CAMPAIGNS, Date.now()) ? [{ params: { file: 'countdown.js' } }, { params: { file: 'festival.css' } }] : [];
}

export const GET: APIRoute = async ({ params }) => {
  if (params.file === 'festival.css') return new Response(style, { headers: { 'content-type': 'text/css; charset=utf-8' } });
  const { code } = await transformWithEsbuild(script, 'countdown.ts', { minify: true });
  return new Response(code, { headers: { 'content-type': 'text/javascript; charset=utf-8' } });
};
