/* Cloudflare Turnstile */
import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";

import { TURNSTILE_SITE_KEY } from "@/utils/turnstile";

/**
 * Cloudflare's free bot check, for public forms. Usually nothing shows: it
 * checks in the background and only asks the visitor to tick a box when it
 * isn't sure. `onToken` gets the one-time token the API verifies (null when
 * it expires); call `reset()` after each send, as a token works only once.
 * Without VITE_TURNSTILE_SITE_KEY it renders nothing and the API skips it.
 */

const SCRIPT = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
let loading = null;
// The script is fetched once, and only on pages that show a form with the check.
const loadScript = () => {
  loading ??= new Promise((resolve, reject) => {
    if (window.turnstile) return resolve(window.turnstile);
    const s = document.createElement("script");
    s.src = SCRIPT;
    s.async = true;
    s.defer = true;
    s.onload = () => resolve(window.turnstile);
    s.onerror = () => {
      loading = null;
      reject(new Error("Turnstile could not load"));
    };
    document.head.appendChild(s);
  });
  return loading;
};

const Turnstile = forwardRef(function Turnstile({ onToken, action = "newsletter", theme = "auto", className }, ref) {
  const box = useRef(null);
  const widget = useRef(null);
  const latest = useRef(onToken);
  latest.current = onToken;

  useImperativeHandle(ref, () => ({
    reset: () => {
      latest.current?.(null);
      if (widget.current !== null) window.turnstile?.reset(widget.current);
    },
  }));

  useEffect(() => {
    if (!TURNSTILE_SITE_KEY) return undefined;
    let gone = false;
    loadScript()
      .then((ts) => {
        if (gone || !box.current || !ts) return;
        widget.current = ts.render(box.current, {
          sitekey: TURNSTILE_SITE_KEY,
          action,
          theme,
          // Only shows itself when Cloudflare needs the visitor to tick the box.
          appearance: "interaction-only",
          callback: (token) => latest.current?.(token),
          "expired-callback": () => latest.current?.(null),
          "error-callback": () => latest.current?.(null),
        });
      })
      // Blocked (an ad blocker) or offline: no token, so the API asks them to try again.
      .catch(() => latest.current?.(null));
    return () => {
      gone = true;
      if (widget.current !== null) window.turnstile?.remove(widget.current);
      widget.current = null;
    };
  }, [action, theme]);

  if (!TURNSTILE_SITE_KEY) return null;
  return <div ref={box} className={className} />;
});

export default Turnstile;
