/* Product Reviews */
import { useId, useState } from "react";
import { Star } from "lucide-react";

import { useProductReviews, useSubmitReview } from "@/store/tanstackStore/queries/site";
import { cn } from "@/utils/cn";
import { formatDate } from "@/utils/format";
import { readStored, writeStored } from "@/utils/storage";

// Pieces reviewed from this device, so the form says thanks instead of asking twice.
const SENT_KEY = "qvfits:reviewed";

function Stars({ value, size = "h-4 w-4" }) {
  return (
    <span className="inline-flex gap-0.5 text-brand-500" aria-label={`${value} out of 5 stars`} role="img">
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} className={size} strokeWidth={1.5} fill={n <= Math.round(value) ? "currentColor" : "none"} aria-hidden="true" />
      ))}
    </span>
  );
}

/**
 * What shoppers say about this piece: the average and count, the approved
 * reviews, and a form to add one. Anyone can write; a review shows once the
 * team approves it (Products, Reviews), and the form says so. A field nobody
 * sees catches bots.
 */
export default function ProductReviews({ product: p }) {
  const { data: reviews = [] } = useProductReviews(p.id);
  const submit = useSubmitReview();
  const [sent, setSent] = useState(() => (readStored(SENT_KEY, []) ?? []).includes(p.id));
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", stars: 0, text: "", website: "" });
  const [error, setError] = useState("");
  const id = useId();
  const average = reviews.length ? reviews.reduce((n, r) => n + r.stars, 0) / reviews.length : 0;

  const send = async (e) => {
    e.preventDefault();
    setError("");
    if (!form.stars) return setError("Choose how many stars.");
    if (form.name.trim().length < 2) return setError("Add your name, as it should show.");
    if (form.text.trim().length < 10) return setError("Say a little more about it (at least 10 characters).");
    // A bot filled the hidden field: thank it and send nothing.
    if (!form.website) {
      const ok = await submit.mutateAsync({ productId: p.id, name: form.name.trim(), stars: form.stars, text: form.text.trim(), website: form.website }).catch((err) => setError(err.message || "That didn't send. Try again."));
      if (!ok) return;
    }
    writeStored(SENT_KEY, [...new Set([...(readStored(SENT_KEY, []) ?? []), p.id])]);
    setSent(true);
    setOpen(false);
  };

  return (
    <section className="wrap border-t border-line py-14 lg:py-20" aria-labelledby={`${id}-h`}>
      <div className="grid gap-10 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] lg:gap-16">
        {/* Summary and the way to add one */}
        <div>
          <h2 id={`${id}-h`} className="text-[clamp(1.5rem,2.4vw,2rem)]">Reviews</h2>
          {reviews.length ? (
            <p className="mt-3 flex items-center gap-3 text-[0.95rem] text-ink-2">
              <Stars value={average} />
              <span>{average.toFixed(1)} from {reviews.length} {reviews.length === 1 ? "review" : "reviews"}</span>
            </p>
          ) : (
            <p className="mt-3 text-[0.95rem] text-ink-3">No reviews yet. Worn it? Be the first to say how it fits.</p>
          )}
          {sent ? (
            <p role="status" className="mt-5 border-l-2 border-brand-500 pl-4 text-[0.92rem] text-ink-2">Thank you. Your review will show here once the team has read it.</p>
          ) : (
            !open && <button type="button" className="btn btn--ghost mt-5" onClick={() => setOpen(true)}>Write a review</button>
          )}

          {/* The form */}
          {open && !sent && (
            <form onSubmit={send} noValidate className="mt-6 grid gap-4">
              <fieldset className="m-0 border-0 p-0">
                <legend className="mb-1.5 text-[.8rem] font-medium text-ink-3">Your rating</legend>
                <div className="flex gap-1" role="radiogroup" aria-label="Your rating">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      role="radio"
                      aria-checked={form.stars === n}
                      aria-label={`${n} star${n === 1 ? "" : "s"}`}
                      onClick={() => setForm({ ...form, stars: n })}
                      className="grid h-11 w-11 place-items-center text-brand-500"
                    >
                      <Star className="h-6 w-6" strokeWidth={1.5} fill={n <= form.stars ? "currentColor" : "none"} aria-hidden="true" />
                    </button>
                  ))}
                </div>
              </fieldset>
              <div className="field">
                <label htmlFor={`${id}-name`}>Your name</label>
                <input id={`${id}-name`} autoComplete="given-name" maxLength={40} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </div>
              <div className="field">
                <label htmlFor={`${id}-text`}>Your review</label>
                <textarea id={`${id}-text`} rows={4} maxLength={600} placeholder="How it fits, how it feels, what you wear it for" value={form.text} onChange={(e) => setForm({ ...form, text: e.target.value })} />
              </div>
              {/* Never seen by people; a bot fills it in */}
              <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
                <label htmlFor={`${id}-web`}>Website</label>
                <input id={`${id}-web`} tabIndex={-1} autoComplete="off" value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} />
              </div>
              {error && <p role="alert" className="m-0 text-sm font-semibold text-warn">{error}</p>}
              <div className="flex flex-wrap gap-2.5">
                <button type="submit" className="btn btn--primary" disabled={submit.isPending}>{submit.isPending ? "Sending…" : "Send review"}</button>
                <button type="button" className="btn btn--ghost" onClick={() => setOpen(false)}>Cancel</button>
              </div>
              <p className="m-0 text-xs text-ink-3">Reviews show once the team has read them. Only your name shows with it.</p>
            </form>
          )}
        </div>

        {/* The reviews */}
        {reviews.length > 0 && (
          <ul className="m-0 grid list-none gap-0 divide-y divide-line border-y border-line p-0">
            {reviews.map((r) => (
              <li key={r.id} className="py-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Stars value={r.stars} />
                  <span className="text-[0.8rem] text-ink-4">{formatDate(r.createdAt)}</span>
                </div>
                <p className="mt-3 text-[0.98rem] leading-relaxed text-ink-2">{r.text}</p>
                <p className={cn("mt-2 text-[0.85rem] text-ink-3")}>{r.name}{r.badge ? ` · ${r.badge}` : ""}</p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
