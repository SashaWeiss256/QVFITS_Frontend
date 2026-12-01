/* Copy Field Labels */

// "primaryCta" → "Primary cta", "seo" → "Search engine text".
const NAMES = { seo: "Search engine text", lede: "Text under the title", kicker: "Small line above the title", cta: "Button" };
export const human = (key) => {
  if (NAMES[key]) return NAMES[key];
  const words = String(key).replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[-_]/g, " ").toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
};
