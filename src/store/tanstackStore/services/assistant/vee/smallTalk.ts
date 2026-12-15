/* Vee: Small Talk */
import { who, type VeeContext } from "./context";
import { chips, text, whatsapp, type Block } from "./helpers";
import { say } from "./voice";

/**
 * How people actually type in a chat box: "hey how r u", "hiii", "thx",
 * "im good wbu". Turned into plain words once, before anything reads the
 * message, so every rule understands short forms and stretched letters.
 */
export function casual(raw: string) {
  return raw
    .toLowerCase()
    .replace(/[‘’]/g, "'")
    // "heyyy", "hiii", "sooo": three or more of a letter is one.
    .replace(/([a-z])\1{2,}/g, "$1")
    .replace(/\bu\b/g, "you")
    .replace(/\bur\b/g, "your")
    .replace(/\br\b/g, "are")
    .replace(/\bhw\b/g, "how")
    .replace(/\b(wat|wht|wut)\b/g, "what")
    .replace(/\bwhats\b/g, "what's")
    .replace(/\bim\b/g, "i'm")
    .replace(/\b(thx|thnx|tnx|thanx|thnks)\b/g, "thanks")
    .replace(/\b(tysm|ty)\b/g, "thank you")
    .replace(/\b(pls|plz|plez)\b/g, "please")
    .replace(/\bgud\b/g, "good")
    .replace(/\b(wbu|hbu)\b/g, "and you")
    .replace(/\s+/g, " ")
    .trim();
}

const START = ["Something for the gym", "Show me what's new", "What's on sale?", "Build me an outfit"];
const count = (t: string) => t.split(/\s+/).filter(Boolean).length;

const HOW_ARE_YOU = /\b(how are you doing|how are you|how you doing|how're you|how is it going|how's it going|hows it going|how is your day|how's your day|how have you been|how's life|you good|you okay|you ok|hru|what's up|what is up|wassup|whatsup|sup)\b/;
const IS_BOT = /\b(are you (a |an )?(bot|robot|real|human|ai|person|machine|computer)|is this (a |an )?(bot|robot|real person|person|human|ai)|am i (talking|chatting|speaking) (to|with) (a )?(bot|robot|real person|person|human)|you'?re (a |an )?(bot|robot|ai))\b/;
const WHO = /\b(who made you|who created you|who built you|what'?s your name|what is your name)\b/;
const GOOD = /^(i'?m |i am |am )?(so |really |very )?(good|fine|great|okay|ok|well|alright|not bad|all good|very well|doing (good|well|great|fine|okay)|perfect|amazing|blessed)\b/;
const LOW = /^(i'?m |i am |am )?(so |very |really )?(tired|sad|stressed|bored|not (good|great|okay|ok|well)|exhausted|sick|unwell|meh|so so|been better)\b/;
const NICE = /^(you'?re|you are|your) (so |really |very )?(funny|helpful|smart|amazing|great|the best|cute|sweet|nice|cool|clever|lovely)\b/;
const LOVE = /^(i )?(love (it|this|that|them|these|you)|i like (it|this|that|them)|cute|gorgeous|beautiful|pretty|so nice|wow|amazing|nice one|stunning|obsessed)\b/;
const LAUGH = /^(lol|lmao|lmfao|rofl|haha|hehe|hah|xd)/;
const CROSS = /\b(useless|stupid|dumb|not helping|isn'?t helping|is not helping|don'?t understand|do not understand|doesn'?t understand|does not understand|annoying|waste of time|terrible|rubbish|trash|not working|bad bot)\b/;
const BYE = /^(bye|bye bye|goodbye|good bye|see you|see ya|later|talk later|talk soon|good night|gn|ciao|take care|catch you later)\b/;
const SORRY = /^(sorry|my bad|oops|apologies)\b/;

export type SmallTalk = { blocks: Block[] } | { prefix: string; rest: string } | null;

/**
 * The chat around the shopping: how are you, are you a bot, thanks, lol,
 * you're useless. Returns a reply when the message is only that, or null
 * so the shop rules answer it. "How are you, do you have sets?" comes back
 * as a short answer (`prefix`) plus the question left to answer (`rest`).
 */
export function smallTalk(t: string, ctx: VeeContext, lastQuestion?: string | null): SmallTalk {
  const { session, settings: s } = ctx;
  const w = who(ctx);
  const short = count(t) <= 8;

  // Only emoji or punctuation.
  if (!/[a-z0-9]/i.test(t)) return { blocks: [text(`Hey${w}! What can I find for you today?`), chips(...START)] };

  if (IS_BOT.test(t)) {
    return {
      blocks: [
        text(`I'm Vee, the QVFITS shop assistant, so not a person${w}. I know every piece, what's in stock and how each one fits.`, "For anything a person should handle, like an order, the team is on WhatsApp."),
        whatsapp(s.whatsapp),
        chips(...START),
      ],
    };
  }
  if (WHO.test(t) && short) {
    return { blocks: [text(`I'm Vee, the QVFITS stylist${w}. I can find pieces by activity, colour or budget, check your size, and put outfits together.`), chips(...START)] };
  }

  if (HOW_ARE_YOU.test(t)) {
    const rest = t.replace(HOW_ARE_YOU, " ").replace(/^[\s,.!?]*(and|also|so|but)?[\s,.!?]*/, "").replace(/[\s,.!?]+$/, "").trim();
    // "how are you, do you have sets?": a quick answer, then the question.
    if (count(rest) >= 3) return { prefix: "I'm good, thanks for asking!", rest };
    session.askedHowAreYou = true;
    return { blocks: [text(`I'm good, thanks for asking${w}! Ready to find you something lovely. How are you doing?`), chips("I'm good", ...START.slice(0, 3))] };
  }

  // Her answer to "how are you".
  if (short && LOW.test(t)) {
    session.askedHowAreYou = false;
    return { blocks: [text(`Sorry to hear that${w}. Sounds like a soft lounge set kind of day. Want me to show you a few?`), chips("Show me lounge sets", "Something for the gym", "Show me what's new")] };
  }
  // "okay thanks" is thanks, unless she was just asked how she is ("good thanks").
  const thanks = /\b(thank|thanks|appreciate|cheers)\b/.test(t);
  if (short && (session.askedHowAreYou || !thanks) && (GOOD.test(t) || (session.askedHowAreYou && /\b(good|fine|great|well|okay|alright)\b/.test(t)))) {
    const asked = /\band you\b|\byou\?|\byourself\b/.test(t);
    session.askedHowAreYou = false;
    return { blocks: [text(`${asked ? "I'm great, thank you! " : ""}Glad to hear it${w}. What are we shopping for today?`), chips(...START)] };
  }

  if (CROSS.test(t)) {
    return {
      blocks: [
        text(`Sorry${w}, I'm clearly not getting it right. The team can sort it out properly on WhatsApp${lastQuestion ? ", and I've typed your question in for you" : ""}.`, "Or try me with a piece, a colour, an activity or a budget."),
        whatsapp(s.whatsapp, lastQuestion ?? undefined, "Ask the team on WhatsApp"),
        chips("Show me what's new", "Show me sets", "Help me with my size"),
      ],
    };
  }

  if (short && NICE.test(t)) return { blocks: [text(`Aw, thank you${w}! That made my day. What else can I find for you?`), chips(...START)] };
  if (short && LOVE.test(t)) {
    const p = session.lastSubject;
    return p
      ? { blocks: [text(`Great choice${w}! The ${p.name} is a good one. Want me to check your size or build a look around it?`), chips("What size am I?", "What goes with it?", "Is it in stock?")] }
      : { blocks: [text(`Love that${w}! Want me to find you something like it?`), chips(...START)] };
  }
  if (short && LAUGH.test(t)) return { blocks: [text(`Glad I could make you smile${w}! What else can I find for you?`), chips(...START)] };
  if (short && SORRY.test(t)) return { blocks: [text(`No need to apologise${w}! What are you looking for?`), chips(...START)] };
  if (short && thanks) return { blocks: [text(say(ctx, "thanks")), chips(...START.slice(0, 3))] };
  if (short && BYE.test(t)) return { blocks: [text(`Bye${w}! Come back any time, I'll be here.`)] };

  return null;
}
