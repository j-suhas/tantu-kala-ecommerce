#!/bin/sh
# sh work/L3-1/e2e-proposed/compare-old.sh <dist of the release branch> <dist of this branch, built with 'old'>
# The content hash of a style file is kept and its name is not; script names are kept and their hashes are not.
A=$1; B=$2
echo "== files that are not the same"; diff -rq "$A" "$B"
echo "== pages that differ in more than a file name"
( cd "$A" && find . -name '*.html' ) | while read -r f; do
  cut_names() { sed -E "s#_astro/[A-Za-z_-]+\.([A-Za-z0-9_-]{8})\.css#_astro/\1.css#g; s#(_astro/[A-Za-z_-]+)\.[A-Za-z0-9_-]{8}\.js#\1.js#g" "$1"; }
  cut_names "$A/$f" > "$B.a.tmp"; cut_names "$B/$f" > "$B.b.tmp"; cmp -s "$B.a.tmp" "$B.b.tmp" || echo "$f"
done
rm -f "$B.a.tmp" "$B.b.tmp"
echo "== traces of the new checkout (nothing may follow)"
grep -rlE 'tk_cart_v2|tk_checkout|tk_last_order_v2|co-(btn|page|line|sum|notice)|Getting your bag ready|This order needs a quote|Add to your bag|order\.create|data-choice' "$B"
grep -rnoE 'ordering:"[a-z]+"' "$B"
exit 0
