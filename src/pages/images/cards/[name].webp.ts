import { join } from 'node:path';
import type { APIRoute } from 'astro';
import sharp from 'sharp';
import { products } from '../../../data/products';
import { CARD_WIDTH, cardName } from '../../../lib/card-image';

/**
 * A small copy of the first photo of every product, for the cards (NFR-1): a listing would else load twelve photos made
 * for the whole screen. Made while the site is built, so adding a product stays one entry and its photos.
 */
export function getStaticPaths() {
  return products.map((p) => ({ params: { name: cardName(p.image) }, props: { image: p.image } }));
}

export const GET: APIRoute = async ({ props }) => {
  const file = join(process.cwd(), 'public', 'images', 'products', props.image);
  const small = await sharp(file).rotate().resize(CARD_WIDTH, CARD_WIDTH, { fit: 'cover', withoutEnlargement: true }).webp({ quality: 78 }).toBuffer();
  return new Response(new Uint8Array(small), { headers: { 'content-type': 'image/webp' } });
};
