/* Newsletter Form */
import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";

import Modal from "@/components/ui/Modal";
import { useNewsletterConsent, useSubscribe } from "@/store/tanstackStore/queries/site";
import { cn } from "@/utils/cn";
import { t } from "@/i18n/translate";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Join the newsletter, from the footer or anywhere else: one field on a
 * single hairline with an arrow button at its end, the agreed words under
 * it (stored with the address). Signing up under those words is the
 * consent, so the address is on the list at once; no email to confirm.
 * tone="brand" (or "dark") is for dark grounds: cream line and type.
 * variant="boxed" swaps the hairline for a solid field with the gradient
 * button attached (stacked full width on a phone).
 */
export default function NewsletterForm({ source, placeholder = "Your email address", cta = "Sign up", className, formId, tone = "light", variant = "line" }) {
  const boxed = variant === "boxed";
  const dark = tone === "brand" || tone === "dark";
  const [email, setEmail] = useState("");
  const [result, setResult] = useState(null);
  const [thanks, setThanks] = useState(null);
  const closeThanks = () => setThanks(null);
  const subscribe = useSubscribe();
  const { data: consent } = useNewsletterConsent();

  const onSubmit = async (e) => {
    e.preventDefault();
    const clean = email.trim();
    if (!EMAIL.test(clean)) return setResult({ tone: "warn", text: "That email looks a little off. Mind checking it?" });
    try {
      const r = await subscribe.mutateAsync({ email: clean, source });
      setEmail("");
      setResult(null);
      setThanks({ already: Boolean(r.already) });
    } catch (err) {
      setResult({ tone: "warn", text: err.message });
    }
  };

  return (
    <div className={className}>
      {/* Field and button: on one hairline, or boxed */}
      <form
        className={cn(
          boxed ? "flex flex-col gap-2 sm:flex-row sm:gap-0" : "flex items-center border-b transition-colors focus-within:border-current",
          !boxed && (dark ? "border-cream/40" : "border-ink/30"),
        )}
        id={formId}
        noValidate
        onSubmit={onSubmit}
      >
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder={placeholder}
          aria-label={t("Email address")}
          autoComplete="email"
          required
          className={cn(
            "min-h-14 min-w-0 flex-1 bg-transparent text-[1rem] outline-none",
            dark ? "placeholder:text-cream/45" : "placeholder:text-ink-4",
            boxed && "border px-5 transition-colors focus:border-cream/80",
            boxed && (dark ? "border-cream/25 bg-cream/[0.06] text-cream" : "border-line-2 bg-white focus:border-ink"),
          )}
        />
        <button
          className={cn(
            boxed ? "btn btn--primary min-h-14 sm:px-9" : "inline-flex min-h-14 items-center gap-2 pl-4 text-[0.9rem] font-medium transition-opacity hover:opacity-70 disabled:opacity-40",
          )}
          type="submit"
          disabled={subscribe.isPending}
        >
          {cta} <ArrowRight className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
        </button>
      </form>

      {/* What happened */}
      <p className={cn("mt-3 min-h-[1.4em] text-[0.88rem]", result?.tone === "warn" ? (dark ? "text-[#f2b8a8]" : "text-warn") : dark ? "text-cream/85" : "text-ink-2")} role="status">
        {result?.text}
      </p>

      {/* What the shopper agrees to */}
      {consent && (
        <p className={cn("mt-1 text-[0.78rem] leading-relaxed", dark ? "text-cream/55" : "text-ink-3")}>
          {consent} See our <Link to="/privacy" className="underline underline-offset-2">privacy policy</Link>.
        </p>
      )}

      {/* Thank-you pop-up after a successful sign-up */}
      <Modal isOpen={!!thanks} onClose={closeThanks} size="sm" title={thanks?.already ? "You're already on the list" : "Thanks for signing up!"}>
        <p className="text-[1rem] leading-relaxed text-ink-2">
          {thanks?.already ? "Good news, you're already subscribed. See you at the next drop." : "You're on the list. You'll hear about new drops and restocks first."}
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link to="/shop" className="btn btn--primary" onClick={closeThanks}>{t("Shop the range")}</Link>
          <button type="button" className="btn btn--ghost" onClick={closeThanks}>{t("Close")}</button>
        </div>
      </Modal>
    </div>
  );
}
