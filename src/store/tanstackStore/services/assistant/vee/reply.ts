/* Vee: The Brain (from Quivogue js/assistant.js reply()) */
import type { Product } from "../../types";
import { anyInStock, forColorName, inStock, productSizes, saleOf } from "@/utils/stockLevel";
import { findSize } from "@/utils/sizing";
import { who, type VeeContext } from "./context";
import { andList, cards, chips, link, sizeGapLine, stockLine, text, ugx, whatsapp, type Block } from "./helpers";
import { findBudget, findCategory, findColors, findMeasurements, findMovement, findProduct, findProducts, has, plain, says, words } from "./language";
import { distinct, giftPicks, movementLook, startHere } from "./looks";
import { askActivity, outfitReply, refinement, remember, setsReply } from "./outfitReply";
import { casual, smallTalk } from "./smallTalk";
import { search } from "./search";

const FIT_LINE: Record<string, string> = { small: "runs a little small", large: "runs large", relaxed: "is cut relaxed", true: "is true to size" };

// Words after "I'm" that are never a name ("I'm looking for…", "I'm a M").
const NOT_NAMES = new Set([
  "looking", "interested", "searching", "trying", "wondering", "going", "hoping", "planning", "ready", "back", "curious", "confused", "new", "here", "just",
  "not", "so", "very", "from", "in", "after", "fine", "good", "okay", "ok", "great", "well", "tired", "size", "a", "an", "the", "buying", "shopping", "thinking",
  "pregnant", "petite", "tall", "short", "plus", "curvy", "slim", "big", "small", "medium", "large", "having", "getting", "still", "also", "sorry", "sure",
  "alright", "blessed", "amazing", "perfect", "bored", "sad", "stressed", "exhausted", "sick", "unwell", "doing", "happy", "excited", "busy", "home", "done",
]);

/** Every row of a piece the shop lists once per colour, so its colours can be named together. */
const siblings = (p: Product, products: Product[]) => products.filter((x) => plain(x.name) === plain(p.name));

/** "UGX 150,000", or the sale price beside the old one while the sale is on. */
function priceLine(p: Product, ctx: VeeContext) {
  const sale = saleOf(p, ctx.sale);
  return sale ? `${ugx(sale.now)} in the sale (was ${ugx(sale.was)}, ${sale.pct}% off)` : ugx(p.price);
}

/** "It comes in Navy Blue, Burgundy and Black." across every listing of the piece. */
function coloursLine(p: Product, ctx: VeeContext) {
  const all = [...new Set(siblings(p, ctx.products).flatMap((x) => x.colors))];
  return all.length > 1 ? ` It comes in ${andList(all)}.` : all.length ? ` It comes in ${all[0]}.` : "";
}

/** A piece she named: what it is, its price, colours and sizes. */
function aboutPiece(p: Product, t: string, ctx: VeeContext): Block[] {
  ctx.session.lastSubject = p;
  const rows = siblings(p, ctx.products);
  const asked = findColors(t, ctx.swatches);
  const inColour = asked.length ? rows.find((x) => x.colors.some((c) => asked.includes(c))) : null;
  const shown = inColour ?? p;
  const colourNote = asked.length && !inColour ? ` It doesn't come in ${findColorWord(t) || asked[0].toLowerCase()}.` : "";
  return [
    text(`The ${shown.name}${who(ctx)}. ${shown.blurb ?? ""}`.trim(), `${priceLine(shown, ctx)}.${coloursLine(shown, ctx)}${colourNote} ${stockLine(shown)}${sizeGapLine(shown, t)}`.trim()),
    // Its other colours, when the shop lists them as separate cards.
    cards([shown, ...rows.filter((x) => x.id !== shown.id && anyInStock(x))].slice(0, 4)),
    chips("What size am I?", "What goes with it?", `Is it in stock?`),
  ];
}

/**
 * A real intent parser over the real catalogue. It never invents a piece,
 * never claims stock it doesn't have, and when it can't answer it still shows
 * its closest picks and hands off to the team with her question typed in.
 * It is not a language model, and never says it is.
 */
export function reply(raw: string, ctx: VeeContext): Block[] {
  // "do u have sets", "hiii", "thx": chat-speak read as plain words.
  const t = casual(raw);
  const { session, settings: s, products } = ctx;
  // What she says about herself is kept; a reply about money, sizes, delivery or a problem makes no jokes.
  const gaveSize = remember(t, ctx);
  const pending = session.pendingOutfit;
  session.pendingOutfit = false;
  // Whether the last reply was an outfit, so "in black" or "I'm a M" can change it.
  const afterOutfit = Boolean(session.justOutfit);
  session.justOutfit = false;
  session.serious = /\bfit\b/.test(t) || has(t, ["delivery", "ship", "return", "exchange", "refund", "pay", "price", "cost", "size", "order", "wrong", "broken", "damaged", "complain", "angry", "late", "stock"]);
  const team = whatsapp(s.whatsapp, raw);
  const live = products.filter((p) => anyInStock(p) && p.type !== "kit");

  /* Names */
  if (session.awaitingName) {
    session.awaitingName = false;
    const stripped = raw.trim().replace(/^(i'?m|my name is|call me|it'?s)\s+/i, "");
    const n = stripped.split(/[\s,.!]/)[0];
    const looksLikeName =
      n && n.length < 20 && /^[a-z'-]+$/i.test(n) && stripped.split(/\s+/).length <= 2 && !NOT_NAMES.has(n.toLowerCase()) && !findCategory(t) && !findMovement(t) && !findProduct(t, products) &&
      !/\?|^(what|which|do|does|can|how|where|when|why|show|find|need|looking|hi|hey|hello|yes|no)\b/i.test(stripped);
    if (looksLikeName) {
      session.name = n[0].toUpperCase() + n.slice(1).toLowerCase();
      return [text(`Good to meet you, ${session.name}. What are we finding today: something to train in, to swim in, or to live in?`), chips("Something for the gym", "Show me sets", "Show me what's new", "Swimwear")];
    }
  }
  const nameM = raw.match(/(?:my name is|call me|this is)\s+([A-Za-z'-]{2,18})\b/i) ?? (t.split(/\s+/).length <= 3 ? raw.match(/\b(?:i'?m|i am)\s+([A-Za-z'-]{2,18})\b/i) : null);
  if (nameM && !NOT_NAMES.has(nameM[1].toLowerCase()) && !findCategory(t) && !findMovement(t) && !findMeasurements(t).bust && !gaveSize) {
    session.name = nameM[1][0].toUpperCase() + nameM[1].slice(1).toLowerCase();
    return [text(`Hi ${session.name}, good to meet you. What are we finding: something to train in, to swim in, or to live in?`), chips("Something for the gym", "Show me sets", "Show me what's new", "Swimwear")];
  }

  /* Small talk: how are you, are you a bot, lol, thanks, you're useless */
  const chat = smallTalk(t, ctx, session.lastQuestion);
  if (chat && "blocks" in chat) return chat.blocks;
  if (chat) {
    // "how are you, do you have sets?": a quick answer, then the question.
    const rest = reply(chat.rest, ctx);
    const first = rest.find((b) => b.type === "text");
    if (first && first.type === "text") first.paras.unshift(chat.prefix);
    else rest.unshift(text(chat.prefix));
    return rest;
  }
  session.lastQuestion = raw.trim();

  /* People, greetings, thanks */
  if (has(t, ["human", "real person", "someone else", "talk to a person", "agent", "manager", "speak to", "customer care", "customer service"])) {
    return [text(`Of course${who(ctx)}. The team answers fastest on WhatsApp, or come and try things on at ${s.address}.`), team];
  }
  const greeting = /^(hi|hey|hello|hello there|yo|hola|good (morning|afternoon|evening)|hiya|helo|hallo)\b[\s,!.]*/;
  if (greeting.test(t)) {
    const rest = t.replace(greeting, "").replace(/^(vee|there)\b[\s,!.]*/, "").trim();
    // "Hi, do you have pink sets?" is a question with a hello in front: answer the question.
    if (!rest) {
      if (!session.name) {
        session.awaitingName = true;
        return [text("Hey! I'm Vee. I know every piece in the studio and how each one fits. What should I call you?"), chips("Something for the gym", "Show me what's new", "What size am I?")];
      }
      return [text(`Hey ${session.name}, what are we looking for today?`), chips("Something for the gym", "Show me what's new", "What's on sale?")];
    }
    return reply(rest, ctx);
  }
  if (/^(help|help me|menu|options|what can you do|what do you do|who are you|how does this work)\b[\s?!.]*$/.test(t)) {
    return [
      text(`I'm Vee, the QVFITS stylist${who(ctx)}. I can find pieces by activity, colour or budget, tell you what's in stock in your size, work out your size from your measurements, and put whole outfits together.`, "Anything about an order, the team handles on WhatsApp."),
      chips("Something for the gym", "Show me what's new", "What size am I?", "Build me an outfit"),
    ];
  }
  if (/^(ok|okay|cool|nice|great|perfect|alright|sure|yes|yeah|yep|no|nope)\b[\s!.]*$/.test(t)) {
    return [text(`Anything else I can find for you${who(ctx)}?`), chips("Something for the gym", "Show me what's new", "What's on sale?", "Build me an outfit")];
  }

  /* The shop: where, when, how to reach us */
  if (has(t, ["where are you", "where is your", "where's your", "location", "located", "your address", "shop address", "showroom", "physical shop", "come to the shop", "visit", "directions", "find you"])) {
    return [text(`We're at ${s.address}${s.addressNote ? ` (${s.addressNote})` : ""}. Doors open at ${s.opensAt}. Come and try things on.`, s.phone ? `You can also call ${s.phone}.` : ""), ...(s.mapsUrl ? [link("Open in Maps", s.mapsUrl, true)] : []), team];
  }
  if (has(t, ["opening hours", "open hours", "what time", "when do you open", "when are you open", "are you open", "closing time", "close at", "open on", "open today", "open tomorrow", "working hours"])) {
    return [text(`The showroom opens at ${s.opensAt}, at ${s.address}. For a quick answer outside those hours, the team is on WhatsApp.`), team];
  }
  if (has(t, ["phone number", "your number", "contact you", "call you", "email address", "your email", "how do i contact", "how can i reach"])) {
    return [text(`Call ${s.phone}${s.email ? ` or email ${s.email}` : ""}. WhatsApp is fastest.`), team, link("Contact page", "/contact")];
  }

  /* Delivery, exchanges, orders, payment */
  if (has(t, ["delivery", "deliver", "shipping", "courier", "boda"]) || ["ship", "pick up", "pickup", "collect"].some((w) => says(t, w)) || /how long (does|will|to|for)|when will (it|my|i)/.test(t)) {
    // An area with regions quotes from its cheapest to its dearest region.
    const fees = (s.zones ?? []).filter((z) => !z.collect).map((z) => {
      const regionFees = (z.regions ?? []).filter((r) => r.active !== false).map((r) => r.fee ?? z.fee);
      if (!regionFees.length) return `${z.name} ${ugx(z.fee)}`;
      const lo = Math.min(...regionFees);
      const hi = Math.max(...regionFees);
      return lo === hi ? `${z.name} ${ugx(lo)}` : `${z.name} ${ugx(lo)} to ${ugx(hi)} depending on the area`;
    }).join(", ");
    const points = (s.zones ?? []).flatMap((z) => (z.regions ?? []).filter((r) => r.active !== false).flatMap((r) => (r.points ?? []).filter((p) => p.active !== false).map((p) => p.name)));
    const collect = points.length ? `, or collect from ${points.slice(0, 3).join(", ")}${points.length > 3 ? " and more" : ""}` : ", or collect from the showroom for nothing";
    return [text(`${fees ? `Delivery is ${fees}.` : "We deliver across Kampala and beyond."} Anything over ${ugx(s.freeShippingOver)} ships free${collect}.`, "The team confirms the timing when they confirm your order."), link("Delivery details", "/delivery")];
  }
  if (has(t, ["return", "exchange", "refund", "swap it", "doesn't fit", "does not fit", "didn't fit", "too small", "too big", "too tight", "too loose"])) {
    return [text(`We exchange anything unworn with its tags on within ${s.exchangeDays} days of delivery in Uganda, or 5 days if it was delivered outside Uganda. Swim only if the liner is intact: hygiene rules.`, "Want me to help you pick a better size instead? Tell me your bust, waist and hip and I'll do the maths."), link("Exchanges policy", "/returns"), team];
  }
  if (has(t, ["track", "my order", "where is my", "order number", "order status", "i ordered", "i placed"])) {
    return [text("You can check any order with its reference and phone number. If something looks wrong, the team will sort it on WhatsApp."), link("Track an order", "/track-order"), team];
  }
  if (["pay", "payment", "mobile money", "momo", "airtel money", "cash", "card", "visa", "mastercard", "cash on delivery"].some((w) => says(t, w))) {
    return [text(s.onlinePayments ? "MTN Mobile Money, Airtel Money or card, paid securely at checkout." : "MTN Mobile Money, Airtel Money or card. Until online payment switches on, the team confirms payment with you once your order is in.")];
  }
  if (has(t, ["how do i order", "how to order", "how can i order", "how do i buy", "how to buy", "place an order"])) {
    return [text("Pick your colour and size on any piece, tap Add to bag, then check out. Or tell me what you're after and I'll find it."), chips("Show me what's new", "Something for the gym", "What size am I?")];
  }

  /* Opacity and care */
  if (has(t, ["squat proof", "squat-proof", "squatproof", "see through", "see-through", "sheer", "opaque", "transparent"])) {
    const tested = products.filter((p) => `${p.details.join(" ")} ${p.blurb}`.toLowerCase().includes("opaque"));
    return [
      text(`${tested.length ? `These are the pieces tested opaque under stretch${who(ctx)}.` : `Our leggings and sets are knitted to stay opaque when you squat${who(ctx)}.`} Lighter colourways are always the ones worth asking about.`, "Ask the team about a specific shade and they'll tell you straight."),
      ...(tested.length ? [cards(tested.slice(0, 3))] : []),
      team,
    ];
  }
  if (has(t, ["wash", "care for", "shrink", "fabric softener", "tumble dry", "how do i care", "iron"])) {
    const p = findProduct(t, products) ?? session.lastSubject;
    if (p?.care) return [text(`Caring for the ${p.name}:`, p.care)];
    return [text("Cold wash, inside out, no fabric softener: it clogs the fibres and kills the stretch. Hang to dry in the shade, never tumble.", "Rinse swim in fresh water after chlorine or salt.")];
  }
  if (has(t, ["fabric", "material", "made of", "made from", "cotton", "polyester", "spandex", "lycra", "nylon", "breathable", "sweat"])) {
    const p = findProduct(t, products) ?? session.lastSubject;
    if (p) {
      session.lastSubject = p;
      return [text(`The ${p.name}${p.fabric ? ` is ${p.fabric.toLowerCase()}` : ""}.`, p.details.length ? p.details.join(". ").replace(/\.\./g, ".") + "." : ""), cards([p])];
    }
  }

  /* Size from measurements */
  const meas = findMeasurements(t);
  if (meas.bust || meas.waist || meas.hip) {
    const subject = findProduct(t, products) ?? session.lastSubject;
    const rec = findSize(ctx.chart, meas, subject ?? undefined);
    session.size = String(rec.size).toUpperCase();
    const given = [meas.bust && `bust ${meas.bust}`, meas.waist && `waist ${meas.waist}`, meas.hip && `hip ${meas.hip}`].filter(Boolean).join(", ");
    return [
      text(`With ${given} cm, you're a ${rec.size}${subject ? ` in the ${subject.name}` : ""}${rec.exact ? "" : " (closest match)"}. ${rec.note}`.trim(), subject ? `${stockLine(subject)}${sizeGapLine(subject, ` ${rec.size} `)}` : "I'll remember that and only show you pieces in your size."),
      subject ? cards([subject]) : link("The full size chart", "/size-guide"),
      chips("Something for the gym", "Show me sets", "Build me an outfit"),
    ];
  }

  /* Fit questions */
  // "fit" as a word, so "outfit" is not taken for a sizing question.
  const stockWords = ["in stock", "restock", "back in", "available", "sold out", "do you have", "do you sell", "do you still have", "is it in", "have it in", "any left", "come in", "comes in"];
  const askingStock = has(t, stockWords) && Boolean(findProduct(t, products) ?? (has(t, [" it", "this", "that"]) ? session.lastSubject : null));
  if (!askingStock && (/\bfit\b|\bfits\b/.test(t) || has(t, ["size", "sizing", "measure", "runs small", "run small", "runs large", "true to size", "what size"]))) {
    const askedCat = findCategory(t);
    let carry = session.lastSubject;
    if (askedCat) {
      const inCat = live.filter((p) => p.category === askedCat);
      const ws = words(t).filter((w) => w.length > 3);
      const named = inCat.find((p) => ws.some((w) => `${p.name} ${p.blurb}`.toLowerCase().includes(w)));
      if (named) carry = named;
      else if (!carry || carry.category !== askedCat) carry = inCat[0] ?? carry;
    }
    const subject = findProduct(t, products) ?? carry;
    if (subject && !/what size am i|my size/.test(t)) {
      session.lastSubject = subject;
      return [
        text(`The ${subject.name} ${FIT_LINE[subject.fit ?? "true"] ?? "is true to size"}. ${subject.fitNote ?? ""}`.trim(), `${stockLine(subject)}${sizeGapLine(subject, t)}`, "Tell me your bust, waist and hip in cm and I'll pick your size exactly."),
        cards([subject]),
      ];
    }
    return [text(`Happy to help you size${who(ctx)}! Give me your bust, waist and hip in cm, like "bust 88, waist 70, hip 96". Or just tell me the size you usually wear ("I'm a M").`), link("The full size chart", "/size-guide")];
  }

  /* A short follow-up on the last outfit ("in black", "cheaper", "under 150k") changes it */
  const again = refinement(t, ctx, afterOutfit);
  if (again) return outfitReply(ctx, again);

  /* Price */
  if (has(t, ["how much", "price", "cost", "expensive", "cheap", "affordable", "budget"]) && !findBudget(t) && !(findMovement(t) && !findProduct(t, products))) {
    const named = findProduct(t, products) ?? (has(t, [" it", "this", "that"]) ? session.lastSubject : null);
    if (named) {
      session.lastSubject = named;
      return [text(`The ${named.name} is ${priceLine(named, ctx)}.${coloursLine(named, ctx)} ${stockLine(named)}`), cards([named])];
    }
    const cat = findCategory(t);
    const pool = cat ? live.filter((p) => p.category === cat) : live;
    if (pool.length) {
      const prices = pool.map((p) => p.price);
      const cheapest = distinct([...pool].sort((a, b) => a.price - b.price)).slice(0, 3);
      return [
        text(`${cat ? `${cat} run` : "Pieces run"} from ${ugx(Math.min(...prices))} to ${ugx(Math.max(...prices))}${who(ctx)}. The most affordable right now:`),
        cards(cheapest),
        chips("Under 100k", "Under 150k", "What's on sale?"),
      ];
    }
  }

  /* Stock and restocks */
  if (has(t, stockWords)) {
    const found = findProduct(t, products) ?? (has(t, [" it", "this", "that"]) ? session.lastSubject : null);
    if (found) {
      const subject: Product = found;
      // "in black": that colour's own stock, from whichever listing carries it.
      const asked = findColors(t, ctx.swatches);
      if (asked.length) {
        const rows = siblings(subject, products);
        const row = rows.find((x) => x.colors.some((c) => asked.includes(c)));
        if (!row) {
          session.lastSubject = subject;
          return [text(`The ${subject.name} doesn't come in ${findColorWord(t) || asked[0].toLowerCase()}${who(ctx)}.${coloursLine(subject, ctx)}`), cards(rows.filter(anyInStock).slice(0, 4))];
        }
        const colour = row.colors.find((c) => asked.includes(c))!;
        const one = forColorName(row, colour);
        session.lastSubject = row;
        return [text(`In ${colour}: ${stockLine(one)}${sizeGapLine(one, t)}`), cards([row])];
      }
      session.lastSubject = subject;
      const fully = !anyInStock(subject);
      const askedRestock = has(t, ["restock", "back in", "when will", "coming back"]);
      const anyGone = productSizes(subject).some((sz) => !inStock(subject, sz));
      return [
        text(`${stockLine(subject)}${sizeGapLine(subject, t)}`, askedRestock && anyGone ? "I can't promise a restock date: some pieces are one off drops. Ask the team and they'll tell you honestly." : "", fully ? "In the meantime, these are close in spirit:" : ""),
        cards(fully ? distinct(live.filter((p) => p.category === subject.category && p.id !== subject.id)).slice(0, 3) : [subject]),
        ...(askedRestock || fully ? [team] : []),
      ];
    }
  }

  /* New in, sale, best sellers */
  if (has(t, ["new in", "what's new", "whats new", "what is new", "new arrival", "latest", "just dropped", "new drop", "new collection", "new stuff", "anything new", "newest"])) {
    const fresh = distinct(live.filter((p) => p.isNew));
    if (fresh.length) return [text(`Fresh in${who(ctx)}:`), cards(fresh.slice(0, 4)), link(`See all ${fresh.length} new pieces`, "/shop/new"), chips("Something for the gym", "What's on sale?", "Show me sets")];
  }
  if (has(t, ["sale", "discount", "offer", "promo", "deal", "markdown", "% off", "percent off", "reduced"])) {
    const onSale = distinct(live.filter((p) => saleOf(p, ctx.sale)));
    if (onSale.length) {
      const best = [...onSale].sort((a, b) => (Number(b.salePercent) || 0) - (Number(a.salePercent) || 0));
      return [text(`The sale is on${who(ctx)}: up to ${Math.max(...onSale.map((p) => Number(p.salePercent) || 0))}% off. My picks:`), cards(best.slice(0, 4)), link("See the whole sale", "/shop/sale")];
    }
    return [text(`There's no sale on right now${who(ctx)}. Sign up to the newsletter at the bottom of the page and you'll hear first when there is.`), chips("Show me what's new", "Under 150k")];
  }
  if (has(t, ["best seller", "bestseller", "popular", "trending", "most bought", "most loved", "favourite", "favorite", "recommend", "what should i get", "what should i buy"])) {
    const top = distinct(live.filter((p) => p.isBestseller));
    const pick = top.length ? top : startHere(ctx, 4);
    return [text(`Our most loved pieces${who(ctx)}:`), cards(pick.slice(0, 4)), link("See the best sellers", "/shop/bestsellers"), chips("Something for the gym", "Show me what's new", "Build me an outfit")];
  }

  /* Gifts and outfits */
  // "I'm a M": kept, and any outfit on the table is shown again in that size.
  if (gaveSize && t.split(/\s+/).length <= 5) {
    if (afterOutfit && session.lastAsk) return outfitReply(ctx, session.lastAsk as never);
    return [text(`Got it${who(ctx)}: ${session.size}. I'll only show pieces in stock in ${session.size} from now on.`), chips("Build me an outfit", "Something for the gym", "Show me what's new")];
  }
  // She was just asked what she is dressing for; her answer is the activity.
  if (pending && findMovement(t)) return outfitReply(ctx, { movement: findMovement(t), budget: findBudget(t), colors: findColors(t, ctx.swatches) });
  if (has(t, ["gift", "present", "for my sister", "for my friend", "for her", "birthday", "for my mum", "for my mom", "for my girlfriend", "for my wife"])) return giftPicks(t, ctx);
  const outfitWords = ["goes with", "go with", "pair", "style it", "style this", "outfit", "what should i wear", "what to wear", "build a look", "build me", "put together", "match", "kit", "complete the look", "complete my", "a look"];
  // A set is one matching piece; offered before building from separates.
  const setWord = /\b(sets?|co-?ords?|two[- ]piece|three[- ]piece|matching sets?)\b/.test(t);
  if (setWord && !has(t, outfitWords.filter((w) => w !== "match")) && !findProduct(t, products) && !findMovement(t) && !has(t, ["lounge", "swim", "bikini", "skort", "tennis"])) return setsReply(ctx, t);
  if (has(t, outfitWords)) {
    const colors = findColors(t, ctx.swatches);
    // "my black legging": something she owns, found by the words she used.
    const subject = findProduct(t, products) ?? (has(t, ["my ", "this", "that", " it"]) ? search(t, ctx).items[0] ?? session.lastSubject : null);
    const occ = findMovement(t);
    if (subject) {
      session.lastSubject = subject;
      return outfitReply(ctx, { subject, movement: occ, budget: findBudget(t), colors, baseColor: has(t, ["my "]) ? colors[0] ?? null : null });
    }
    if (occ) return outfitReply(ctx, { movement: occ, budget: findBudget(t), colors });
    return askActivity(ctx);
  }

  /* An activity */
  const occ = findMovement(t);
  if (occ && !findProduct(t, products) && (has(t, ["need", "looking", "want", "for a", "for my", "for the", "help", "something", "anything", "what do you have", "show me", "wear"]) || t.split(/\s+/).length <= 5)) {
    return movementLook(occ, t, ctx);
  }

  /* A named piece, or several with one name ("the orchid set") */
  const named = findProduct(t, products);
  if (named) return aboutPiece(named, t, ctx);
  const several = distinct(findProducts(t, products));
  if (several.length > 1 && several.length <= 4) {
    return [text(`A few pieces share that name${who(ctx)}. Which one do you mean?`), cards(several), chips(...several.slice(0, 3).map((p) => p.name))];
  }

  /* "do you have it in M?" about the last piece */
  const bare = t.match(/\b(?:in|got|have|any)\s+(?:a\s+|an\s+)?(xxl|xs|s|m|l|xl)\b/i);
  if (bare && session.lastSubject) {
    return [text(`${session.lastSubject.name}: ${stockLine(session.lastSubject)}${sizeGapLine(session.lastSubject, ` ${bare[1]} `)}`), cards([session.lastSubject])];
  }

  /* Anything else: search */
  const r = search(t, ctx);
  if (r.items.length) {
    session.lastSubject = r.items[0];
    // A category the shop has but nothing in it ("leggings" live inside sets): say where they are instead.
    const catLive = Boolean(r.cat && live.some((p) => p.category === r.cat));
    const bits = [r.colors.length ? r.colors.length > 2 ? findColorWord(t) : r.colors.join(" or ").toLowerCase() : "", catLive ? r.cat?.toLowerCase() : "", r.budget ? `under ${ugx(r.budget)}` : ""].filter(Boolean);
    const more = r.total - r.items.length;
    const cat = catLive ? ctx.categories.find((c) => c.name === r.cat) : null;
    const lead = r.cat && !catLive
      ? `We don't sell ${words(t).find((w) => findCategory(w) === r.cat) ?? r.cat.toLowerCase()} on their own right now${who(ctx)}, but they come as part of these sets:`
      : `${bits.length ? `${bits.join(" ")}: got you${who(ctx)}.` : `Here's what I'd pull for you${who(ctx)}.`} These are my picks:`;
    return [
      text(lead[0].toUpperCase() + lead.slice(1)),
      cards(r.items),
      ...(more > 0 ? [text(more === 1 ? "There is 1 more like these." : `There are ${more} more like these.`), link(cat ? `See all ${cat.name.toLowerCase()}` : "See the full shop", cat?.slug ? `/shop/${cat.slug}` : "/shop")] : []),
      chips("Build me an outfit", "What size am I?", r.budget ? "" : "Under 150k"),
    ];
  }

  /* Just a budget ("under 150k") */
  if (r.budget) {
    const under = distinct(live.filter((p) => p.price <= r.budget!).sort((a, b) => Number(b.isBestseller) - Number(a.isBestseller) || Number(b.isNew) - Number(a.isNew) || b.price - a.price));
    if (under.length) return [text(`Under ${ugx(r.budget)}${who(ctx)}, these are my picks:`), cards(under.slice(0, 4)), chips("Something for the gym", "Show me sets", "Build me an outfit")];
    const cheapest = distinct([...live].sort((a, b) => a.price - b.price)).slice(0, 3);
    return [text(`Nothing sits under ${ugx(r.budget)} right now${who(ctx)}. The most affordable pieces start at ${ugx(cheapest[0]?.price ?? 0)}:`), cards(cheapest)];
  }

  /* Honest fallback: still useful */
  session.missed = true;
  const close = search(t, ctx, 3, true).items;
  return [
    text(
      close.length
        ? `I'm not completely sure what you mean${who(ctx)}, but these might be it:`
        : `I didn't quite catch that${who(ctx)}. While I do, here are a few favourites. You can ask me about a piece, a colour, an activity, a budget or your size.`,
    ),
    cards(close.length ? close : startHere(ctx)),
    chips("Show me what's new", "What's on sale?", "Show me sets", "Help me with my size"),
    whatsapp(s.whatsapp, raw, "Ask the team on WhatsApp"),
  ];
}

/** The colour word she used ("pink"), when it stands for several of the shop's shades. */
function findColorWord(t: string) {
  const m = t.match(/\b(black|white|cream|beige|nude|grey|gray|brown|red|pink|orange|yellow|green|blue|purple|violet|lilac|navy|neutral)\b/i);
  return m ? m[1].toLowerCase() : "";
}
