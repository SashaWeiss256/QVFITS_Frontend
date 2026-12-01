/* About Story Editor */
import { RotateCcw } from "lucide-react";

import Field from "@/components/ui/Field";
import ImageUploader from "@/AdminDashboard/components/ImageUploader";
import ListEditor from "@/AdminDashboard/components/ListEditor";
import Panel from "@/AdminDashboard/components/Panel";
import Toggle from "@/AdminDashboard/components/Toggle";
import { cn } from "@/utils/cn";

// The four layouts the story can take, with a small sketch of each.
const LAYOUTS = [
  { id: "mosaic", label: "Mosaic", hint: "Words and pictures interlocked; the original design.", sketch: ["col-span-1 row-span-1", "col-span-1 row-span-2", "col-span-1", "col-span-1", "col-span-2", "col-span-1"] },
  { id: "alternating", label: "Side by side", hint: "Two columns, words beside pictures.", sketch: ["col-span-1", "col-span-1", "col-span-1", "col-span-1"] },
  { id: "column", label: "One column", hint: "A single reading column, like a journal.", sketch: ["col-span-3", "col-span-3", "col-span-3"] },
  { id: "grid", label: "Cards", hint: "Equal cards, three across.", sketch: ["col-span-1", "col-span-1", "col-span-1", "col-span-1", "col-span-1", "col-span-1"] },
];
const SHOOT = { home: "about-3", court: "about-2", pool: "about-4" };

const newText = () => ({ id: `story-${Date.now().toString(36)}`, kind: "text", text: "", live: true });
const newPicture = () => ({ id: `pic-${Date.now().toString(36)}`, kind: "picture", photo: null, alt: "", live: true });

/**
 * The story under the opening: pick a layout, then order, hide, add or
 * remove its tiles. A text tile is a paragraph; a picture tile is a photo
 * (the shoot's until one is uploaded). Hidden tiles stay here, off the page.
 */
export default function AboutStory({ text, onChange, uploaded = {}, original }) {
  const set = (patch) => onChange({ ...text, ...patch });
  const pictureOf = (t) => t.photo ?? (t.slot ? uploaded[t.slot] : null);

  return (
    <div className="grid gap-6">
      <Panel title="Layout" hint="How the story's tiles sit on the page. Change it any time; the tiles keep their order.">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" role="radiogroup" aria-label="Story layout">
          {LAYOUTS.map((l) => (
            <button
              key={l.id}
              type="button"
              role="radio"
              aria-checked={text.layout === l.id}
              onClick={() => set({ layout: l.id })}
              className={cn("grid gap-3 rounded-[14px] border p-3 text-left transition-colors", text.layout === l.id ? "border-brand-500 bg-brand-50" : "border-line hover:border-ink-3")}
            >
              <span className="grid h-20 grid-cols-3 gap-1" aria-hidden="true">
                {l.sketch.map((c, i) => <span key={i} className={cn("rounded-[4px]", i % 2 ? "bg-sand-200" : "bg-ink/15", c)} />)}
              </span>
              <span>
                <span className="block text-sm font-semibold">{l.label}</span>
                <span className="block text-xs text-ink-3">{l.hint}</span>
              </span>
            </button>
          ))}
        </div>
      </Panel>

      <Panel
        title="Tiles"
        hint="Paragraphs and pictures in the order they read. Use the arrows to reorder; switch one off to hide it without losing it."
        action={
          JSON.stringify(text.tiles) !== JSON.stringify(original.tiles) && (
            <button type="button" className="inline-flex min-h-9 items-center gap-1 text-xs font-semibold text-brand-600 hover:underline" onClick={() => set({ tiles: original.tiles })}>
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /> Restore original tiles
            </button>
          )
        }
      >
        <ListEditor
          items={text.tiles}
          onChange={(tiles) => set({ tiles })}
          max={14}
          itemLabel={(t, i) => `${i + 1}. ${t.kind === "text" ? "Paragraph" : "Picture"}${t.live === false ? ", hidden" : ""}`}
          render={(t, update) =>
            t.kind === "text" ? (
              <div className="grid gap-3">
                <Field label="Paragraph" as="textarea" rows={4} maxLength={700} value={t.text ?? ""} onChange={(e) => update({ text: e.target.value })} />
                <Toggle checked={t.live !== false} onChange={(live) => update({ live })} label="Showing on the page" />
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-[minmax(0,12rem)_minmax(0,1fr)]">
                <div className="grid gap-2">
                  {pictureOf(t) ? (
                    <ImageUploader single folder="content" shape="portrait" maxWidth={1600} value={[pictureOf(t)]} onChange={(photos) => update({ photo: photos[0] ?? null })} />
                  ) : (
                    <>
                      {SHOOT[t.slot] && (
                        <div className="relative aspect-[3/4] overflow-hidden rounded-[14px] bg-beige">
                          <img src={`/photos/${SHOOT[t.slot]}.jpg`} alt="" className="absolute inset-0 h-full w-full object-cover" loading="lazy" />
                          <span className="absolute top-2 left-2 rounded-full bg-cream px-2.5 py-1 text-[.74rem] font-medium">Original photo</span>
                        </div>
                      )}
                      <ImageUploader single folder="content" shape="portrait" maxWidth={1600} value={[]} onChange={(photos) => update({ photo: photos[0] ?? null })} />
                    </>
                  )}
                  {t.photo && t.slot && (
                    <button type="button" className="inline-flex min-h-9 items-center gap-1 text-xs font-semibold text-brand-600 hover:underline" onClick={() => update({ photo: null })}>
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /> Use the original photo
                    </button>
                  )}
                </div>
                <div className="grid content-start gap-3">
                  <Field label="Describe the picture" value={t.alt ?? ""} maxLength={140} placeholder="A QVFITs tennis set on a Kampala court" onChange={(e) => update({ alt: e.target.value })} hint="Read aloud to people who can't see it, and used by search engines." />
                  <Toggle checked={t.live !== false} onChange={(live) => update({ live })} label="Showing on the page" />
                </div>
              </div>
            )
          }
        />
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className="btn btn--soft" onClick={() => set({ tiles: [...text.tiles, newText()] })}>Add a paragraph</button>
          <button type="button" className="btn btn--soft" onClick={() => set({ tiles: [...text.tiles, newPicture()] })}>Add a picture</button>
        </div>
      </Panel>
    </div>
  );
}
