/* Site Queries */
// The storefront's only door to data. One hook per resource; sections that
// share a hook share the cache entry.
import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import type { PageCopy } from "../../services/content/pagesApi";
import type { ProductFilters } from "../../services/types";
import { catalogQueries } from "./catalog";
import { contentQueries } from "./content";
import { listenShop } from "../../services/realtime/liveApi";
import { siteRoot } from "../keys";

export const useProducts = (filters?: ProductFilters) => useQuery(catalogQueries.products(filters));
export const useProductSearch = (q: string) => useQuery(catalogQueries.search(q));
export const useProduct = (slug?: string) => useQuery(catalogQueries.product(slug));
export const useProductsByIds = (ids: string[]) => useQuery(catalogQueries.byIds(ids));
export const useFacets = () => useQuery(catalogQueries.facets());
export const useRails = () => useQuery(catalogQueries.rails());
export const useLooks = () => useQuery(catalogQueries.looks());
export const useReviews = () => useQuery(catalogQueries.reviews());
export const useProductReviews = (productId?: string) => useQuery({ ...catalogQueries.productReviews(productId ?? ""), enabled: Boolean(productId) });
export const useSizeChart = () => useQuery(catalogQueries.sizeChart());
export const useSettings = () => useQuery(contentQueries.settings());
export const useHomeContent = () => useQuery(contentQueries.home());
/** The About page's original words (src/data/about.json), shown until the content loads and for Restore original. */
export { aboutOriginal } from "../../services/content/contentApi";
export const useOffers = () => useQuery(contentQueries.offers());
export const useNavigation = () => useQuery(contentQueries.navigation());
export const useFaq = () => useQuery(contentQueries.faq());
export const useShippingZones = () => useQuery(contentQueries.shippingZones());
export const usePaymentMethods = () => useQuery(contentQueries.paymentMethods());

/** One page's copy from the admin's Pages module: usePageCopy("about"). */
export const usePageCopy = <K extends keyof PageCopy>(page: K) => useQuery({ ...contentQueries.pages(), select: (doc: PageCopy) => doc[page] });

/*
 * The storefront stays current while it is open: when the admin saves a
 * product, a price, a category, the home page or a setting, or an order
 * takes the last of a size, the API says which part changed
 * (shop:changed { scopes }) and that part is read again. Visitors refetch
 * over a short random spread, so one save doesn't arrive as every visitor at
 * the same instant. Only queries on screen refetch; the rest are marked stale.
 */
const LIVE_SHOP: Record<string, readonly (readonly unknown[])[]> = {
  catalog: [catalogQueries.all(), [...siteRoot, "style-with"]],
  content: [contentQueries.all()],
};
const SPREAD_MS = 2_000;

export function useLiveShop() {
  const queryClient = useQueryClient();
  useEffect(() => {
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const stop = listenShop({
      "shop:changed": ({ scopes }: { scopes: string[] }) => {
        const timer = setTimeout(() => {
          timers.delete(timer);
          for (const scope of scopes) for (const queryKey of LIVE_SHOP[scope] ?? []) queryClient.invalidateQueries({ queryKey });
        }, Math.random() * SPREAD_MS);
        timers.add(timer);
      },
    });
    return () => {
      stop();
      timers.forEach(clearTimeout);
    };
  }, [queryClient]);
}

export { catalogQueries, contentQueries };
export { assistantGreeting, forgetAssistant, useStyleWith, useAskAssistant, usePlaceOrder, useQuote, demoEmailLink, useCancelGuestOrder, useConfirmSubscription, useGuestReturn, useNewsletterConsent, useSendMessage, useSubmitReview, useSubscribe, useUnsubscribe, useTrackOrder, usePaymentStatus, usePayAgain, goToPesapal, ONLINE_METHODS } from "./forms";
export type { CartLine, DeliveryRegion, Order, PaymentMethod, Product, ProductFilters } from "../../services/types";
