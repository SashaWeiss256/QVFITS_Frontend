/* Fit Assistant Service */
import { getFacets } from "../catalog/categoriesApi";
import { listLooks } from "../catalog/collectionsApi";
import { listProducts } from "../catalog/productsApi";
import { getSizeChart } from "../catalog/sizeChartApi";
import { getSettings } from "../content/settingsApi";
import { getOffers } from "../marketing/offersApi";
import { askAi, spoken, type Turn } from "./vee/ai";
import type { VeeSession } from "./vee/context";
import type { Block } from "./vee/helpers";
import { buildOutfits } from "./vee/outfit";
import { setVocabulary } from "./vee/language";
import { reply } from "./vee/reply";
import { logQuestion } from "./veeQuestionsApi";

/**
 * "Vee", Quivogue's fit assistant: a real intent parser over the live
 * catalogue, stock and size chart (./vee). It is not a language model and
 * never says it is. When the site has GEMINI_API_KEY set, Gemini writes the
 * replies instead (./vee/ai, POST /ai/vee) and the rules answer whenever it
 * can't: the widget sees the same blocks either way.
 */
export type { Block as AssistantBlock };

const NAME_KEY = "qvfits:vee-name";
const MEMORY_KEY = "qvfits:vee-memory";

// What she has told Vee (name, size, budget, colours) is kept on this device so she is not asked twice; nothing else is stored.
function readMemory(): Pick<VeeSession, "size" | "budget" | "colors"> {
  try {
    return JSON.parse(window.localStorage.getItem(MEMORY_KEY) ?? "{}");
  } catch {
    return {};
  }
}
function readName() {
  try {
    return window.localStorage.getItem(NAME_KEY);
  } catch {
    return null;
  }
}
const session: VeeSession = { name: readName(), lastSubject: null, awaitingName: false, lastAsk: null, ...readMemory() };
// This visit's conversation, for the AI's context. Memory only, never stored.
let history: Turn[] = [];
// Telling Vee her name stays with the rules, which remember it on this device.
const NAMING = /\b(my name is|my name's|call me|i'?m called|this is)\b/i;

function saveMemory() {
  try {
    window.localStorage.setItem(MEMORY_KEY, JSON.stringify({ size: session.size ?? null, budget: session.budget ?? null, colors: session.colors ?? [] }));
  } catch {
    // Storage blocked: remembered for this visit only.
  }
}

/** "Forget me": clears her name, size, budget and colours from this device and from the chat. */
export function forgetMe() {
  Object.assign(session, { name: null, size: null, budget: null, colors: [], lastSubject: null, lastAsk: null });
  history = [];
  try {
    window.localStorage.removeItem(NAME_KEY);
    window.localStorage.removeItem(MEMORY_KEY);
  } catch {
    // Nothing stored to clear.
  }
}

// Everything Vee reads, gathered fresh so it always sees live stock.
async function context() {
  const [products, settings, chart, looks, facets, offers] = await Promise.all([
    listProducts(),
    getSettings(),
    getSizeChart(),
    listLooks(),
    getFacets(),
    // The sale is a nice to have: Vee still answers without it.
    getOffers().catch(() => null),
  ]);
  const categories = facets.categoryList.map(({ id, name, slug }) => ({ id, name, slug }));
  const palette = facets.colors.map((c) => ({ id: c.id, name: c.name, hex: c.swatch }));
  // Vee reads every message against the live shop's own words.
  setVocabulary({ categories, palette, products });
  return {
    products,
    settings,
    chart,
    looks,
    // Vee talks about what you train in: the terms of the Movement group.
    movements: facets.terms.filter((t) => t.groupId === "movement").map(({ id, name }) => ({ id, name })),
    swatches: facets.colors.map((c) => c.name),
    palette,
    categories,
    sale: offers?.sale ?? null,
    session,
  };
}

export async function ask(question: string): Promise<Block[]> {
  const ctx = await context();
  const before = session.name;
  session.missed = false;
  const ai = session.awaitingName || NAMING.test(question) ? null : await askAi(question, ctx, history);
  const blocks = ai ?? reply(question, ctx);
  history = [...history, { role: "user" as const, text: question.slice(0, 600) }, { role: "model" as const, text: spoken(blocks) || "(showed some options)" }].slice(-20);
  // What was asked, and whether she found an answer, for Marketing, Vee.
  logQuestion(question, !session.missed);
  saveMemory();
  if (session.name && session.name !== before) {
    try {
      window.localStorage.setItem(NAME_KEY, session.name);
    } catch {
      // Storage blocked: she's remembered for this visit only.
    }
  }
  // The chat shows its typing dots only while slow data loads.
  return blocks;
}

/** The greeting set in the dashboard, personal once she has said her name. */
export function greeting(text?: string) {
  return session.name ? `Welcome back, ${session.name}. What are we finding today?` : text || "Hey! Looking for your fit? Tell me what you train in.";
}

/**
 * Outfits built around one piece, for the product page and the bag (no chat
 * needed): the same engine Vee uses, in the size she has told Vee. Kits that
 * hold the piece come first, then custom mixes.
 */
export async function suggestOutfits(productId: string) {
  const ctx = await context();
  const subject = ctx.products.find((p) => p.id === productId);
  if (!subject || subject.type === "kit") return [];
  const { kits, custom } = buildOutfits(ctx, { subject });
  return [...kits, ...custom];
}
