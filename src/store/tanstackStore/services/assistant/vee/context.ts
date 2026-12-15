/* Vee: Context */
import type { Product, ShopSettings, SizeRow } from "../../types";
import type { Look } from "../../catalog/collectionsApi";
import type { Swatch } from "./colour";
import type { Mood } from "./colour";

/** Everything Vee reads: the live catalogue and shop settings, plus this chat's memory. */
export interface VeeContext {
  products: Product[];
  settings: ShopSettings;
  chart: SizeRow[];
  looks: Look[];
  movements: { id: string; name: string }[];
  /** The shop's categories, so Vee only ever talks about real ones. */
  categories: { id: string; name: string; slug?: string }[];
  /** Whether the sale is switched on (Offers). */
  sale?: { live: boolean; percentUpTo?: number } | null;
  swatches: string[];
  /** Every colour with its hex, for the colour engine. */
  palette: Swatch[];
  session: VeeSession;
}

export interface VeeSession {
  name: string | null;
  lastSubject: Product | null;
  awaitingName: boolean;
  /** Set when the last question found no answer. */
  missed?: boolean;
  /** What she has told Vee, kept on the device so she isn't asked twice. */
  size?: string | null;
  budget?: number | null;
  colors?: string[];
  /** She was just asked what she is dressing for, so her next message is the answer. */
  pendingOutfit?: boolean;
  /** Vee just asked "how are you?", so "good" is her answer. */
  askedHowAreYou?: boolean;
  /** Her last real question (not small talk), typed into the WhatsApp link when she is stuck. */
  lastQuestion?: string | null;
  /** The reply just before this one was an outfit, so a short "in black" refines it. */
  justOutfit?: boolean;
  /** The last outfit request, so "in black" or "cheaper" can refine it. */
  lastAsk?: { subjectId?: string | null; movement?: string | null; budget?: number | null; colors?: string[]; prefer?: Mood | null; total?: number } | null;
  /** The last reply made a joke, so the next one doesn't. */
  lastWit?: boolean;
  /** This reply is about money, sizing, delivery or a problem: no jokes. */
  serious?: boolean;
}

/** ", Amina" once she has said her name, "" before. */
export const who = (ctx: VeeContext) => (ctx.session.name ? `, ${ctx.session.name}` : "");
