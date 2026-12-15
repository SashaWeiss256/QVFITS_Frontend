/* Vee AI: browser side */
import type { VeeContext } from "./context";
import { cards, chips, text, whatsapp, type Block } from "./helpers";
import { outfitReply } from "./outfitReply";

/**
 * Vee's optional AI half. When the site has GEMINI_API_KEY set, POST /ai/vee
 * (netlify/functions/vee.mjs, or the dev server) writes the reply and picks
 * real pieces; this turns that into the chat's usual blocks. Anything going
 * wrong returns null and Vee answers from her rules instead.
 */
export interface Turn {
  role: "user" | "model";
  text: string;
}

interface AiReply {
  reply: string;
  productIds: string[];
  chips: string[];
  handoff: boolean;
  action: "none" | "outfit";
  outfit: { productId: string | null; movement: string | null; colors: string[]; budget: number | null } | null;
}

const TIMEOUT = 10_000;
// No key on the site, or no function deployed: stop asking for the rest of the visit.
let off = false;

export async function askAi(message: string, ctx: VeeContext, history: Turn[]): Promise<Block[] | null> {
  if (off) return null;
  const { session } = ctx;
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), TIMEOUT);
  let out: AiReply;
  try {
    const res = await fetch("/ai/vee", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: abort.signal,
      body: JSON.stringify({
        message,
        history: history.slice(-20),
        shopper: { name: session.name ?? undefined, size: session.size ?? undefined, lastProductId: session.lastSubject?.id },
      }),
    });
    // A host without the function serves the page itself, not JSON.
    if ([404, 405, 503].includes(res.status) || !res.headers.get("content-type")?.includes("json")) {
      off = true;
      return null;
    }
    if (!res.ok) return null;
    out = await res.json();
  } catch {
    // Slow or offline: the rules answer this one.
    return null;
  } finally {
    clearTimeout(timer);
  }
  if (!out?.reply) return null;

  const picked = (out.productIds ?? []).map((id) => ctx.products.find((p) => p.id === id)).filter((p) => p !== undefined);
  if (picked[0]) session.lastSubject = picked[0];
  session.justOutfit = false;
  session.missed = false;

  const blocks: Block[] = [text(out.reply)];
  if (out.action === "outfit" && out.outfit) {
    // The shop's own outfit builder adds the looks, in her size and colours.
    const { productId, movement, colors, budget } = out.outfit;
    const looks = outfitReply(ctx, { subjectId: productId ?? session.lastSubject?.id ?? null, movement, colors, budget });
    blocks.push(...looks);
    if (!looks.some((b) => b.type === "chips") && out.chips?.length) blocks.push(chips(...out.chips));
    return blocks;
  }
  if (picked.length) blocks.push(cards(picked));
  if (out.handoff && ctx.settings.whatsapp) blocks.push(whatsapp(ctx.settings.whatsapp, message));
  if (out.chips?.length) blocks.push(chips(...out.chips));
  return blocks;
}

/** The words of a reply, for the history sent with the next message. */
export const spoken = (blocks: Block[]) =>
  blocks
    .flatMap((b) => (b.type === "text" ? b.paras : b.type === "cards" ? [`(showed: ${b.products.map((p) => p.name).join(", ")})`] : []))
    .join(" ")
    .slice(0, 1200);
