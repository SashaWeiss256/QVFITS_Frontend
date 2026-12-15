/* Vee: Search */
import { anyInStock } from "@/utils/stockLevel";
import type { VeeContext } from "./context";
import { matchesSearch } from "@/utils/search";
import { findBudget, findCategory, findColors, findMovement, plain, suits, words } from "./language";
import { distinct } from "./looks";

// Words that say nothing about a piece, so they never count as a match.
const FILLER = new Set([
  "about", "anything", "something", "looking", "please", "would", "could", "there", "these", "those", "which", "where", "show", "have", "want", "need",
  "really", "thing", "things", "stuff", "other", "today", "maybe", "still", "your", "yours", "what", "when", "with", "from", "that", "this", "like",
]);

/**
 * Scores every piece against what was said. A piece only counts if something
 * the shopper said actually matched it; a bestseller badge breaks ties but is
 * never a reason on its own. `loose` also counts shorter words, for the last
 * try before Vee admits she is stuck.
 */
export function search(t: string, ctx: VeeContext, limit = 3, loose = false) {
  const cat = findCategory(t);
  const occ = findMovement(t);
  const colors = findColors(t, ctx.swatches);
  const budget = findBudget(t);
  const said = words(t).filter((w) => w.length > (loose ? 3 : 4) && !FILLER.has(w));

  const scored = ctx.products
    .map((p) => {
      let s = 0;
      let signal = 0;
      if (cat && p.category === cat) { s += 5; signal++; }
      const fit = occ ? suits(p, occ) : 0;
      if (fit) { s += 1 + fit; signal++; }
      if (colors.length && colors.some((c) => p.colors.includes(c))) { s += 3; signal++; }
      if (budget && p.price <= budget) s += 2;
      if (budget && p.price > budget) s -= 6;
      if (!anyInStock(p)) s -= 3;
      const hay = plain(`${p.name} ${p.category} ${p.blurb} ${p.details.join(" ")} ${p.fabric ?? ""} ${p.fitNote ?? ""}`);
      said.forEach((w) => {
        // Close spellings count: "legings" and "seemless" still land.
        if (hay.includes(w) || matchesSearch(hay, w)) { s += 1; signal++; }
      });
      if (signal && p.isBestseller) s += 1;
      return { p, s, signal };
    })
    .filter((x) => x.signal > 0 && x.s > 0)
    .sort((a, b) => b.s - a.s);

  // A colour asked for is a must when the shop has it.
  const inColour = colors.length ? scored.filter((x) => colors.some((c) => x.p.colors.includes(c))) : [];
  const all = distinct((inColour.length ? inColour : scored).map((x) => x.p));
  return { items: all.slice(0, limit), cat, colors, budget, total: all.length };
}
