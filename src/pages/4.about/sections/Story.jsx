/* Our Story */
import { useRef } from "react";
import { Link } from "react-router-dom";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";

import Reveal from "@/components/motion/Reveal";
import Photo from "@/components/storefront/Photo";
import { aboutOriginal, useHomeContent } from "@/store/tanstackStore/queries/site";
import { cn } from "@/utils/cn";

gsap.registerPlugin(useGSAP, ScrollTrigger);

/**
 * One About picture: the one uploaded in the admin (About page), else the
 * shoot's local WebP and JPEG, with the same film grain as the home hero.
 * `drift` lets GSAP slide the photograph inside its frame.
 */
function Pic({ id, photo, alt, className, eager = false, drift = false, sizes = "(max-width: 700px) 80vw, 560px" }) {
  const img = photo ? (
    <Photo photo={photo} label={alt} eager={eager} wide className="!absolute inset-0 h-full w-full [&_img]:h-full [&_img]:w-full [&_img]:object-cover" />
  ) : (
    <picture>
      <source type="image/webp" srcSet={`/photos/${id}-640.webp 640w, /photos/${id}.webp 1024w`} sizes={sizes} />
      <img className="absolute inset-0 h-full w-full object-cover" src={`/photos/${id}.jpg`} width="1024" height="1024" alt={alt} loading={eager ? "eager" : "lazy"} decoding="async" fetchPriority={eager ? "high" : undefined} />
    </picture>
  );
  // The picture's own shape, for a frame that shows it whole (the story tiles on a phone).
  // The shoot's fallbacks are square.
  const ratio = photo?.width && photo?.height ? `${photo.width} / ${photo.height}` : "1 / 1";
  return (
    <div className={cn("relative overflow-hidden bg-beige", className)} style={{ "--ratio": ratio }}>
      {/* The drift's extra height (and so its crop) only from a tablet up; a phone shows the picture whole. */}
      {drift ? <div data-drift className="absolute inset-x-0 inset-y-0 md:-inset-y-[7%]">{img}</div> : img}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true"><div className="grain" /></div>
    </div>
  );
}

// The shoot's photo behind each story picture slot, until one is uploaded.
const SHOOT = { home: "about-3", court: "about-2", pool: "about-4" };

// The original mosaic, tile by tile, as designed for the client's first seven tiles. Used while
// those tiles are shown in their first order; any other order or set flows into the auto mosaic.
const ORIGINAL = {
  "story-1": { tone: "bg-sand-200/60", at: "lg:col-span-4 lg:col-start-1 lg:row-start-1" },
  "pic-home": { at: "lg:col-span-4 lg:col-start-5 lg:row-span-2 lg:row-start-1" },
  "story-2": { tone: "bg-cream", at: "lg:col-span-4 lg:col-start-9 lg:row-start-1" },
  "pic-court": { at: "lg:col-span-4 lg:col-start-1 lg:row-start-2" },
  "story-3": { tone: "bg-sand-200/60", at: "md:col-span-2 lg:col-span-4 lg:col-start-9 lg:row-start-2" },
  "pic-pool": { wide: true, at: "md:col-span-2 lg:col-span-8 lg:col-start-1 lg:row-start-3" },
  "story-4": { tone: "bg-cream", at: "md:col-span-2 lg:col-span-4 lg:col-start-9 lg:row-start-3" },
};
const ORIGINAL_ORDER = Object.keys(ORIGINAL).join("|");

// The four layouts the client can pick (About page, Story): the grid, and how each kind of tile sits in it.
const LAYOUTS = {
  // Words and pictures interlocked; pictures stand two rows tall, every third runs wide.
  mosaic: { grid: "grid gap-8 md:grid-cols-2 md:gap-4 lg:grid-cols-12 lg:grid-flow-dense lg:gap-5", text: "lg:col-span-4", pic: (n) => (n % 3 === 2 ? "md:col-span-2 lg:col-span-8" : "lg:col-span-4 lg:row-span-2"), wide: (n) => n % 3 === 2 },
  // Two columns, words and pictures side by side down the page.
  alternating: { grid: "grid gap-8 md:grid-cols-2 md:gap-6 lg:gap-10", text: "md:self-center", pic: () => "", wide: () => false },
  // One reading column, like a journal: pictures full width between the paragraphs.
  column: { grid: "mx-auto grid max-w-3xl gap-10", text: "", pic: () => "", wide: () => true },
  // Equal cards, three across.
  grid: { grid: "grid gap-6 md:grid-cols-2 lg:grid-cols-3", text: "", pic: () => "", wide: () => false },
};

/**
 * The client's own words, told like a feature in a fashion journal. A short
 * hero with the studio portrait opens the page; the story then
 * unfolds beside one picture that changes as each paragraph is read; the
 * vision is set in the brand's plum; the name is taken apart into Qui and Vogue.
 */
export default function Story() {
  const root = useRef(null);
  // Words, layout and pictures from the admin's About page; the originals until they load or where none are saved.
  const { data: content } = useHomeContent();
  const text = content?.aboutText ?? aboutOriginal;
  const uploaded = content?.aboutPhotos ?? {};
  const { hero, vision, name, closing } = text;
  // The tiles shown: live ones, a text tile with words, a picture tile with a picture to show.
  const pictureOf = (t) => t.photo ?? (t.slot ? uploaded[t.slot] : null);
  const tiles = (text.tiles ?? []).filter((t) => t.live !== false && (t.kind === "text" ? t.text?.trim() : pictureOf(t) || SHOOT[t.slot]));
  const layout = LAYOUTS[text.layout] ?? LAYOUTS.mosaic;
  // The original seven, in their first order, keep their hand-placed mosaic.
  const original = text.layout === "mosaic" && tiles.map((t) => t.id).join("|") === ORIGINAL_ORDER;
  const tileKey = `${text.layout}:${tiles.map((t) => t.id).join("|")}`;

  // The tiles rise in one after another as the mosaic comes into view, and each photograph
  // drifts a little inside its frame as you scroll. Nothing moves for anyone who asks for less motion.
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const tiles = gsap.utils.toArray("[data-tile]");
        gsap.set(tiles, { opacity: 0, y: 56 });
        ScrollTrigger.batch(tiles, {
          start: "top 90%",
          once: true,
          onEnter: (batch) => gsap.to(batch, { opacity: 1, y: 0, duration: 1.1, ease: "power3.out", stagger: 0.14 }),
        });
      });
      // The drift needs room to move, which crops the picture: tablet and up only.
      mm.add("(min-width: 768px) and (prefers-reduced-motion: no-preference)", () => {
        gsap.utils.toArray("[data-drift]").forEach((d) => {
          gsap.fromTo(d, { yPercent: -5 }, { yPercent: 5, ease: "none", scrollTrigger: { trigger: d.parentElement, start: "top bottom", end: "bottom top", scrub: true } });
        });
      });
      return () => mm.revert();
    },
    // Again when the saved tiles or layout arrive, so new tiles animate too.
    { scope: root, dependencies: [tileKey], revertOnUpdate: true },
  );

  return (
    <>
      {/* Hero: short and quiet, in the home page's manner. The studio portrait full bleed under a dark
          grade, one line of headline, one sentence, one way on. */}
      <section className="relative isolate flex min-h-[min(68svh,560px)] items-end overflow-hidden bg-ink lg:min-h-[min(72svh,640px)]">
        <Pic id="about-1" photo={uploaded.hero} alt="A QVFITs pink zip top and leggings in a sunlit Kampala studio" eager sizes="100vw" className="!absolute inset-0 -z-10 [&_img]:object-[60%_28%] lg:[&_img]:object-[60%_8%]" />
        <div className="absolute inset-0 -z-10 bg-linear-to-t from-ink/80 via-ink/25 to-transparent lg:bg-linear-to-r lg:from-ink/70 lg:via-ink/20" aria-hidden="true" />
        <div className="wrap w-full pb-12 pt-40 lg:pb-16">
          <div className="max-w-2xl">
            <h1 className="font-display text-[clamp(1.9rem,3.6vw,3rem)] font-normal leading-[1.08] tracking-[-0.02em] text-cream">
              {hero.title} {hero.titleMuted && <span className="text-cream/70">{hero.titleMuted}</span>}
            </h1>
            <p className="mt-3 max-w-xl text-[1rem] leading-snug text-cream/85 sm:mt-4 sm:text-[1.1rem]">{hero.lede}</p>
            <a className="mt-6 inline-flex min-h-12 items-center rounded-full bg-cream px-6 text-[0.92rem] font-medium text-ink transition-colors duration-300 hover:bg-white sm:mt-8" href="#story">{hero.cta}</a>
          </div>
        </div>
      </section>

      {/* The story: a mosaic of words and photographs */}
      <section ref={root} id="story" className="wrap scroll-mt-24 pb-16 pt-12 sm:pt-16 lg:pb-28 lg:pt-24">
        <div className={original ? "grid gap-8 md:grid-cols-2 md:gap-4 lg:grid-cols-12 lg:gap-5" : layout.grid}>
          {(() => {
            let pics = 0;
            let words = 0;
            return tiles.map((t) => {
              const fixed = original ? ORIGINAL[t.id] : null;
              if (t.kind === "picture") {
                const n = pics++;
                const wide = fixed ? fixed.wide : layout.wide(n);
                const tall = !fixed && text.layout === "mosaic" && !wide;
                return (
                  <div key={t.id} data-tile className={cn("min-w-0", fixed ? fixed.at : layout.pic(n))}>
                    <Pic
                      id={SHOOT[t.slot] ?? "about-3"}
                      photo={pictureOf(t)}
                      alt={t.alt ?? ""}
                      drift
                      className={cn(
                        "w-full rounded-[1rem] md:rounded-[1.5rem]",
                        // A phone shows each picture whole, at its own shape; from a tablet up, the mosaic's frames.
                        wide ? "aspect-(--ratio) md:aspect-[16/10]" : "aspect-(--ratio) md:aspect-[4/5]",
                        (fixed || tall) && (wide ? "lg:h-full lg:min-h-[22rem] lg:aspect-auto" : "lg:aspect-auto lg:h-full lg:min-h-[28rem]"),
                      )}
                    />
                  </div>
                );
              }
              const n = words++;
              const tone = fixed?.tone ?? (n % 2 ? "bg-cream" : "bg-sand-200/60");
              return (
                // On a phone the words read like a journal: numbered, on a hairline, no box; from a tablet up, the tinted tile.
                <div key={t.id} data-tile className={cn("flex flex-col justify-between gap-6 border-t border-line-2 pt-5 md:rounded-[1.5rem] md:border-0 md:p-9 lg:p-10", tone, "max-md:bg-transparent", fixed ? fixed.at : layout.text)}>
                  <span className="font-serif text-[0.95rem] text-brand-500">{String(n + 1).padStart(2, "0")}</span>
                  <p className="whitespace-pre-line text-[1rem] leading-[1.8] text-ink-2 lg:text-[1.04rem] lg:leading-[1.9]">{t.text}</p>
                </div>
              );
            });
          })()}
        </div>
      </section>

      {/* The vision, in a soft shade of the page */}
      <section className="bg-sand-200/60">
        <Reveal className="wrap relative py-16 lg:py-32">
          <p className="text-[1rem] text-ink-3">{vision.title}</p>
          <p className="mt-8 max-w-3xl border-l-2 border-brand-500 pl-5 font-serif text-[clamp(1.3rem,2.2vw,1.85rem)] font-normal leading-[1.5] text-ink lg:mt-12 lg:pl-8">{vision.statement}</p>
          <p className="mt-10 max-w-md text-[1.02rem] leading-relaxed text-ink-2 lg:mt-12">{vision.text}</p>
        </Reveal>
      </section>

      {/* The name, taken apart */}
      <section className="wrap py-16 lg:py-32">
        <Reveal>
          <h2 className="text-center font-serif text-[clamp(1.25rem,2vw,1.6rem)] font-normal text-ink-2">{name.title}</h2>
          <div className="mx-auto mt-10 grid max-w-md grid-cols-2 items-end gap-4 text-center sm:gap-8 lg:mt-12">
            <div className="lg:text-right">
              <p className="font-serif text-[clamp(2.6rem,5vw,3.4rem)] leading-[1.1] text-ink">{name.qui}</p>
              <p className="mt-2 text-[0.9rem] text-ink-3 lg:pr-3">{name.quiNote}</p>
            </div>
            <div className="lg:text-left">
              <p className="font-serif text-[clamp(2.6rem,5vw,3.4rem)] leading-[1.1] text-brand-500">{name.vogue}</p>
              <p className="mt-2 text-[0.9rem] text-ink-3 lg:pl-3">{name.vogueNote}</p>
            </div>
          </div>
          <p className="mt-8 text-center font-serif text-[clamp(1.05rem,1.6vw,1.3rem)] text-ink lg:mt-10">{name.line}</p>
        </Reveal>
        <Reveal className="mx-auto mt-14 grid max-w-5xl gap-x-14 gap-y-6 text-[1rem] leading-[1.9] text-ink-2 lg:mt-16 lg:text-[1.04rem] lg:grid-cols-2">
          {name.paragraphs.filter((x) => x.trim()).map((p, i) => <p key={i}>{p}</p>)}
        </Reveal>
      </section>

      {/* Closing line and one way on */}
      <section className="bg-sand-200/60 py-16 text-center lg:py-32">
        <Reveal className="wrap">
          <p className="mx-auto max-w-2xl font-serif text-[clamp(1.4rem,2.5vw,2.1rem)] leading-[1.3]">{closing.text}</p>
          <div className="mt-10 flex flex-wrap items-center justify-center gap-x-8 gap-y-4">
            <Link className="btn btn--primary btn--lg" to="/shop">{closing.cta}</Link>
            <Link className="link-arrow text-[0.92rem]" to="/contact">{closing.link}</Link>
          </div>
        </Reveal>
      </section>
    </>
  );
}
