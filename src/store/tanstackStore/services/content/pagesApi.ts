/* Page Copy And Navigation Service */
import { http } from "../api/client";
import { routes } from "../api/routes";
import type { RequestOptions } from "../api/types";
import { logActivity } from "../admin/activityApi";
import { localPhoto } from "../catalog/photos";
import type { DocumentPatch } from "../store/patches";
import { linkLookup, type LinkLookup } from "../catalog/attributesApi";
import type { Linked, Photo } from "../types";
import { shopMenuColumns, targetExists, topBarLinks, withHrefs, withoutHrefs } from "@/utils/shopTargets";
import navigationSeed from "@/data/navigation.json";
import pagesSeed from "@/data/pages.json";

/**
 * The words on every page that is not a product, and the fixed menus. The
 * words are edited in the admin (Marketing, Page text) and kept on the API
 * (`site/pages`, `admin/content/pages`); src/data/pages.json is the original
 * copy underneath, so a page never shows blanks and any line the API doesn't
 * hold keeps its original words. The fixed menus stay in navigation.json. Text may carry {tokens} (freeShipping, address, year…) that
 * the page fills from live settings, so a fee change never leaves stale copy.
 *
 * Menus that follow the catalogue are never typed: the Shop menu and the top
 * bar are built from the "Shop by" groups (Catalog, Categories), and the
 * popular searches from the categories and Movement items. Only the fixed
 * pages (About, Help, Legal) come from navigation.json.
 */
export type PageCopy = typeof pagesSeed;
export interface NavLink extends Linked {
  title: string;
}

/**
 * The Shop mega menu, as the shop reads it. Never stored: it is built from
 * the "Shop by" groups, one column per group shown in the menu, its live
 * items in order, then the campaign tile.
 */
export interface ShopMenu {
  columns: { id: string; title: string; links: { id: string; title: string; href: string }[] }[];
  feature: MenuFeatureView;
}

/** The picture tile at the end of the Shop menu: a photo, two lines and a link, all set in the dashboard. */
export interface MenuFeature extends Linked {
  live: boolean;
  kicker: string;
  title: string;
  cta: string;
  /** A photo id in /photos, or an uploaded photo. */
  image?: string | Photo | null;
}
export type MenuFeatureView = MenuFeature & { href: string; photo?: Photo };

export interface Navigation {
  header: NavLink[];
  help: NavLink[];
  legal: NavLink[];
  popularSearches: string[];
}

/**
 * The Shop menu's picture tile is dashboard data on the API (Catalog,
 * Categories, Menu): its photo can be uploaded, swapped or taken away, and it
 * can be switched off. A deleted photo falls back to the shoot's campaign banner.
 */

// The tile's picture: an uploaded photo, a /photos id, or the campaign banner.
const featurePhoto = (doc: MenuFeature) => (doc.image && typeof doc.image === "object" ? doc.image : localPhoto(doc.image || "banner-campaign"));

function featureView(doc: MenuFeature, lookup: LinkLookup): MenuFeatureView {
  const view = withHrefs(doc, lookup) as MenuFeature & { href?: string };
  const photo = featurePhoto(doc);
  // A link to something deleted leaves the tile off rather than pointing nowhere.
  const live = doc.live && (!doc.target || targetExists(doc.target, lookup));
  return { ...view, live, href: view.href ?? "/shop", photo };
}

type FixedNav = { header: NavLink[]; help: NavLink[]; legal: NavLink[] };
const fixed = navigationSeed as unknown as FixedNav;

/** The top bar after Shop: the catalogue's own links (see topBarLinks), then the fixed pages (About). */
export function headerLinks(lookup: LinkLookup): NavLink[] {
  return topBarLinks(lookup, fixed.header);
}

/** The words people are most likely to look for: the categories, then the first Movement items. */
function popularSearches(lookup: LinkLookup): string[] {
  const names = [...lookup.categories.map((c) => c.name), ...lookup.terms.filter((t) => t.groupId === "movement").map((t) => t.name)];
  return [...new Set(names)].slice(0, 8);
}

/**
 * The menus as the shop reads them: every link with its href, links to
 * anything switched off or deleted dropped, and the Shop menu built from the
 * groups.
 */
function navigationView(lookup: LinkLookup, feature: MenuFeature): Navigation & { shopMenu: ShopMenu } {
  const live = <T extends Linked>(links: T[]) => links.filter((l) => !l.target || targetExists(l.target, lookup));
  return {
    header: withHrefs(headerLinks(lookup), lookup) as NavLink[],
    help: withHrefs(live(fixed.help), lookup) as NavLink[],
    legal: withHrefs(live(fixed.legal), lookup) as NavLink[],
    popularSearches: popularSearches(lookup),
    shopMenu: { columns: shopMenuColumns(lookup), feature: featureView(feature, lookup) },
  };
}

const seed = pagesSeed as PageCopy;

/**
 * Stored words laid over the originals: a group is merged key by key, text
 * and lists are taken whole when they are the same kind as the original.
 * Keys the original doesn't have are ignored, so the API can't add fields
 * the pages don't read.
 */
function overlay<T>(base: T, stored: unknown): T {
  if (stored === undefined || stored === null) return base;
  if (Array.isArray(base)) return (Array.isArray(stored) ? stored : base) as T;
  if (base && typeof base === "object") {
    if (typeof stored !== "object" || Array.isArray(stored)) return base;
    const out = { ...base } as Record<string, unknown>;
    for (const k of Object.keys(base)) out[k] = overlay((base as Record<string, unknown>)[k], (stored as Record<string, unknown>)[k]);
    return out as T;
  }
  return (typeof stored === typeof base ? stored : base) as T;
}

/** The stored words, or none: the pages keep the originals if the API doesn't serve them yet or fails. */
async function readPages(path: string, opts: RequestOptions & { realm?: "admin" }) {
  try {
    const doc = await http.get<Partial<PageCopy>>(path, opts);
    return { copy: overlay(seed, doc), onServer: true };
  } catch (err) {
    if ((err as { name?: string }).name === "AbortError") throw err;
    return { copy: seed, onServer: false };
  }
}

export const getPages = async ({ signal }: RequestOptions = {}) => (await readPages(routes.site.pages, { signal })).copy;

/** The page words for the editor; `onServer: false` until the API keeps them, so saving stays off. */
export type PagesForEdit = PageCopy & { onServer: boolean };
export async function getPagesForEdit({ signal }: RequestOptions = {}): Promise<PagesForEdit> {
  const { copy, onServer } = await readPages(routes.adminSite.pages, { realm: "admin", signal });
  return { ...copy, onServer };
}

/** The original words, for "Restore original". */
export const originalPages = (): PageCopy => seed;

/** Saves one or more pages' words (only the pages sent change). */
export async function updatePages(patch: Partial<PageCopy>) {
  const { onServer: _onServer, ...body } = patch as Partial<PagesForEdit>;
  const doc = await http.patch<Partial<PageCopy>>(routes.adminSite.pages, body, { realm: "admin" });
  logActivity({ module: "offers", action: "update", summary: `Updated the page text (${Object.keys(body).join(", ")})` });
  return { ...overlay(seed, doc), onServer: true } as PagesForEdit;
}
// The catalogue and the menu tile come from the API; the fixed links are part of the site's code.
export async function getNavigation({ signal }: RequestOptions = {}) {
  const [lookup, feature] = await Promise.all([linkLookup({ signal }), http.get<MenuFeature>(routes.site.menuFeature, { signal })]);
  return navigationView(lookup, feature);
}

/* Admin (realm: admin) */

/** The tile as stored, with its photo resolved for the editor. */
export async function getMenuFeatureForEdit({ signal }: RequestOptions = {}) {
  const doc = await http.get<MenuFeature>(routes.adminSite.menuFeature, { realm: "admin", signal });
  return { ...doc, photo: featurePhoto(doc) } as MenuFeature & { photo?: Photo };
}

// The editor sends the resolved photo back; only the stored picture is kept, and links keep their target only.
export async function updateMenuFeature(patch: DocumentPatch<MenuFeature & { photo?: Photo }>) {
  const { photo: _photo, ...rest } = withoutHrefs(patch) as typeof patch;
  const doc = await http.patch<MenuFeature>(routes.adminSite.menuFeature, rest, { realm: "admin" });
  logActivity({ module: "categories", action: "update", summary: "Updated the Shop menu tile" });
  return { ...doc, photo: featurePhoto(doc) } as MenuFeature & { photo?: Photo };
}
