/* Vee: Helpers */
import type { Product } from "../../types";
import type { Outfit } from "./outfit";
import { inStock, productSizes } from "@/utils/stockLevel";
import { formatIn } from "@/utils/formatCurrency";

export type Block =
  | { type: "text"; paras: string[] }
  | { type: "cards"; products: Product[] }
  | { type: "link"; label: string; to: string; external?: boolean }
  /** An outfit: pieces in their colours and sizes, why it works, and one tap to add it all. */
  | { type: "outfit"; outfit: Outfit }
  /** One-tap replies shown under the latest message. */
  | { type: "chips"; options: string[] };

export const text = (...paras: string[]): Block => ({ type: "text", paras: paras.filter(Boolean) });
export const cards = (products: Product[]): Block => ({ type: "cards", products });
export const outfitBlock = (outfit: Outfit): Block => ({ type: "outfit", outfit });
export const chips = (...options: string[]): Block => ({ type: "chips", options: options.filter(Boolean).slice(0, 4) });
export const link = (label: string, to: string, external = false): Block => ({ type: "link", label, to, external });

/** Vee quotes prices in shillings: the shop settles in UGX. */
export const ugx = (n: number) => formatIn({ code: "UGX", perUGX: 1, decimals: 0, display: "code" }, n);

export const pick = <T,>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)];

/** Never "every size": only the sizes carried, and what is gone said plainly. */
export function stockLine(p: Product) {
  const sizes = productSizes(p);
  const avail = sizes.filter((s) => inStock(p, s));
  if (!avail.length) return "It's fully sold out right now. I won't pretend otherwise.";
  if (avail.length === sizes.length) return `We have it in ${avail.join(", ")}.`;
  return `In stock: ${avail.join(", ")}. Sold out: ${sizes.filter((s) => !inStock(p, s)).join(", ")}.`;
}

/** A size as one word, whatever its case: "Xs" is XS. */
export const sizeKey = (s: string) => s.toUpperCase().replace(/\s+/g, "");

/** Whether a stocked size fits the one she wears: "M/L" fits an M and an L, "OS" fits everyone. */
export function sizeFits(stocked: string, wanted: string) {
  const k = sizeKey(stocked);
  return k === "OS" || k === "ONESIZE" || k.split("/").includes(sizeKey(wanted));
}

/** The sizes a piece carries that fit her, in stock or not. */
export const sizesFitting = (p: Product, wanted: string) => productSizes(p).filter((s) => sizeFits(s, wanted));

/** Did they name a size we simply don't carry for this piece? */
export function sizeGapLine(p: Product, t: string) {
  const m = t.match(/\b(xxl|xs|s|m|l|xl)\b/i);
  if (!m) return "";
  const asked = m[1].toUpperCase();
  const sizes = productSizes(p);
  const fitting = sizesFitting(p, asked);
  if (fitting.length) {
    const open = fitting.filter((s) => inStock(p, s));
    const as = (s: string) => (sizeKey(s) === asked ? "" : ` (as ${s})`);
    return open.length ? ` Yes, ${asked} is in${as(open[0])}.` : ` ${asked} is sold out at the moment.`;
  }
  return ` We don't carry this one in ${asked} at all, only ${sizes.join(", ")}.`;
}

/** "Navy Blue, Burgundy and Black". */
export const andList = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}` : xs[0] ?? "");

/** One WhatsApp link to the team, with her question already typed in when there is one. */
export const whatsapp = (number: string, question?: string, label = "Message the team on WhatsApp") =>
  link(label, `https://wa.me/${String(number).replace(/\D/g, "")}${question ? `?text=${encodeURIComponent(`Hi QVFITS, ${question.trim()}`)}` : ""}`, true);
