/* Instagram Links */

/** A link to a post or reel on Instagram (https://www.instagram.com/p/…, /reel/…). */
export const isInstagramUrl = (url) => /^https?:\/\/(www\.)?instagram\.com\/(p|reel|tv)\/[\w-]+/i.test(url ?? "");

/** The posts a product page can show: a photo and a real post link each. */
export const livePosts = (posts) => (posts ?? []).filter((p) => p.photo && isInstagramUrl(p.postUrl));
