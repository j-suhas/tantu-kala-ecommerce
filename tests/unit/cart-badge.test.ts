import { describe, expect, it } from "vitest";
import { itemCount } from "../../src/lib/cart";

const line = (qty: number) => ({ slug: "a", name: "A", price: 100, qty });

describe("cart badge count (R1-BADGE)", () => {
  it("counts a normal cart as before", () => {
    expect(itemCount([line(1)])).toBe(1);
    expect(itemCount([line(1), line(2)])).toBe(3);
    expect(itemCount([line(2), line(3)])).toBe(5);
  });

  it.each([-2, 0, 2.7, -0.4, Number.MAX_SAFE_INTEGER])("shows a whole, positive count for a stored quantity of %s", (q) => {
    const n = itemCount([line(q)]);
    expect(Number.isInteger(n)).toBe(true);
    expect(n).toBeGreaterThanOrEqual(1);
  });

  it("uses the same rule as the cart page: whole pieces, at least 1, capped", () => {
    expect(itemCount([line(-2)])).toBe(1);
    expect(itemCount([line(0)])).toBe(1);
    expect(itemCount([line(2.7)])).toBe(2);
    expect(itemCount([line(2.7), line(1)])).toBe(3);
  });
});
