/* Site Queries */
// The storefront's only door to data. One hook per resource; sections that
// share a hook share the cache entry.
import { useQuery } from "@tanstack/react-query";

import type { PageCopy } from "../../services/content/pagesApi";
import type { ProductFilters } from "../../services/types";
import { catalogQueries } from "./catalog";
import { contentQueries } from "./content";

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

export { catalogQueries, contentQueries };
export { assistantGreeting, forgetAssistant, useStyleWith, useAskAssistant, usePlaceOrder, useQuote, demoEmailLink, useCancelGuestOrder, useConfirmSubscription, useGuestReturn, useNewsletterConsent, useSendMessage, useSubmitReview, useSubscribe, useUnsubscribe, useTrackOrder, usePaymentStatus, usePayAgain, goToPesapal, ONLINE_METHODS } from "./forms";
export type { CartLine, DeliveryRegion, Order, PaymentMethod, Product, ProductFilters } from "../../services/types";
