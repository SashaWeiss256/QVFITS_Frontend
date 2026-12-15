/* Buy Panel (from Quivogue product.html) */
import { useEffect, useRef, useState } from "react";
import { Heart } from "lucide-react";

import PriceTag from "@/components/storefront/PriceTag";
import { useCart } from "@/store/context/CartContext";
import { useWishlist } from "@/store/context/WishlistContext";
import { notify } from "@/store/tanstackStore/notices";
import { useFacets } from "@/store/tanstackStore/queries/site";
import { cn } from "@/utils/cn";
import { glideTo } from "@/utils/smoothScroll";
import { anyInStock, forColor, inStock } from "@/utils/stockLevel";
import ColorPicker from "./ColorPicker";
import { VIEWS_ID } from "./Gallery";
import MobileAddBar from "./MobileAddBar";
import Details from "./Details";
import ShareProduct from "./ShareProduct";
import SizePicker from "./SizePicker";

// The first colour in stock is shown to start, but never a size: the shopper
// always picks their own. Sizes show the stock of the colour picked.
export default function BuyPanel({ product: p, onColor, initialColor }) {
  const { data: facets } = useFacets();
  const idOf = (name) => facets?.colors.find((c) => c.name === name)?.id;
  // A colour's own card in the shop opens the piece in that colour (?color=Teal), when it is in stock.
  const [color, setColor] = useState(() => (p.colors.includes(initialColor) && anyInStock(forColor(p, idOf(initialColor))) ? initialColor : null) ?? p.colors.find((c) => anyInStock(forColor(p, idOf(c)))) ?? p.colors[0]);
  const shown = forColor(p, idOf(color));
  const [size, setSize] = useState(null);
  // Set when Add to bag is tapped without a size; cleared once one is picked.
  const [sizeError, setSizeError] = useState(false);
  const pickSize = (s) => {
    setSize(s);
    setSizeError(false);
  };
  const { add } = useCart();
  const wishlist = useWishlist();

  // A new colour keeps the size if that colour has it; otherwise the size is cleared, never re-picked.
  const chooseColor = (c) => {
    setColor(c);
    onColor?.(idOf(c));
    const next = forColor(p, idOf(c));
    if (size && !inStock(next, size)) setSize(null);
    showViews();
  };
  // Below a laptop the photos sit above the swatches, so a new colour would change out of sight:
  // glide up to them when the large view has scrolled under the header. A laptop keeps them beside.
  const showViews = () => {
    const views = document.getElementById(VIEWS_ID);
    if (!views || window.matchMedia("(min-width: 1024px)").matches) return;
    if (views.getBoundingClientRect().top < 72) glideTo(views);
  };
  // The gallery follows the colour shown, from the first one onwards.
  const colorId = idOf(color);
  useEffect(() => {
    if (colorId) onColor?.(colorId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [colorId]);
  const sold = !anyInStock(p);
  const wished = wishlist.has(p.id);
  const swatch = (c) => facets?.colors.find((x) => x.name === c)?.swatch ?? "var(--color-line-2)";

  const cta = useRef(null);
  const sizes = useRef(null);

  const addToBag = () => {
    if (size && !inStock(shown, size)) return notify(`${color} is sold out in ${size}. Try another size or colour.`);
    if (!size) {
      setSizeError(true);
      sizes.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      // Focus the first size that can be picked, so the keyboard lands on the choice.
      sizes.current?.querySelector('[role="radio"]:not([disabled])')?.focus({ preventScroll: true });
      return;
    }
    add({ productId: p.id, size, color, qty: 1 });
    notify(`${p.name} (${color}, ${size}) is in your bag`, { tone: "success" });
  };

  return (
    <div>
      {/* Name and price */}
      <h1 className="text-[clamp(1.8rem,2.8vw,2.5rem)] font-normal leading-[1.1]">{p.name}</h1>
      <p className="mt-4 text-[1.15rem] tabular-nums text-ink-2 [&_b]:font-normal [&_b]:text-brand-600 [&_s]:mr-2 [&_s]:text-ink-4">
        <PriceTag product={p} />
      </p>
      <p className="mt-5 max-w-md text-[0.98rem] leading-relaxed text-ink-3">{p.blurb}</p>
      {sold && <p className="mt-5 border-l-2 border-brand-500 pl-4 text-[0.92rem] text-ink-2">Fully sold out right now. Ask us on WhatsApp whether it&apos;s coming back.</p>}

      {/* Choices */}
      <div className="mt-6 space-y-5 border-t border-line pt-5 sm:mt-8 sm:space-y-7 sm:pt-7">
        <ColorPicker colors={p.colors} chosen={color} onChoose={chooseColor} swatch={swatch} />
        <div ref={sizes}>
          <SizePicker product={shown} chosen={size} onChoose={pickSize} error={sizeError} />
        </div>
      </div>

      {/* Add to bag and save */}
      <div className="mt-5 flex gap-3 sm:mt-7" ref={cta}>
        <button type="button" className="btn btn--primary btn--lg flex-1" disabled={sold} onClick={addToBag}>
          {sold ? "Sold out" : "Add to bag"}
        </button>
        <button
          type="button"
          className={cn("btn btn--ghost btn--lg w-[56px] px-0", wished && "border-brand-500 text-brand-500")}
          aria-label={wished ? "Remove from wishlist" : "Save to wishlist"}
          aria-pressed={wished}
          onClick={() => wishlist.toggle(p.id)}
        >
          <Heart className="h-5 w-5" strokeWidth={1.5} fill={wished ? "currentColor" : "none"} aria-hidden="true" />
        </button>
        {/* Share: one quiet icon beside save */}
        <ShareProduct product={p} />
      </div>

      {/* Details */}
      <div className="mt-6 sm:mt-9">
        <Details product={p} />
      </div>
      <MobileAddBar product={p} size={size} sold={sold} onAdd={addToBag} watch={cta} />
    </div>
  );
}
