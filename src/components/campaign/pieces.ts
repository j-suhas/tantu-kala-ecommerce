/**
 * A festival shows only while a piece on sale has its occasion tag (D-141: frameworks hide when
 * empty). On sale means listed and not sold out; a stock of 0 is sold out.
 *
 * No imports: the content check can load this file with plain Node, to tell the owner.
 */
interface Piece {
  status?: string;
  /** `null` until the owner has a price: the shop shows such a piece as sold out. */
  price?: number | null;
  stock?: number | null;
  tags?: unknown;
}

function hasPiece(products: readonly Piece[], tag: string): boolean {
  return products.some((p) => {
    const status = String(p?.status ?? '').trim().toLowerCase().replace(/-/g, '_');
    return status !== 'hidden' && status !== 'sold_out' && p.price !== null && p.stock !== 0 && Array.isArray(p?.tags) && p.tags.includes(tag);
  });
}

export function withPieces<T extends { occasionTag: string }>(campaigns: readonly T[], products: readonly Piece[]): T[] {
  return campaigns.filter((c) => hasPiece(products, c.occasionTag));
}

/** One plain line for each festival that is still to show but hidden. A badly written entry is left to the list check. */
export function hiddenFestivalNotices(campaigns: unknown, products: readonly Piece[], now: number): string[] {
  if (!Array.isArray(campaigns)) return [];
  return campaigns.flatMap((c) => {
    const tag = c?.occasionTag;
    if (typeof tag !== 'string' || !(now < Date.parse(c.endISO)) || hasPiece(products, tag)) return [];
    return [`The festival "${c.name ?? c.id}" is hidden: no piece on sale has the tag ${tag}. Add the tag to a product.`];
  });
}
