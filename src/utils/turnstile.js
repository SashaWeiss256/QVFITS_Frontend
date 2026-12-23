/* Cloudflare Turnstile Site Key */
// The bot check's public site key, read at build time. Empty: no widget, and the API skips the check.
export const TURNSTILE_SITE_KEY = import.meta.env.VITE_TURNSTILE_SITE_KEY || "";
