/* Vee: Language (from Quivogue js/assistant.js) */
import type { Product } from "../../types";
import { toneOf, type Swatch } from "./colour";

/**
 * What a shopper's words point at: category, activity, colours, budget,
 * piece, measurements. Everything is read against the live shop (its own
 * categories, colours and product names), set once per message by
 * `setVocabulary`, so a category or colour the team adds is understood the
 * moment it exists. Typos and plurals are forgiven ("legings", "jumpsuits").
 */

export interface Vocabulary {
  /** The shop's categories, as the facets list them. */
  categories: { id: string; name: string; slug?: string }[];
  palette: Swatch[];
  products: Product[];
}

let vocab: Vocabulary = { categories: [], palette: [], products: [] };

/** Reads the live shop; call before parsing a message. */
export function setVocabulary(next: Vocabulary) {
  vocab = next;
}

/* Words */

export const has = (t: string, arr: string[]) => arr.some((w) => t.includes(w));

/** Lower case, accents and punctuation gone: "Elevé" and "eleve" are one word. */
export const plain = (t: string) =>
  t.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[‘’']/g, "").replace(/[^\w\s/-]/g, " ").replace(/\s+/g, " ").trim();

/** Bare words: without stripping punctuation, "leggings?" never matches. */
export const words = (t: string) => plain(t).split(/[\s/-]+/).filter(Boolean);

const stem = (w: string) => (w.length > 4 && w.endsWith("es") && !w.endsWith("sses") ? w.slice(0, -2) : w.length > 3 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w);

/** One typo allowed in a word of five letters or more ("legings", "jumsuit"). */
function close(a: string, b: string) {
  if (a === b) return true;
  // Typos rarely hit the first letter, and allowing it reads "jacket" as "racket".
  if (Math.min(a.length, b.length) < 5 || Math.abs(a.length - b.length) > 1 || a[0] !== b[0]) return false;
  let i = 0;
  let j = 0;
  let edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++edits > 1) return false;
    if (a.length > b.length) i++;
    else if (b.length > a.length) j++;
    else { i++; j++; }
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
}

/** Whether the message says this word or phrase, allowing plurals and one typo per word. */
export function says(t: string, phrase: string) {
  const want = words(phrase).map(stem);
  if (!want.length) return false;
  const got = words(t).map(stem);
  for (let i = 0; i + want.length <= got.length; i++) {
    if (want.every((w, k) => close(got[i + k], w))) return true;
  }
  return false;
}

const saysAny = (t: string, phrases: string[]) => phrases.some((p) => says(t, p));

/* Categories */

// What people call each kind of piece. Keys are matched to the shop's own categories by id, slug or name, so only real ones are ever offered.
const CATEGORY_WORDS: Record<string, string[]> = {
  sets: ["set", "co-ord", "coord", "matching set", "two piece", "three piece", "2 piece", "3 piece", "twinset", "activewear set", "gym set", "workout set"],
  bras: ["bra", "sports bra", "bralette"],
  bottoms: ["legging", "tights", "short", "bike short", "jogger", "trouser", "bottom", "flare", "capri"],
  skorts: ["skort", "skirt", "tennis dress", "dress", "tennis skirt"],
  swim: ["swim", "swimsuit", "swimwear", "swimming costume", "bikini", "bathing suit", "beachwear", "costume", "one piece swimsuit"],
  lounge: ["lounge", "loungewear", "lounge set", "tracksuit", "sweats", "comfy", "matching tracksuit"],
  jackets: ["jacket", "shrug", "hoodie", "zip up", "coat", "layer", "outerwear"],
  tops: ["top", "tee", "t-shirt", "tshirt", "shirt", "crop top", "long sleeve", "blouse", "wrap top"],
  bags: ["bag", "handbag", "tote", "purse", "gym bag", "beach bag"],
  gym: ["gym wear", "gymwear"],
  jumpsuits: ["jumpsuit", "romper", "playsuit", "unitard", "bodysuit", "onesie", "catsuit"],
};

function categoryKey(c: { id: string; name: string; slug?: string }) {
  const keys = [c.id, c.slug, plain(c.name)].filter(Boolean).map((k) => stem(String(k)));
  return Object.keys(CATEGORY_WORDS).find((k) => keys.includes(stem(k))) ?? null;
}

/** The shop's category the message names ("bikinis" is Swimwear), by its live name, or null. */
export function findCategory(t: string) {
  const cats = vocab.categories;
  // Its own name first ("jumpsuits", "Swimwear"), then what people call it.
  // "Lounge sets" and "swim sets" are Lounge and Swimwear: Sets only when nothing more specific is said.
  const own = cats.filter((c) => says(t, c.name) || (c.slug && says(t, c.slug)));
  // An empty category ("Gym" before anything is in it) never wins over one with pieces.
  const stocked = (c: { name: string }) => vocab.products.some((p) => p.category === c.name);
  if (own.length) return (own.find((c) => categoryKey(c) !== "sets" && stocked(c)) ?? own.find(stocked) ?? own[0]).name;
  // Longest phrases first, so "lounge set" is Lounge, not Sets.
  const all = cats.flatMap((c) => {
    const key = categoryKey(c);
    return (key ? CATEGORY_WORDS[key] : []).map((w) => ({ w, name: c.name }));
  });
  all.sort((a, b) => b.w.length - a.w.length);
  return all.find(({ w }) => says(t, w))?.name ?? null;
}

/** A live category by its usual key (sets, swim, jackets), if the shop has it. */
export function categoryNamed(key: string) {
  return vocab.categories.find((c) => categoryKey(c) === key)?.name ?? null;
}

/** The usual key of a product's category (sets, swim, jackets…), or null for one the team made up. */
export function categoryKeyOf(p: Product) {
  const c = vocab.categories.find((x) => x.id === p.categoryId || x.name === p.category);
  return c ? categoryKey(c) : null;
}

/* Activities */

// Movements, not occasions: people shop activewear by what they do in it.
const MOVEMENT_WORDS: Record<string, string[]> = {
  gym: ["gym", "lift", "lifting", "weights", "squat", "train", "training", "workout", "work out", "strength", "crossfit", "hiit", "exercise", "fitness", "active wear", "activewear"],
  run: ["run", "running", "runner", "jog", "jogging", "cardio", "marathon", "treadmill", "walk", "walking", "hike", "hiking"],
  yoga: ["yoga", "pilates", "stretch", "stretching", "reformer", "barre", "flexibility", "dance", "zumba"],
  "golf-tennis": ["golf", "tennis", "padel", "court", "racket", "racquet", "pickleball"],
  swim: ["swim", "swimming", "pool", "beach", "holiday", "vacation", "island", "laps", "resort", "zanzibar", "mombasa"],
  lounge: ["lounge", "lounging", "rest day", "travel", "flight", "sofa", "at home", "chill", "chilling", "recovery", "relax", "relaxing", "cosy", "cozy"],
  everyday: ["everyday", "every day", "day to day", "errands", "school run", "casual", "daily", "weekend", "brunch", "outing", "date"],
};

export const MOVEMENT_NAMES: Record<string, string> = {
  gym: "Gym", run: "Running", yoga: "Pilates and yoga", "golf-tennis": "Tennis and golf", swim: "Swimming", lounge: "Lounge", everyday: "Everyday",
};

export function findMovement(t: string) {
  return Object.entries(MOVEMENT_WORDS).find(([, w]) => saysAny(t, w))?.[0] ?? null;
}

// What each activity is worn in, by category key, when the team hasn't tagged pieces with it.
const MOVEMENT_CATEGORIES: Record<string, string[]> = {
  gym: ["sets", "bras", "bottoms", "gym", "jumpsuits", "tops"],
  run: ["sets", "bras", "bottoms", "gym"],
  yoga: ["sets", "bras", "bottoms", "jumpsuits", "tops"],
  "golf-tennis": ["skorts"],
  swim: ["swim"],
  lounge: ["lounge", "jackets"],
  everyday: ["lounge", "jackets", "tops", "jumpsuits", "bags", "sets"],
};
// Words in a piece's own description that say what it is for.
const MOVEMENT_HINTS: Record<string, string[]> = {
  gym: ["gym", "sports bra", "compress", "sculpt", "squat", "support", "workout", "train", "active"],
  run: ["run", "sports bra", "short", "quick dry", "quick-drying", "moisture", "breathable", "support"],
  yoga: ["yoga", "pilates", "stretch", "soft", "flare", "ribbed", "ballet"],
  "golf-tennis": ["tennis", "golf", "court", "skort", "pleated"],
  swim: ["swim", "bikini", "beach"],
  lounge: ["lounge", "relaxed", "wide leg", "zip up", "cosy", "soft"],
  everyday: ["everyday", "relaxed", "zip", "layer"],
};

/**
 * How well a piece suits an activity: its tags first, then its category, then
 * what its own description says. 0 means it is not for that at all.
 */
export function suits(p: Product, movement: string) {
  if (p.termIds?.includes(movement)) return 5;
  const key = categoryKeyOf(p);
  const hay = plain(`${p.name} ${p.blurb ?? ""} ${(p.details ?? []).join(" ")} ${p.fitNote ?? ""}`);
  const hints = (MOVEMENT_HINTS[movement] ?? []).filter((h) => hay.includes(h)).length;
  const inCat = key && MOVEMENT_CATEGORIES[movement]?.includes(key);
  // Swim and bags are never gym wear, whatever the blurb says.
  if (movement !== "swim" && key === "swim") return 0;
  if (!["everyday", "swim"].includes(movement) && key === "bags") return 0;
  if (movement === "swim") return key === "swim" ? 3 : key === "bags" ? 1 : 0;
  return (inCat ? 2 : 0) + Math.min(hints, 3) * (inCat ? 0.5 : 0.4);
}

/* Colours */

const FAMILY_WORDS: Record<string, string[]> = {
  black: ["black"],
  white: ["white", "off white", "ivory"],
  cream: ["cream", "beige", "nude", "neutral", "oatmeal", "sand", "camel"],
  grey: ["grey", "gray", "charcoal", "silver", "slate"],
  brown: ["brown", "chocolate", "coffee", "mocha", "tan", "cinnamon", "khaki"],
  red: ["red", "maroon", "wine", "burgundy", "merlot"],
  pink: ["pink", "rose", "blush", "baby pink", "hot pink", "fuchsia"],
  orange: ["orange", "coral", "peach"],
  yellow: ["yellow", "lemon", "butter", "mustard", "gold"],
  green: ["green", "olive", "sage", "lime", "mint", "army", "forest", "emerald", "pistachio", "neon"],
  blue: ["blue", "navy", "sky", "teal", "aqua", "denim", "baby blue"],
  purple: ["purple", "violet", "lilac", "lavender", "periwinkle", "plum", "mauve"],
};

/** The family a colour belongs to, read from its hex, so "green" finds Sage Green and Army Green. */
function familyOf(s: Swatch) {
  const t = toneOf(s);
  const name = plain(s.name);
  const named = Object.entries(FAMILY_WORDS).find(([, ws]) => ws.some((w) => name.split(" ").includes(w)));
  if (named) return named[0];
  if (t.l < 0.22) return "black";
  if (t.c < 0.03) return t.l > 0.93 ? "white" : "grey";
  if (t.l > 0.9 && t.c < 0.06) return "cream";
  const h = t.h;
  if (h < 20 || h >= 345) return t.l < 0.5 ? "red" : "pink";
  if (h < 45) return t.l < 0.55 ? "brown" : t.c < 0.12 ? "cream" : "orange";
  if (h < 75) return t.l < 0.6 ? "brown" : "orange";
  if (h < 115) return t.l < 0.6 ? "brown" : "yellow";
  if (h < 170) return "green";
  if (h < 270) return "blue";
  if (h < 320) return "purple";
  return "pink";
}

/** The shop's colours the message asks for, by name or by family ("green" is every green). */
export function findColors(t: string, swatchNames: string[] = vocab.palette.map((s) => s.name)) {
  const out: string[] = [];
  const add = (c: string) => { if (!out.includes(c)) out.push(c); };
  // A colour's own name first ("butter yellow", "navy blue", "coffee"); a bare family word ("pink") means every pink.
  const exact = swatchNames.filter((c) => says(t, c) && !(plain(c) in FAMILY_WORDS)).sort((a, b) => b.length - a.length);
  if (exact.length) {
    exact.forEach(add);
    return out;
  }
  for (const [fam, ws] of Object.entries(FAMILY_WORDS)) {
    if (!ws.some((w) => new RegExp(`\\b${w}\\b`, "i").test(plain(t)))) continue;
    for (const s of vocab.palette) if (swatchNames.includes(s.name) && familyOf(s) === fam) add(s.name);
  }
  return out;
}

/* Money */

/** "under 200k", "below 150,000", "less than 300000", "max 250k", "150k budget", "around 100k". */
export function findBudget(t: string) {
  const m =
    t.match(/(?:under|below|less than|max|maximum|up to|within|budget(?: of| is)?|around|about|not more than|no more than|cheaper than)\s*(?:ugx|shs?)?\s*([\d,.]+)\s*(k|m)?/i) ??
    t.match(/([\d,.]+)\s*(k|m)?\s*(?:ugx|shs?)?\s*(?:budget|or less|and below|max)/i) ??
    t.match(/\b(?:i have|got|only have)\s*(?:ugx|shs?)?\s*([\d,.]+)\s*(k|m)?/i);
  if (!m) return null;
  let n = parseFloat(m[1].replace(/[,\s]/g, ""));
  if (Number.isNaN(n)) return null;
  if (m[2]?.toLowerCase() === "k") n *= 1000;
  if (m[2]?.toLowerCase() === "m") n *= 1000000;
  if (n < 1000) n *= 1000; // "under 200" almost certainly means 200k here
  return n;
}

/* Pieces */

// Words in many names that never single out a piece on their own.
const GENERIC = new Set([
  "set", "piece", "top", "active", "lounge", "bikini", "swim", "suit", "jacket", "bag", "short", "long", "pant", "zip", "zipper", "body", "wrap", "one",
  "shoulder", "the", "and", "with", "two", "three", "bra", "dress", "tennis", "skort", "jumpsuit", "form", "core", "fit", "seam", "lace", "track", "club",
  "strap", "essential", "ribbed", "hooded", "scoop", "halter", "crossback", "crisscross", "flare", "yoga", "escape", "resort", "orchid",
]);
const nameWords = (name: string) => words(name).filter((w) => w.length > 2 && !/^\d+$/.test(w));
// Colour, category and activity words ("violet", "capri", "court") never pick a piece alone either.
const everyday = () => new Set([
  ...vocab.palette.flatMap((s) => words(s.name)),
  ...Object.values(CATEGORY_WORDS).flat().flatMap(words),
  ...Object.values(MOVEMENT_WORDS).flat().flatMap(words),
].map(stem));

/**
 * The pieces the message names, best first. Distinctive name words count
 * most ("aura", "yagi", "britney"); shared ones ("orchid", "set") only break
 * ties. The same piece listed once per colour comes back as all its colours.
 */
export function findProducts(t: string, products: Product[] = vocab.products) {
  const said = words(t).map(stem);
  const hit = (w: string) => said.some((s) => close(s, stem(w)));
  const common = everyday();
  const scored = products.map((p) => {
    const ws = nameWords(p.name);
    const distinct = ws.filter((w) => !GENERIC.has(stem(w)) && !GENERIC.has(w) && !common.has(stem(w)));
    const shared = ws.filter((w) => !distinct.includes(w));
    const d = distinct.filter(hit).length;
    const c = shared.filter(hit).length;
    const whole = plain(t).includes(plain(p.name).replace(/\s+set$/, "")) ? 3 : 0;
    // A name with no distinctive word ("Ballet Wrap Top" is fine; "Active Set" is not) needs most of it said.
    const ok = d > 0 || whole > 0 || (ws.length >= 2 && c >= Math.max(2, ws.length - 1));
    return { p, score: ok ? d * 3 + c + whole : 0 };
  }).filter((x) => x.score > 0);
  if (!scored.length) return [];
  const best = Math.max(...scored.map((x) => x.score));
  return scored.filter((x) => x.score === best).map((x) => x.p);
}

/** The one piece the message names, in the colour asked for when it is listed per colour. */
export function findProduct(t: string, products: Product[] = vocab.products) {
  const found = findProducts(t, products);
  if (!found.length) return null;
  const names = new Set(found.map((p) => plain(p.name)));
  if (names.size > 1) return null;
  const colors = findColors(t);
  return found.find((p) => colors.some((c) => p.colors.includes(c))) ?? found.find((p) => Object.values(p.stock).some((n) => n > 0)) ?? found[0];
}

export function findMeasurements(t: string) {
  const grab = (labels: string[]) => {
    for (const l of labels) {
      const m = t.match(new RegExp(`${l}\\D{0,12}?(\\d{2,3}(?:\\.\\d)?)`, "i")) || t.match(new RegExp(`(\\d{2,3}(?:\\.\\d)?)\\s*(?:cm|inch|in|")?\\s*${l}`, "i"));
      if (m) return parseFloat(m[1]);
    }
    return null;
  };
  // Inches are turned to cm: the chart is in cm.
  const inches = /\binch|\bin\b|"/i.test(t);
  const cm = (v: number | null) => (v == null ? null : inches && v < 70 ? Math.round(v * 2.54) : v);
  return { bust: cm(grab(["bust", "chest", "boobs"])), waist: cm(grab(["waist"])), hip: cm(grab(["hips?", "bum"])) };
}
