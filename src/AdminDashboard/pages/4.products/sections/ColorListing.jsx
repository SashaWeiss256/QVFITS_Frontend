/* Colours In The Shop (product editor) */
import { cn } from "@/utils/cn";
import Toggle from "@/AdminDashboard/components/Toggle";

/**
 * How each of the piece's colours shows in the shop. "Own card" lists the
 * colour as a card of its own (named and photographed in that colour; tag
 * photos to it under Photos); "Hidden" takes the colour off the shop while
 * the rest of the piece stays live. Kept on the product as `colorSettings`.
 */
export default function ColorListing({ product: p, colors, onChange }) {
  const settings = p.colorSettings ?? {};
  const chosen = (p.colorIds ?? []).map((id) => colors.find((c) => c.id === id)).filter(Boolean);
  const set = (id, patch) => onChange({ colorSettings: { ...settings, [id]: { ...settings[id], ...patch } } });
  const shown = chosen.filter((c) => !settings[c.id]?.hidden);

  if (!chosen.length) return <p className="m-0 text-sm text-ink-3">Choose the piece's colours above first.</p>;
  return (
    <div className="grid gap-3">
      <ul className="m-0 grid list-none gap-2 p-0">
        {chosen.map((c) => {
          const s = settings[c.id] ?? {};
          const photos = (p.photos ?? []).filter((ph) => ph.colorId === c.id).length;
          return (
            <li key={c.id} className={cn("grid gap-3 rounded-[14px] border border-line bg-white p-3 sm:grid-cols-[minmax(0,10rem)_1fr_1fr] sm:items-center", s.hidden && "opacity-70")}>
              <span className="flex items-center gap-2 text-sm font-semibold">
                <i className="sw h-5 w-5 ring-1 ring-line" style={{ background: c.hex }} aria-hidden="true" /> {c.name}
              </span>
              <Toggle checked={Boolean(s.ownCard) && !s.hidden} disabled={s.hidden} onChange={(ownCard) => set(c.id, { ownCard })} label="Own card in the shop" hint={s.ownCard && !photos ? "Tag a photo to this colour under Photos, or the card uses the first photo." : undefined} />
              <Toggle checked={Boolean(s.hidden)} onChange={(hidden) => set(c.id, { hidden })} label="Hidden from the shop" />
            </li>
          );
        })}
      </ul>
      {!shown.length && <p role="alert" className="m-0 text-sm font-semibold text-warn">Every colour is hidden, so the piece won't show in the shop.</p>}
    </div>
  );
}
