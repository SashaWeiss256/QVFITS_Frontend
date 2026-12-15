/* Vee: Looks, Gifts And Picks */
import type { Product } from "../../types";
import { anyInStock } from "@/utils/stockLevel";
import { who, type VeeContext } from "./context";
import { categoryKeyOf, findBudget, findCategory, findColors, MOVEMENT_NAMES, plain, suits } from "./language";
import { cards, chips, text, ugx, whatsapp, type Block } from "./helpers";

// `w` is ", Amina" once she has said her name.
const OPENERS: Record<string, (w: string) => string> = {
  gym: (w) => `For the gym${w}: pieces that hold you in and stay put.`,
  run: (w) => `For running${w}: support first, and nothing that rubs.`,
  yoga: (w) => `Pilates and yoga${w}: soft hold, full range of movement.`,
  "golf-tennis": (w) => `Court and course${w}: built in shorts, so you can move.`,
  swim: (w) => `For the water${w}:`,
  lounge: (w) => `Rest day${w}. The soft stuff:`,
  everyday: (w) => `Everyday pieces${w}: train in them, live in them.`,
};

export const movementLabel = (occ: string, ctx: VeeContext) => ctx.movements.find((m) => m.id === occ)?.name ?? MOVEMENT_NAMES[occ] ?? occ;

/** One card per piece: the shop lists some pieces once per colour, and three of the same top is not a choice. */
export function distinct(items: Product[]) {
  const seen = new Set<string>();
  return items.filter((p) => {
    const k = plain(p.name);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

/** What is new, then best sellers: the honest "start here" when nothing else is known. */
export function startHere(ctx: VeeContext, n = 3) {
  const live = ctx.products.filter((p) => anyInStock(p) && p.type !== "kit");
  const rank = (p: Product) => (p.isBestseller ? 2 : 0) + (p.isNew ? 1 : 0);
  return distinct([...live].sort((a, b) => rank(b) - rank(a))).slice(0, n);
}

/** Pieces for an activity, narrowed by any category, colour or budget said. */
export function movementLook(occ: string, t: string, ctx: VeeContext): Block[] {
  const label = movementLabel(occ, ctx);
  // Only a budget said now: one from an earlier question would quietly hide pieces.
  const budget = findBudget(t);
  const colors = findColors(t, ctx.swatches);
  const cat = findCategory(t);
  let items = ctx.products
    .filter((p) => anyInStock(p) && suits(p, occ) > 0)
    .sort((a, b) => suits(b, occ) - suits(a, occ) || Number(b.isBestseller) - Number(a.isBestseller) || Number(b.isNew) - Number(a.isNew));

  if (!items.length) {
    ctx.session.missed = true;
    return [
      text(`I don't have anything for ${label.toLowerCase()} in stock right now${who(ctx)}. Here is what is new instead:`),
      cards(startHere(ctx)),
      whatsapp(ctx.settings.whatsapp, `do you have anything for ${label.toLowerCase()}?`, "Ask the team what is coming"),
    ];
  }
  if (cat) {
    const inCat = items.filter((p) => p.category === cat);
    if (inCat.length) items = inCat;
  }
  let colourNote = "";
  if (colors.length) {
    const byColor = items.filter((p) => colors.some((c) => p.colors.includes(c)));
    if (byColor.length) items = byColor;
    else colourNote = ` Nothing for ${label.toLowerCase()} comes in ${colors[0].toLowerCase()} right now, so here is the closest.`;
  }
  if (budget) {
    const under = items.filter((p) => p.price <= budget);
    if (!under.length) {
      const cheapest = [...items].sort((a, b) => a.price - b.price);
      return [
        text(`Nothing for ${label.toLowerCase()} sits under ${ugx(budget)} right now${who(ctx)}. These are the most affordable, from ${ugx(cheapest[0].price)}:`),
        cards(distinct(cheapest).slice(0, 3)),
        chips(`Build me an outfit for ${label.toLowerCase()}`, "Show me what's new", "What's on sale?"),
      ];
    }
    items = under;
  }
  // "Cheap" and "affordable" put the lowest prices first.
  if (/\b(cheap|cheapest|affordable|budget|low price)\b/.test(t)) items = [...items].sort((a, b) => a.price - b.price);
  items = distinct(items).slice(0, 4);
  // Offer a colour that is really there, not a guess.
  const colourChip = items.flatMap((p) => p.colors).find((c) => !colors.includes(c));

  return [
    text(`${OPENERS[occ]?.(who(ctx)) ?? `For ${label.toLowerCase()}${who(ctx)}:`}${colourNote}`),
    cards(items),
    text("Want me to put a full outfit together, with the colours checked?"),
    chips(`Build me an outfit for ${label.toLowerCase()}`, colourChip ? `In ${colourChip.toLowerCase()}` : "", budget ? "" : "Under 150k", "What size am I?"),
  ];
}

/** Lounge, sets and bags lead: the forgiving sizes when you don't know hers. */
export function giftPicks(t: string, ctx: VeeContext): Block[] {
  const colors = findColors(t, ctx.swatches);
  const budget = findBudget(t);
  let items = ctx.products.filter(anyInStock);
  if (colors.length) items = items.filter((p) => colors.some((c) => p.colors.includes(c)));
  if (budget) items = items.filter((p) => p.price <= budget);
  if (!items.length) {
    return [
      text(`Nothing matches that exactly${who(ctx)}. I'd rather say so than send you something wrong. Try another colour or budget, or the team can pull something for you on WhatsApp.`),
      whatsapp(ctx.settings.whatsapp, t),
    ];
  }
  const rank = (p: Product) => (["bags", "lounge", "jackets"].includes(categoryKeyOf(p) ?? "") ? 2 : 0) + (p.isBestseller ? 1 : 0) + (p.isNew ? 0.5 : 0);
  items = distinct(items.sort((a, b) => rank(b) - rank(a))).slice(0, 4);
  return [
    text(`Gifting is my favourite${who(ctx)}. ${colors.length ? `Since she loves ${colors[0].toLowerCase()}, these` : "These"} would land well:`),
    cards(items),
    text("If you don't know her size, a bag, a jacket or a lounge set is the safe bet. Mention it's a gift when the team confirms the order."),
  ];
}
