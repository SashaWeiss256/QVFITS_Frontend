/* Vee AI: server side */
import process from "node:process";
import { GoogleGenAI } from "@google/genai";

// The AI half of Vee, the shop's assistant. Shared by the Netlify Function
// (netlify/functions/vee.mjs) and the Vite dev server (vite.config.js), so
// the Gemini key stays on the server and never reaches the browser bundle.
// Without GEMINI_API_KEY it answers 503 and the chat uses Vee's own rules.

const MODEL = process.env.VEE_MODEL || "gemini-3.5-flash-lite";
const API = (process.env.VEE_API_BASE || "https://api.qvfits.com").replace(/\/+$/, "") + "/api/v1";
const MAX_MESSAGE = 600;
const MAX_HISTORY = 20; // the last 10 exchanges
const CATALOGUE_TTL = 5 * 60 * 1000;
const MOVEMENTS = ["gym", "run", "yoga", "golf-tennis", "swim", "lounge", "everyday"];

/* The live shop, read from the public API and kept for five minutes */

let shop = null;
let shopAt = 0;

async function get(path) {
  const res = await fetch(`${API}/${path}`, { headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error(`${path} answered ${res.status}`);
  const body = await res.json();
  return body?.data ?? body;
}

const ugx = (n) => `UGX ${Math.round(n).toLocaleString("en-UG")}`;
// The client does not want em or en dashes anywhere, the AI's words included.
const noDashes = (s) => String(s ?? "").replace(/\s*[\u2013\u2014]\s*/g, ", ");

async function loadShop() {
  if (shop && Date.now() - shopAt < CATALOGUE_TTL) return shop;
  const [products, settings, offers] = await Promise.all([
    get("catalog/products"),
    get("shop/settings"),
    get("site/offers").catch(() => null),
  ]);
  const saleOn = Boolean(offers?.sale?.live);

  const lines = products
    .filter((p) => p.status === "active" && p.type !== "kit")
    .map((p) => {
      // Colours the team has hidden never reach the shop, so not the AI either.
      const colours = p.colors.filter((_, i) => !p.colorSettings?.[p.colorIds[i]]?.hidden);
      const sizes = Object.entries(p.stock ?? {}).filter(([, n]) => n > 0).map(([s]) => s);
      const pct = saleOn ? Number(p.salePercent) || 0 : 0;
      const price = pct > 0 ? `${ugx(Math.round((p.price * (100 - pct)) / 100))} in the sale (was ${ugx(p.price)})` : ugx(p.price);
      const tags = [p.isNew && "new", p.isBestseller && "bestseller", !sizes.length && "SOLD OUT"].filter(Boolean).join(", ");
      const blurb = noDashes(p.blurb).replace(/\s+/g, " ").slice(0, 160);
      return [p.id, p.name, p.category, colours.join("/"), price, sizes.join(" ") || "none", tags, blurb, noDashes(p.fitNote ?? "")].join(" | ");
    })
    .sort();

  const s = settings ?? {};
  const facts = [
    `Shop: ${s.brand ?? "QVFITS"}, activewear and loungewear in Kampala, Uganda.`,
    s.address && `Showroom: ${s.address}${s.addressNote ? ` (${s.addressNote})` : ""}. Opens at ${s.opensAt ?? "10 AM"}.`,
    s.phone && `Phone: ${s.phone}. WhatsApp is the fastest way to reach the team.`,
    s.freeShippingOver && `Delivery: free over ${ugx(s.freeShippingOver)}; otherwise a fee by area, confirmed by the team with the order. Collection from the showroom is free.`,
    s.exchangeDays && `Returns and exchanges: within ${s.exchangeDays} days of delivery in Uganda, or 5 days if delivered outside Uganda; unworn with tags; swimwear only with the hygiene liner intact. Details at /returns.`,
    "Payment: MTN Mobile Money, Airtel Money or card.",
    "Pages: /shop, /shop/new, /shop/sale, /shop/bestsellers, /size-guide, /delivery, /returns, /track-order, /contact.",
  ].filter(Boolean);

  shop = { ids: new Set(products.map((p) => p.id)), text: `${facts.join("\n")}\n\nCATALOGUE (id | name | category | colours | price | sizes in stock | tags | about | fit):\n${lines.join("\n")}` };
  shopAt = Date.now();
  return shop;
}

/* What Vee is told */

const RULES = `You are Vee, the shop assistant and stylist for QVFITS, an activewear brand in Kampala.

How you talk:
- Warm, friendly and short: one to three sentences, like a helpful friend in the shop. British spelling.
- Never use dashes of any kind (no em dashes or en dashes). Use commas, colons or full stops instead.
- Small talk is welcome: answer it naturally, then gently steer back to helping her shop.
- If she asks whether you are a person, say honestly that you are Vee, the shop's assistant.

What you know:
- Only the shop facts and catalogue below. Never invent a piece, colour, size, price, stock level, delivery fee, date or policy.
- Quote prices in UGX exactly as listed. Say plainly when something is sold out or not carried.
- If you don't know, say so and offer the team on WhatsApp.

How you help:
- Recommend real pieces by putting their ids in productIds (up to 4, best first). Only ids from the catalogue.
- Leave productIds empty for greetings and small talk; show pieces only when she asks about products or you are recommending something.
- For sizing, ask for her usual size or her bust, waist and hip in cm, and point to /size-guide.
- When she wants a complete outfit or look, set action to "outfit" with what you know (a productId to build around, a movement from: ${MOVEMENTS.join(", ")}, colours, a budget in UGX). The shop's outfit builder will add the looks under your reply.
- Orders, payments, refunds, complaints, or anything needing a person: set handoff to true and say the team will help on WhatsApp.
- chips: up to 4 short follow up replies she might tap (under 30 characters each), written as she would say them.`;

const SCHEMA = {
  type: "object",
  properties: {
    reply: { type: "string", description: "What Vee says. One to three short sentences, no dashes." },
    productIds: { type: "array", items: { type: "string" }, maxItems: 4 },
    chips: { type: "array", items: { type: "string" }, maxItems: 4 },
    handoff: { type: "boolean" },
    action: { type: "string", enum: ["none", "outfit"] },
    outfit: {
      type: "object",
      properties: {
        productId: { type: "string" },
        movement: { type: "string", enum: MOVEMENTS },
        colors: { type: "array", items: { type: "string" } },
        budget: { type: "number" },
      },
    },
  },
  required: ["reply", "productIds", "chips", "handoff", "action"],
};

let client;
let clientKey;
const getClient = (apiKey) => {
  if (!client || clientKey !== apiKey) {
    client = new GoogleGenAI({ apiKey });
    clientKey = apiKey;
  }
  return client;
};

const isTurn = (x) => x && (x.role === "user" || x.role === "model") && typeof x.text === "string" && x.text.length > 0;

/**
 * Validates a chat request and asks Gemini for Vee's next reply.
 * @param {{ message?: unknown, history?: unknown, shopper?: { name?: string, size?: string, lastProductId?: string } }} body
 * @param {string | undefined} apiKey GEMINI_API_KEY from the server environment
 * @returns {Promise<{ status: number, data: object }>}
 */
export async function handleVeeRequest(body, apiKey) {
  if (!apiKey) return { status: 503, data: { code: "not_configured", error: "GEMINI_API_KEY is not set on the server." } };

  const message = typeof body?.message === "string" ? body.message.trim() : "";
  if (!message) return { status: 400, data: { code: "bad_request", error: "Message is required." } };
  if (message.length > MAX_MESSAGE) return { status: 413, data: { code: "too_long", error: `Please keep messages under ${MAX_MESSAGE} characters.` } };

  const history = Array.isArray(body?.history)
    ? body.history.filter(isTurn).slice(-MAX_HISTORY).map(({ role, text }) => ({ role, parts: [{ text: text.slice(0, MAX_MESSAGE * 2) }] }))
    : [];

  // What the chat already knows about her, so she isn't asked twice.
  const who = body?.shopper ?? {};
  const known = [who.name && `her name is ${String(who.name).slice(0, 30)}`, who.size && `she wears ${String(who.size).slice(0, 6)}`, who.lastProductId && `she was last looking at ${String(who.lastProductId).slice(0, 60)}`]
    .filter(Boolean)
    .join("; ");

  let live;
  try {
    live = await loadShop();
  } catch (error) {
    console.error("Vee: catalogue unavailable:", error.message);
    return { status: 502, data: { code: "catalogue_unavailable", error: "The catalogue could not be read." } };
  }

  try {
    const response = await getClient(apiKey).models.generateContent({
      model: MODEL,
      contents: [...history, { role: "user", parts: [{ text: known ? `(${known})\n${message}` : message }] }],
      config: {
        systemInstruction: `${RULES}\n\n${live.text}`,
        responseMimeType: "application/json",
        responseJsonSchema: SCHEMA,
        // Chat needs speed more than deep thought: 2.5 Flash (if VEE_MODEL picks it) takes a zero budget; Flash Lite is quick as it is.
        ...(MODEL.includes("2.5-flash") ? { thinkingConfig: { thinkingBudget: 0 } } : {}),
      },
    });

    let out;
    try {
      out = JSON.parse(response.text ?? "");
    } catch {
      return { status: 502, data: { code: "bad_reply", error: "Gemini did not return JSON." } };
    }
    const reply = noDashes(out?.reply).trim();
    if (!reply) return { status: 502, data: { code: "empty_reply", error: "Gemini returned an empty reply." } };

    const strings = (xs, n, max = 60) => (Array.isArray(xs) ? xs.filter((x) => typeof x === "string" && x.trim()).map((x) => noDashes(x).trim().slice(0, max)).slice(0, n) : []);
    const outfit = out.action === "outfit" && out.outfit && typeof out.outfit === "object"
      ? {
          productId: live.ids.has(out.outfit.productId) ? out.outfit.productId : null,
          movement: MOVEMENTS.includes(out.outfit.movement) ? out.outfit.movement : null,
          colors: strings(out.outfit.colors, 3, 40),
          budget: Number(out.outfit.budget) > 0 ? Number(out.outfit.budget) : null,
        }
      : null;

    return {
      status: 200,
      data: {
        reply,
        // Only pieces that really exist, never an invented id.
        productIds: strings(out.productIds, 4, 80).filter((id) => live.ids.has(id)),
        chips: strings(out.chips, 4, 40),
        handoff: out.handoff === true,
        action: outfit ? "outfit" : "none",
        outfit,
      },
    };
  } catch (error) {
    // The shopper's words are never logged.
    console.error("Vee: Gemini request failed:", error?.status ?? "", error?.message ?? error);
    return { status: 502, data: { code: "upstream_error", error: "Gemini request failed." } };
  }
}
