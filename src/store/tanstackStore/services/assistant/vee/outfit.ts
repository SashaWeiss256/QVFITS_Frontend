/* Vee: Outfit Builder */
import type { Product } from "../../types";
import { productSizes } from "@/utils/stockLevel";
import type { VeeContext } from "./context";
import { outfitColour, toneOf, type Mood, type Tone } from "./colour";
import { sizeFits, sizeKey } from "./helpers";
import { categoryKeyOf, plain, suits } from "./language";

/** One piece of an outfit in the colour and size it would be bought in. */
export interface OutfitPiece {
  product: Product;
  colorId: string;
  color: string;
  size: string;
}

export interface Outfit {
  /** What kind of outfit: a curated kit, or a colour mood for a custom mix. */
  kind: "kit" | Mood;
  title: string;
  /** One line on why it works. */
  reason: string;
  pieces: OutfitPiece[];
  total: number;
  /** A kit's saving against buying the pieces one by one. */
  saves?: number;
  kitId?: string;
  score: number;
}

export interface OutfitAsk {
  /** A piece to build around (she is looking at it, or named it). */
  subject?: Product | null;
  /** A movement id: gym, run, yoga, golf-tennis, swim, lounge, everyday. */
  movement?: string | null;
  budget?: number | null;
  /** Colour names she asked for; outfits lead with these when she did. */
  colors?: string[];
  /** "Bolder" or "calmer": the mood to lean towards. */
  prefer?: Mood | null;
  /** The colour of the piece she already owns, when she is building around it. */
  baseColor?: string | null;
}

/** What a piece does in an outfit: a whole look on its own, a top, a bottom, a layer over it, or something carried. */
export type Role = "full" | "top" | "bottom" | "layer" | "extra";

const ROLE_BY_CATEGORY: Record<string, Role> = {
  sets: "full", lounge: "full", jumpsuits: "full", swim: "full", gym: "full",
  tops: "top", bras: "top", bottoms: "bottom", jackets: "layer", bags: "extra",
};

export function roleOf(p: Product): Role {
  const name = plain(p.name);
  // A skort set or tennis dress is the whole look; a skort alone is a bottom.
  if (/\b(set|suit|dress|jumpsuit|bikini)\b/.test(name)) return "full";
  const byCat = ROLE_BY_CATEGORY[categoryKeyOf(p) ?? ""];
  if (byCat) return byCat;
  if (/\b(top|bra|tee|tank)\b/.test(name)) return "top";
  if (/\b(legging|short|pant|skort|jogger)s?\b/.test(name)) return "bottom";
  if (/\b(jacket|shrug|hoodie|coat)\b/.test(name)) return "layer";
  if (/\bbag\b/.test(name)) return "extra";
  return "full";
}

/**
 * The ways to complete a look, in order of preference. Each plan is a list of
 * slots (roles) to fill around the piece in hand, or from nothing. The shop
 * is mostly sets, so a set with a layer over it is as much an outfit as a top
 * and a bottom.
 */
function plansFor(subject: Product | null, movement: string | null): Role[][] {
  if (subject) {
    const r = roleOf(subject);
    const swim = categoryKeyOf(subject) === "swim";
    if (r === "full") return swim ? [["extra"]] : [["layer"], ["extra"]];
    // A top over a set works too (a wrap top over a set's bra), and the shop is mostly sets.
    if (r === "top") return [["bottom"], ["full"]];
    if (r === "bottom") return [["top"], ["top", "layer"]];
    if (r === "layer") return [["full"], ["top", "bottom"]];
    return [["full"]];
  }
  if (movement === "swim") return [["full", "extra"], ["full"]];
  if (movement === "golf-tennis") return [["full"], ["top", "bottom"]];
  return [["full", "layer"], ["top", "bottom"], ["top", "bottom", "layer"], ["full"]];
}

/** The colourways of a piece that can really be sold, in her size when she gave one. */
export function colourways(p: Product, size?: string | null) {
  const seen = new Map<string, { colorId: string; color: string; size: string }>();
  // Without her size, the most common one that is in stock stands in (M first), instead of always XS.
  const order = (s: string) => { const i = ["M", "S", "L", "XS", "XL"].indexOf(sizeKey(s).split("/")[0]); return i < 0 ? 9 : i; };
  const variants = [...(p.variants ?? [])].sort((a, b) => order(a.size) - order(b.size));
  for (const v of variants) {
    if (v.stock <= 0 || (size && !sizeFits(v.size, size))) continue;
    if (seen.has(v.colorId)) continue;
    const color = p.colors[p.colorIds.indexOf(v.colorId)];
    if (color) seen.set(v.colorId, { colorId: v.colorId, color, size: v.size });
  }
  if (seen.size || p.variants?.length) return [...seen.values()];
  // Older rows without variants: any size in stock, the first colour.
  const sz = size ? productSizes(p).find((s) => sizeFits(s, size) && p.stock[s] > 0) : productSizes(p).find((s) => p.stock[s] > 0);
  return sz && p.colorIds[0] ? [{ colorId: p.colorIds[0], color: p.colors[0], size: sz }] : [];
}

const ugx = (n: number) => `UGX ${Math.round(n).toLocaleString("en-UG")}`;

function tonesOf(pieces: OutfitPiece[], tone: (id: string) => Tone | undefined) {
  const out: Tone[] = [];
  for (const pc of pieces) {
    const t = tone(pc.colorId);
    if (!t) return null;
    out.push(t);
  }
  return out;
}

const MOOD_TITLE: Record<Mood, string> = { tonal: "Tonal", neutral: "All neutral", pop: "One pop of colour", contrast: "Bold contrast" };

/**
 * Curated kits that suit the ask: they hold the piece she is looking at, or
 * most of them share her activity. Kits are the team's own picks, so their
 * colours are trusted; they only need to be in stock in her size and in budget.
 */
export function kitOutfits(ctx: VeeContext, ask: OutfitAsk): Outfit[] {
  const size = ctx.session.size;
  const out: Outfit[] = [];
  for (const look of ctx.looks) {
    const pieces = look.items.map((id) => ctx.products.find((p) => p.id === id)).filter((p): p is Product => Boolean(p));
    if (pieces.length < 2) continue;
    const fits = (ask.subject && pieces.some((p) => p.id === ask.subject!.id)) || (ask.movement && pieces.filter((p) => suits(p, ask.movement!) > 0).length >= 2);
    if (!fits || (ask.budget && look.price > ask.budget)) continue;
    const chosen: OutfitPiece[] = [];
    for (const p of pieces) {
      const way = colourways(p, size)[0];
      if (!way) break;
      chosen.push({ product: p, ...way });
    }
    if (chosen.length !== pieces.length) continue;
    out.push({ kind: "kit", title: look.title, reason: look.note, pieces: chosen, total: look.price, saves: Math.max(0, look.separate - look.price), kitId: look.id, score: 100 });
  }
  return out.slice(0, 1);
}

/**
 * Custom outfits from any in-stock pieces. For every combination of
 * colourways the colour engine decides if it works; the best of each mood
 * (tonal, neutral, one pop, contrast) is kept, up to three, so she sees real
 * choices, not three near-copies.
 */
export function customOutfits(ctx: VeeContext, ask: OutfitAsk, limit = 3): Outfit[] {
  const size = ctx.session.size;
  const tones = new Map(ctx.palette.map((s) => [s.id, toneOf(s)]));
  const toneFor = (id: string) => tones.get(id);
  const rules = ctx.settings.assistant?.pairing;
  const subject = ask.subject ?? null;
  const mov = ask.movement ?? null;
  const wanted = (ask.colors ?? []).map((c) => c.toLowerCase());

  // Candidates for a slot: in stock in her size, in that role, suited to her activity, best suited and best selling first.
  const poolFor = (role: Role) => {
    let pool = ctx.products.filter((p) => p.type !== "kit" && p.id !== subject?.id && roleOf(p) === role && colourways(p, size).length);
    // A layer or a bag goes with anything; the main pieces must suit the activity.
    if (mov && role !== "layer" && role !== "extra") pool = pool.filter((p) => suits(p, mov) > 0);
    if (mov && role === "extra" && mov !== "swim" && mov !== "everyday") pool = [];
    // Within her budget, so the cheaper pieces are not crowded out before the totals are checked.
    if (ask.budget) pool = pool.filter((p) => p.price < ask.budget!);
    const score = (p: Product) =>
      (mov ? suits(p, mov) : 0) + (wanted.length && p.colors.some((c) => wanted.includes(c.toLowerCase())) ? 2 : 0) + (p.isBestseller ? 0.5 : 0) + (p.isNew ? 0.2 : 0) - (ask.budget ? (p.price / ask.budget) * 2 : 0);
    return pool
      .sort((a, b) => score(b) - score(a) || a.price - b.price)
      .slice(0, 6)
      .flatMap((p) => colourways(p, size).map((w) => ({ product: p, ...w })));
  };

  let ways = subject ? colourways(subject, size) : [];
  // Building around something she owns in a named colour: only that colourway, when we make it.
  if (subject && ask.baseColor) ways = ways.filter((w) => w.color.toLowerCase() === ask.baseColor!.toLowerCase()).length ? ways.filter((w) => w.color.toLowerCase() === ask.baseColor!.toLowerCase()) : ways;
  // Or the colour she asked for, when the piece comes in it.
  if (subject && wanted.length && ways.some((w) => wanted.includes(w.color.toLowerCase()))) ways = ways.filter((w) => wanted.includes(w.color.toLowerCase()));
  const bases: OutfitPiece[][] = subject ? ways.map((w) => [{ product: subject, ...w }]) : [[]];
  if (subject && !bases.length) return [];

  const found: Outfit[] = [];
  plansFor(subject, mov).forEach((plan, rank) => {
    const lists = plan.map(poolFor);
    if (lists.some((l) => !l.length)) return;
    const walk = (i: number, so: OutfitPiece[]) => {
      if (i === lists.length) {
        const names = new Set(so.map((p) => p.product.id));
        if (names.size !== so.length) return;
        const tn = tonesOf(so, toneFor);
        if (!tn) return;
        const total = so.reduce((n, p) => n + p.product.price, 0);
        if (ask.budget && total > ask.budget) return;
        const single = so.length === 1;
        const c = outfitColour(tn, rules);
        if (!c.ok) return;
        const asked = wanted.length && so.some((p) => wanted.includes(p.color.toLowerCase())) ? 1.5 : 0;
        const inMove = mov ? so.reduce((n, p) => n + Math.min(suits(p.product, mov), 3), 0) * 0.15 : 0;
        const sellers = so.filter((p) => p.product.isBestseller).length * 0.3;
        const leaning = ask.prefer && (c.mood === ask.prefer || (ask.prefer === "neutral" && c.mood === "tonal") || (ask.prefer === "contrast" && c.mood === "pop")) ? 2 : 0;
        found.push({
          kind: c.mood,
          title: single ? "Ready to wear" : MOOD_TITLE[c.mood],
          reason: single ? "Top and bottom made to match, so there is nothing to coordinate." : c.reason,
          pieces: so,
          total,
          // Earlier plans are the better kind of outfit; a set on its own is the last resort.
          score: c.score * 10 + asked + inMove + sellers + leaning - rank * 0.5 - (single ? 3 : 0),
        });
        return;
      }
      for (const cand of lists[i]) walk(i + 1, [...so, cand]);
    };
    for (const base of bases) walk(0, base);
  });

  // One of each mood, best first; then top up with the next best if moods are missing. No piece twice.
  found.sort((a, b) => b.score - a.score);
  // She asked for a colour: only looks that wear it, when there are any.
  if (wanted.length) {
    const inColour = found.filter((o) => o.pieces.some((p) => wanted.includes(p.color.toLowerCase())));
    if (inColour.length) found.splice(0, found.length, ...inColour);
  }
  const picked: Outfit[] = [];
  const usedPieces = new Set<string>();
  // The main piece changes between looks; a jacket or bag may finish more than one.
  const main = (p: OutfitPiece) => p.product.id !== subject?.id && !["layer", "extra"].includes(roleOf(p.product));
  const fresh = (o: Outfit) => o.pieces.filter(main).every((p) => !usedPieces.has(plain(p.product.name))) && (!subject || !picked.some((x) => x.pieces.map((p) => p.product.id).join() === o.pieces.map((p) => p.product.id).join()));
  const take = (o: Outfit) => { picked.push(o); o.pieces.filter(main).forEach((p) => usedPieces.add(plain(p.product.name))); };
  for (const mood of ["pop", "tonal", "neutral", "contrast"] as Mood[]) {
    const best = found.find((o) => o.kind === mood && o.pieces.length > 1 && fresh(o));
    if (best && picked.length < limit) take(best);
  }
  for (const o of found) {
    if (picked.length >= limit) break;
    if (fresh(o)) take(o);
  }
  return picked.sort((a, b) => b.score - a.score);
}

/** Kits first, then the custom mixes. */
export function buildOutfits(ctx: VeeContext, ask: OutfitAsk) {
  const kits = kitOutfits(ctx, ask);
  const custom = customOutfits(ctx, ask, kits.length ? 2 : 3);
  return { kits, custom };
}

export const outfitLine = (o: Outfit) => (o.saves ? `${ugx(o.total)}, saving ${ugx(o.saves)} as a kit` : ugx(o.total));
