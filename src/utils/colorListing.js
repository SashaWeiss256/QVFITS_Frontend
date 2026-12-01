/* Colour Listings */

/**
 * A product as the shop may show it: colours the admin hid are taken off
 * (their variants, their photos, their share of the stock), so they can't
 * be seen or bought, while the rest of the piece stays live. The API drops
 * them too; this keeps the shop right if it doesn't yet.
 */
export function visibleProduct(p) {
  const settings = p?.colorSettings;
  if (!settings) return p;
  const hidden = new Set(Object.entries(settings).filter(([, s]) => s?.hidden).map(([id]) => id));
  if (!hidden.size || !p.colorIds?.length) return p;
  const keep = p.colorIds.map((id, i) => ({ id, name: p.colors?.[i] })).filter((c) => !hidden.has(c.id));
  const variants = (p.variants ?? []).filter((v) => !hidden.has(v.colorId));
  const stock = Object.fromEntries(Object.keys(p.stock ?? {}).map((size) => [size, variants.filter((v) => v.size === size).reduce((n, v) => n + v.stock, 0)]));
  return {
    ...p,
    colorIds: keep.map((c) => c.id),
    colors: keep.map((c) => c.name),
    variants,
    stock,
    photos: (p.photos ?? []).filter((ph) => !ph.colorId || !hidden.has(ph.colorId)),
  };
}

/** The live pieces of a list: hidden colours off, and a piece with no colour left off too. */
export const visibleProducts = (list) =>
  (list ?? []).flatMap((p) => {
    const shown = visibleProduct(p);
    return p.colorIds?.length && !shown.colorIds.length ? [] : [shown];
  });

/**
 * The shop grid's cards: a piece whose colours are set to "own card" shows
 * one card per such colour (named, photographed and linked in that colour),
 * plus one card for its other colours if it has any. With a colour filter
 * on, only the cards in that colour show. Kits pass through.
 */
export function shopCards(list, colorFilter = []) {
  return list.flatMap((p) => {
    if (p.kind === "kit" || !p.colorSettings) return [p];
    const own = (p.colorIds ?? []).map((id, i) => ({ id, name: p.colors[i] })).filter((c) => p.colorSettings[c.id]?.ownCard);
    if (!own.length) return [p];
    const cards = own
      .filter((c) => !colorFilter.length || colorFilter.includes(c.name))
      .map((c) => ({ ...p, id: `${p.id}~${c.id}`, base: p, cardColor: c }));
    const rest = (p.colorIds ?? []).filter((id) => !own.some((c) => c.id === id));
    const restNames = rest.map((id) => p.colors[p.colorIds.indexOf(id)]);
    const showRest = rest.length && (!colorFilter.length || restNames.some((n) => colorFilter.includes(n)));
    return showRest ? [{ ...p, id: `${p.id}~rest`, base: p, cardColors: restNames }, ...cards] : cards;
  });
}
