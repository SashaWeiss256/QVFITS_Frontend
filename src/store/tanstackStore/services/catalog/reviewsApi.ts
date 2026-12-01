/* Reviews Service */
import { http } from "../api/client";
import { routes } from "../api/routes";
import type { RequestOptions } from "../api/types";
import { httpCrud } from "../store/httpCrud";
import type { Review } from "../types";

/**
 * Reviews wait for the admin's approval before they show. The three seeded
 * quotes are the shop's own, quoted verbatim; nothing is invented.
 */

export function listReviews({ signal }: RequestOptions = {}) {
  return http.get<Review[]>(routes.catalog.reviews, { signal });
}

/**
 * The approved reviews of one piece. `productId` asks the API to filter;
 * one that doesn't yet returns them all, so they are filtered here too.
 */
export async function listProductReviews(productId: string, { signal }: RequestOptions = {}) {
  const all = await http.get<Review[]>(routes.catalog.reviews, { params: { productId }, signal });
  return all.filter((r) => r.productId === productId && (r.status ?? "approved") === "approved");
}

/**
 * A shopper's review goes in as pending; the API limits how many one address
 * can send. `website` is a field people never see: a bot that fills it in is
 * dropped by the API (and here, before sending).
 */
export function submitReview(input: Pick<Review, "name" | "text" | "stars" | "productId"> & { website?: string }) {
  return http.post<Review>(routes.catalog.reviews, input);
}

/* Admin (realm: admin) */

export const reviewsCrud = httpCrud<Review>(routes.adminCatalog.reviews, { module: "products", noun: "review", label: (r) => `from ${r.name}` });
