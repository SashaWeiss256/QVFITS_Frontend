/* Vee: Outfit Replies */
import type { Product } from "../../types";
import { anyInStock } from "@/utils/stockLevel";
import { who, type VeeContext } from "./context";
import { chips, cards, link, outfitBlock, text, ugx, type Block } from "./helpers";
import { categoryNamed, findBudget, findCategory, findColors, findMovement, has, suits } from "./language";
import { distinct } from "./looks";
import { buildOutfits, type OutfitAsk } from "./outfit";
import { say } from "./voice";

/** Sizes people give about themselves: "I'm a M", "size L", "I wear small". */
const SIZE_WORDS: Record<string, string> = { xs: "XS", s: "S", m: "M", l: "L", xl: "XL", xxl: "XXL", small: "S", medium: "M", large: "L", "extra small": "XS", "extra large": "XL" };

/** Whatever she says about herself is kept, so she is not asked twice. */
export function remember(t: string, ctx: VeeContext): boolean {
  const { session } = ctx;
  const size = t.match(/\b(?:size|i'?m an?|i am an?|i wear(?: an?)?|i take(?: an?)?|my size is|i'?m)\s+(extra small|extra large|xxl|xs|s|m|l|xl|small|medium|large)\b/i);
  if (size) session.size = SIZE_WORDS[size[1].toLowerCase()];
  // "I'm a UK 10", "size 12": read off the size chart's UK column.
  const uk = !size && t.match(/\b(?:uk|size|i'?m an?|i am an?|i wear(?: an?)?|i take(?: an?)?)\s*(?:uk\s*)?(\d{1,2})\b/i);
  if (uk) {
    const n = Number(uk[1]);
    const row = ctx.chart.find((r) => String(r.uk ?? "").split("/").map(Number).includes(n));
    if (row) session.size = String(row.size).toUpperCase();
  }
  const budget = findBudget(t);
  if (budget) session.budget = budget;
  const colors = findColors(t, ctx.swatches);
  if (colors.length) session.colors = colors;
  return Boolean(size || (uk && session.size));
}

/** Words that mean "change the last outfit": bolder, calmer, cheaper, a colour, a budget, another activity. */
const BOLDER = ["bolder", "louder", "more colour", "more color", "stand out", "statement", "pop"];
const CALMER = ["calmer", "safer", "subtle", "quiet", "neutral", "plain", "simpler", "understated"];
const CHEAPER = ["cheaper", "less expensive", "lower price", "save", "affordable"];

/** A short follow-up on the last outfit ("in black", "under 150k", "bolder"), or null if it is something else. */
export function refinement(t: string, ctx: VeeContext, afterOutfit: boolean): OutfitAsk | null {
  const last = ctx.session.lastAsk;
  // Only straight after an outfit; a new piece or category named ("sprots bra in olive") is a fresh search, not a tweak.
  if (!last || !afterOutfit || t.split(/\s+/).length > 8 || findCategory(t)) return null;
  const colors = findColors(t, ctx.swatches);
  const budget = findBudget(t);
  const movement = findMovement(t);
  const bolder = has(t, BOLDER);
  const calmer = has(t, CALMER);
  const cheaper = has(t, CHEAPER);
  if (!colors.length && !budget && !movement && !bolder && !calmer && !cheaper) return null;
  return {
    subject: movement ? null : undefined,
    subjectId: movement ? null : last.subjectId,
    movement: movement ?? last.movement,
    budget: budget ?? (cheaper && last.total ? Math.round(last.total * 0.8) : last.budget),
    colors: colors.length ? colors : last.colors,
    prefer: bolder ? "contrast" : calmer ? "neutral" : last.prefer,
  } as OutfitAsk & { subjectId?: string | null };
}

/** Kits first, then custom mixes, with a line on why each works and one tap to add it all. */
export function outfitReply(ctx: VeeContext, ask: OutfitAsk & { subjectId?: string | null }): Block[] {
  const { session } = ctx;
  const subject = ask.subject ?? ctx.products.find((p) => p.id === ask.subjectId) ?? null;
  const full: OutfitAsk = { ...ask, subject };
  const { kits, custom } = buildOutfits(ctx, full);
  const total = [...kits, ...custom][0]?.total;
  session.lastAsk = { subjectId: subject?.id ?? null, movement: ask.movement ?? null, budget: ask.budget ?? null, colors: ask.colors ?? [], prefer: ask.prefer ?? null, total };
  session.justOutfit = true;

  if (!kits.length && !custom.length) {
    // No full look fits, but never a dead end: the pieces that do suit, each wearable on its own.
    const mov = ask.movement ?? null;
    const wanted = (ask.colors ?? []).map((c) => c.toLowerCase());
    let solo = ctx.products.filter((p) => anyInStock(p) && p.name !== subject?.name && (!mov || suits(p, mov) > 0));
    if (wanted.length && solo.some((p) => p.colors.some((c) => wanted.includes(c.toLowerCase())))) solo = solo.filter((p) => p.colors.some((c) => wanted.includes(c.toLowerCase())));
    const inBudget = ask.budget ? solo.filter((p) => p.price <= ask.budget!) : solo;
    const picks = distinct((inBudget.length ? inBudget : solo).sort((a, b) => (mov ? suits(b, mov) - suits(a, mov) : 0) || a.price - b.price)).slice(0, 3);
    const why = ask.budget && !inBudget.length
      ? `A full look doesn't fit in ${ugx(ask.budget)} right now${who(ctx)}. The closest pieces start at ${ugx(Math.min(...solo.map((p) => p.price)))}:`
      : subject
        ? `I couldn't find anything in stock that I'd honestly pair with the ${subject.name}${who(ctx)}. It works on its own, and these are close in spirit:`
        : `Our sets are complete looks on their own${who(ctx)}, top and bottom made to match. These are the ones I'd pick:`;
    return [text(why), ...(picks.length ? [cards(picks)] : []), chips(ask.budget ? "A bigger budget" : "Under 200k", "Show me what's new", mov === "swim" ? "For the gym" : "For swimming")];
  }

  const out: Block[] = [];
  if (kits.length) {
    out.push(text(say(ctx, "kitIntro")), ...kits.map(outfitBlock));
    if (custom.length) out.push(text(say(ctx, "customIntro")));
  } else {
    out.push(text(`${say(ctx, "outfitIntro")}${subject ? ` (built around the ${subject.name})` : ""}`));
  }
  // Asked for bolder or calmer but the colour rules allow nothing further that way: say so, rather than repeat the same looks silently.
  const leaning = ask.prefer === "contrast" ? ["contrast", "pop"] : ask.prefer === "neutral" ? ["neutral", "tonal"] : null;
  if (leaning && custom.length && !custom.some((o) => leaning.includes(o.kind))) {
    out.push(text(ask.prefer === "contrast" ? "That is as bold as these colours go without clashing, so these are my boldest safe picks." : "These are already the calmest that are in stock."));
  }
  // Asked for a colour that none of these could use: say so plainly.
  const wanted = (ask.colors ?? []).map((c) => c.toLowerCase());
  if (wanted.length && ![...kits, ...custom].some((o) => o.pieces.some((p) => wanted.includes(p.color.toLowerCase())))) {
    out.push(text(`Nothing in ${(ask.colors ?? []).length === 1 ? (ask.colors ?? [])[0].toLowerCase() : "that colour"} works for this right now, so these are the closest.`));
  }
  out.push(...custom.map(outfitBlock));
  // Her size makes every piece shown one she can actually buy; ask once if she has not said.
  if (!session.size) out.push(text(`I have shown what is in stock${who(ctx)}. Tell me your size ("I'm a M") and I will only show pieces in it.`));
  out.push(chips("Something bolder", "Something calmer", ask.budget ? "Cheaper" : "Under 200k", session.size ? "For swimming" : "What size am I?"));
  return out;
}

/** She asked for a set, not an outfit: show the Sets in stock, and say how a set differs from a kit. */
export function setsReply(ctx: VeeContext, t = ""): Block[] {
  const name = categoryNamed("sets");
  const colors = findColors(t, ctx.swatches);
  const budget = findBudget(t);
  let sets = ctx.products.filter((p) => p.category === name && p.type !== "kit" && anyInStock(p));
  if (colors.length && sets.some((p) => colors.some((c) => p.colors.includes(c)))) sets = sets.filter((p) => colors.some((c) => p.colors.includes(c)));
  if (budget && sets.some((p) => p.price <= budget)) sets = sets.filter((p) => p.price <= budget);
  sets = distinct(sets.sort((a, b) => Number(b.isBestseller) - Number(a.isBestseller) || Number(b.isNew) - Number(a.isNew))).slice(0, 4);
  if (!sets.length) return [text("There are no sets in stock right now. I can still build you a matching outfit from separate pieces."), chips("Build me an outfit")];
  return [
    text(`A set is a top and bottom made to match, so there is nothing to coordinate${who(ctx)}.${ctx.looks.length ? " A kit is several separate pieces bundled at a lower price." : ""} Here are a few:`),
    cards(sets),
    ...(name ? [link(`See all ${name.toLowerCase()}`, `/shop/${ctx.categories.find((c) => c.name === name)?.slug ?? "sets"}`)] : []),
    chips("Build me an outfit", ctx.looks.length ? "Show me kits" : "Something for the gym", budget ? "" : "Under 150k"),
  ];
}

/** Used when she wants an outfit but gave nothing to build it on: ask the one thing needed. */
export function askActivity(ctx: VeeContext): Block[] {
  ctx.session.pendingOutfit = true;
  return [text(say(ctx, "askActivity")), chips("Gym", "Running", "Pilates and yoga", "Swimming")];
}

export type { Product };
