/* Image Uploader */
import { useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, ImagePlus, Palette, Trash2 } from "lucide-react";

import Photo from "@/components/storefront/Photo";
import { useUploadPhoto } from "@/store/tanstackStore/queries/admin";
import { cn } from "@/utils/cn";
import { resizePhoto } from "../lib/media";

// The photo as picked. It is shrunk before it is sent, so what goes up stays well under 1 MB.
const MAX_ORIGINAL_MB = 20;

/**
 * Photos for a product, a slide or a tile. Each file is shrunk to a 1200px
 * WebP in the browser first (JPEG in Safari, which can't make WebP), so a
 * 4 MB phone photo lands at well under 200 KB, then uploaded to ImageKit through the API, which serves every size
 * the shop asks for. The first photo is the cover; arrows reorder.
 *
 *   value: Photo[]; onChange(Photo[]); `single` keeps at most one.
 *   folder: what the photos are for ("products", "categories" or "content",
 *   the home page and offers), which decides the permission the upload needs.
 *   maxWidth: how wide the photo is kept (1200; a full-screen hero needs more).
 *   quality: how finely it is saved, 0 to 1 (0.82; a full-screen hero needs more).
 *   shape: how a photo's card is cut, "portrait" (3:4, as products show) or
 *   "landscape" (16:10, for a wide hero picture).
 *   colors: [{ id, name, hex }] to tag a photo to a colourway; `productColors`
 *   (ids) are the colours the product lists. A photo can only be tagged to one
 *   of those, so until some are chosen the cards ask for that first, with
 *   `onChooseColours` taking the person to where they are chosen.
 */
export default function ImageUploader({ value = [], onChange, single = false, colors, productColors, onChooseColours, label = null, folder = "products", maxWidth = 1200, quality, shape = "portrait" }) {
  const input = useRef(null);
  const upload = useUploadPhoto();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // Only the colours the product lists can be tagged; the rest are chosen below the photos first.
  const chosen = colors?.filter((c) => productColors?.includes(c.id)) ?? [];

  const add = async (files) => {
    setError("");
    setBusy(true);
    const added = [];
    try {
      for (const file of [...files].slice(0, single ? 1 : 8)) {
        if (file.size > MAX_ORIGINAL_MB * 1024 * 1024) throw new Error(`That photo is over ${MAX_ORIGINAL_MB} MB. Pick a smaller one.`);
        const { blob, ext } = await resizePhoto(file, maxWidth, quality);
        added.push(await upload.mutateAsync({ file: blob, folder, fileName: `photo.${ext}` }));
      }
    } catch (err) {
      setError(err.message);
    } finally {
      // Photos that uploaded before one failed are kept, so nothing has to be sent twice.
      if (added.length) onChange(single ? added.slice(0, 1) : [...value, ...added]);
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  };

  const move = (i, by) => {
    const next = [...value];
    const [item] = next.splice(i, 1);
    next.splice(i + by, 0, item);
    onChange(next);
  };

  return (
    <div>
      {label && <p className="mb-2 text-sm font-semibold text-ink-2">{label}</p>}
      <div className={cn("grid gap-3", single ? cn("grid-cols-1", shape === "portrait" && "sm:max-w-xs") : "grid-cols-2 sm:grid-cols-3")}>
        {value.map((photo, i) => {
          const colour = colors?.find((c) => c.id === photo.colorId);
          const setColour = (id) => onChange(value.map((p) => (p.id === photo.id ? { ...p, colorId: id } : p)));
          return (
            <figure key={photo.id} className="m-0 flex flex-col overflow-hidden rounded-[18px] border border-line bg-white">
              <div className={cn("relative", shape === "landscape" ? "aspect-[16/10]" : "aspect-[3/4]")}>
                <Photo photo={photo} label={`Photo ${i + 1}`} className="absolute inset-0 h-full rounded-none" />
                {i === 0 && !single && <span className="absolute top-2 left-2 rounded-full bg-cream px-2.5 py-1 text-[.74rem] font-medium">Cover</span>}
                {/* The colour it belongs to, on the photo itself, so a glance shows which is which. */}
                {colour && (
                  <span className="absolute right-2 bottom-2 inline-flex items-center gap-1.5 rounded-full bg-cream py-1 pr-2.5 pl-1.5 text-xs font-medium">
                    <i className="sw h-4 w-4 ring-1 ring-line" style={{ background: colour.hex }} aria-hidden="true" />
                    {colour.name}
                  </span>
                )}
              </div>
              {/* A band in the colour's own shade under the photo ties the two together. */}
              <figcaption className="grid flex-1 content-start gap-1.5 p-1.5" style={colour ? { borderTop: `4px solid ${colour.hex}` } : undefined}>
                {/* Three 44px buttons are wider than a phone's two-across card: 36px there. */}
                <div className="flex min-w-0 flex-wrap items-center gap-1">
                  {!single && (
                    <>
                      <button type="button" className="icon-btn max-sm:h-9 max-sm:w-9" aria-label="Move earlier" disabled={i === 0} onClick={() => move(i, -1)}><ArrowLeft className="h-4 w-4" /></button>
                      <button type="button" className="icon-btn max-sm:h-9 max-sm:w-9" aria-label="Move later" disabled={i === value.length - 1} onClick={() => move(i, 1)}><ArrowRight className="h-4 w-4" /></button>
                    </>
                  )}
                  <button type="button" className="icon-btn ml-auto text-warn max-sm:h-9 max-sm:w-9" aria-label="Remove photo" onClick={() => onChange(value.filter((p) => p.id !== photo.id))}>
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                {colors?.length > 0 && (chosen.length ? (
                  <div className="grid gap-1.5">
                    {/* The product's own colours, one tap each; tap the chosen one again to clear it. */}
                    <div className="flex flex-wrap items-center gap-1.5 px-0.5" role="group" aria-label="Colour of this photo">
                      {chosen.map((c) => {
                        const on = c.id === photo.colorId;
                        return (
                          <button
                            key={c.id}
                            type="button"
                            title={c.name}
                            aria-label={c.name}
                            aria-pressed={on}
                            onClick={() => setColour(on ? null : c.id)}
                            className={cn("grid h-7 w-7 place-items-center rounded-full ring-1 ring-line outline-none transition-transform duration-150 hover:scale-110 focus-visible:ring-2 focus-visible:ring-brand-400", on && "ring-2 ring-brand-500 ring-offset-2")}
                            style={{ background: c.hex }}
                          >
                            {on && <Check className="h-3.5 w-3.5 text-white mix-blend-difference" aria-hidden="true" />}
                          </button>
                        );
                      })}
                    </div>
                    <p className="m-0 flex min-h-5 items-center gap-1.5 px-0.5 text-xs font-semibold text-ink-3">
                      {colour ? (
                        <>
                          <i className="sw h-3.5 w-3.5 ring-1 ring-line" style={{ background: colour.hex }} aria-hidden="true" /> {colour.name}
                        </>
                      ) : (
                        <>
                          <Palette className="h-3.5 w-3.5 text-ink-4" aria-hidden="true" /> Shows for every colour
                        </>
                      )}
                    </p>
                  </div>
                ) : (
                  <p className="m-0 px-0.5 pb-1 text-xs text-ink-3">
                    Choose this piece&apos;s colours first, then say which one this photo shows.
                    {onChooseColours && <> <button type="button" className="font-semibold text-brand-600 underline underline-offset-2" onClick={onChooseColours}>Choose colours</button></>}
                  </p>
                ))}
              </figcaption>
            </figure>
          );
        })}
        {/* Nothing yet: one wide drop zone. Afterwards: a tile at the end of the row, the same shape as the photos. */}
        {(!single || !value.length) && (
          <button
            type="button"
            className={cn(
              // @container: the icon sits beside the words only when the zone itself is wide enough, not
              // when the screen is (a narrow column on a laptop would squeeze them otherwise).
              "@container grid place-items-center rounded-[18px] border border-dashed border-line-2 bg-sand-50 px-4 text-sm text-ink-3 transition-colors duration-200 hover:border-ink hover:bg-sand-100 hover:text-ink",
              value.length ? "min-h-64" : "col-span-full min-h-40 py-8",
            )}
            onClick={() => input.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => { e.preventDefault(); add(e.dataTransfer.files); }}
            disabled={busy}
          >
            <span className={cn("flex items-center gap-3", value.length ? "flex-col" : "flex-col @[20rem]:flex-row")}>
              <ImagePlus className="h-6 w-6 shrink-0" aria-hidden="true" />
              <span className={cn("text-center", !value.length && "@[20rem]:text-left")}>
                <strong className="block text-sm font-medium">{busy ? "Uploading…" : single && value.length ? "Replace" : value.length ? "Add more" : single ? "Add a photo" : "Add photos"}</strong>
                {!value.length && <span className="mt-0.5 block text-xs text-ink-4">{single ? "Click or drop it here." : "Click or drop them here. Several at once is fine."}</span>}
              </span>
            </span>
          </button>
        )}
      </div>
      {/* .heic/.heif too: iPhone photos, which some pickers grey out under image/* alone */}
      <input ref={input} type="file" accept="image/*,.heic,.heif" multiple={!single} className="hidden" onChange={(e) => add(e.target.files)} />
      {error && <p role="alert" className="mt-2 text-xs font-semibold text-warn">{error}</p>}
    </div>
  );
}
