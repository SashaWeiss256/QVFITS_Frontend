/* Admin Offers, Settings, Messages And Newsletter Documents */
import { queryOptions, useMutation, useQuery } from "@tanstack/react-query";

import { listCampaignWaiting, listCampaigns, removeCampaign, saveCampaign, scheduleCampaign, sendCampaign, sendCampaignToMore, unscheduleCampaign } from "../../services/marketing/campaignsApi";
import { eraseSubscriber, eraseSubscribers, getNewsletterSettings, joinWaitingSubscribers, listSubscribers, unsubscribeSubscriber, updateNewsletterSettings } from "../../services/marketing/subscribersApi";
import { listOutbox, previewEmail, retryEmail } from "../../services/notifications/outboxApi";

import { listVeeQuestions, veeQuestionsCrud } from "../../services/assistant/veeQuestionsApi";
import { listMessages, messagesCrud } from "../../services/content/contactApi";
import { getMenuFeatureForEdit, getPagesForEdit, originalPages, updateMenuFeature, updatePages, type MenuFeature, type PagesForEdit, type PageCopy } from "../../services/content/pagesApi";
import { getHomeForEdit, updateHome, type HomeForEdit } from "../../services/content/contentApi";
import { getSettings, updateSettings } from "../../services/content/settingsApi";
import { getOffersForEdit, updateOffers, type Offers } from "../../services/marketing/offersApi";
import { listAllPaymentMethods, paymentMethodsCrud } from "../../services/settings/paymentMethodsApi";
import { listAllShippingZones, shippingCrud } from "../../services/settings/shippingApi";
import type { DocumentPatch } from "../../services/store/patches";
import type { Photo, Campaign, ContactMessage, Id, VeeQuestion, NewsletterSettings, PaymentMethodOption, ShippingZone, ShopSettings, Subscriber } from "../../services/types";
import { adminRoot, siteRoot } from "../keys";
import { collectionQueries, crudResource, documentQueries, type DocumentResource } from "./collection";

// Every one of these is read by the storefront too.
const SITE = [siteRoot] as const;

export const offersResource: DocumentResource<Offers, DocumentPatch<Offers>> = {
  queries: documentQueries("offers", getOffersForEdit, "offers"),
  update: updateOffers,
  saved: "Offers saved",
  alsoInvalidates: SITE,
};

// The site's own words, for Restore original in Page text and the About page.
export { originalPages };
export { aboutOriginal } from "../../services/content/contentApi";

// The words on every page (admin: Page text); saving sends only the pages changed.
export const pagesResource: DocumentResource<PagesForEdit, Partial<PageCopy>> = {
  queries: documentQueries("pages", getPagesForEdit, "the page text"),
  update: updatePages,
  saved: "Page text saved",
  alsoInvalidates: SITE,
};

// The home page's hero, Shop by movement and Seen on you (admin: Home page).
export const homeResource: DocumentResource<HomeForEdit, DocumentPatch<HomeForEdit>> = {
  queries: documentQueries("home", getHomeForEdit, "the home page"),
  update: updateHome,
  saved: "Home page saved",
  alsoInvalidates: SITE,
};

export const menuFeatureResource: DocumentResource<MenuFeature & { photo?: Photo }, DocumentPatch<MenuFeature & { photo?: Photo }>> = {
  queries: documentQueries("menu-feature", getMenuFeatureForEdit, "the menu tile"),
  update: updateMenuFeature,
  saved: "Menu tile saved",
  alsoInvalidates: SITE,
};

export const settingsResource: DocumentResource<ShopSettings, DocumentPatch<ShopSettings>> = {
  queries: documentQueries("settings", getSettings, "settings"),
  update: updateSettings,
  saved: "Settings saved",
  alsoInvalidates: SITE,
};

export const messagesResource = crudResource<ContactMessage>("messages", messagesCrud, { noun: "Message", list: listMessages, alsoInvalidates: [] });
export const veeQuestionsResource = crudResource<VeeQuestion>("vee-questions", veeQuestionsCrud, { noun: "Question", list: listVeeQuestions, alsoInvalidates: [] });
export const shippingResource = crudResource<ShippingZone>("shipping-zones", shippingCrud, { noun: "Delivery zone", list: listAllShippingZones });
export const paymentMethodsResource = crudResource<PaymentMethodOption>("payment-methods", paymentMethodsCrud, { noun: "Payment method", list: listAllPaymentMethods });

// The newsletter: the list, campaigns, its settings and the email outbox.
export const subscriberQueries = collectionQueries<Subscriber>("subscribers", listSubscribers, { label: "the newsletter list" });
export const useSubscribers = () => useQuery(subscriberQueries.list());
export const useUnsubscribeSubscriber = () =>
  useMutation({ mutationFn: (id: Id) => unsubscribeSubscriber(id), meta: { invalidates: [subscriberQueries.all()], success: "Unsubscribed" } });
// Erasing deletes the subscriber and their consent record entirely (a privacy request).
// Waiting sign-ups join the list; their welcome emails land in the outbox.
export const useJoinWaitingSubscribers = () =>
  useMutation({ mutationFn: (ids: Id[]) => joinWaitingSubscribers(ids), meta: { invalidates: [subscriberQueries.all(), [...adminRoot, "outbox"]], success: "Added to the list" } });
export const useEraseSubscribers = () =>
  useMutation({ mutationFn: (ids: Id[]) => eraseSubscribers(ids), meta: { invalidates: [subscriberQueries.all(), campaignQueries.all()], success: (n: unknown) => `Erased ${n}` } });
export const useEraseSubscriber = () =>
  useMutation({ mutationFn: (id: Id) => eraseSubscriber(id), meta: { invalidates: [subscriberQueries.all()], success: "Erased" } });

export const campaignQueries = collectionQueries<Campaign>("campaigns", listCampaigns, { label: "campaigns" });
const outboxKey = [...adminRoot, "outbox"] as const;
const campaignWrite = { invalidates: [campaignQueries.all(), outboxKey] };
export const useCampaigns = () => useQuery(campaignQueries.list());
export const useSaveCampaign = () => useMutation({ mutationFn: saveCampaign, meta: { ...campaignWrite, success: "Draft saved" } });
export const useScheduleCampaign = () =>
  useMutation({ mutationFn: ({ id, sendAt }: { id: Id; sendAt: string }) => scheduleCampaign(id, sendAt), meta: { ...campaignWrite, success: "Scheduled" } });
export const useUnscheduleCampaign = () => useMutation({ mutationFn: (id: Id) => unscheduleCampaign(id), meta: { ...campaignWrite, success: "Back to draft" } });
export const useSendCampaign = () => useMutation({ mutationFn: (id: Id) => sendCampaign(id), meta: { ...campaignWrite, success: "Sent" } });
// Who joined after a campaign went; fresh each time the dialog opens.
export const useCampaignWaiting = (id: Id | null) =>
  useQuery(queryOptions({ queryKey: [...campaignQueries.all(), "waiting", id], queryFn: ({ signal }) => listCampaignWaiting(id!, { signal }), enabled: Boolean(id), staleTime: 0, meta: { label: "who hasn't had it" } }));
export const useSendCampaignToMore = () =>
  useMutation({ mutationFn: ({ id, ids }: { id: Id; ids: Id[] }) => sendCampaignToMore(id, ids), meta: { ...campaignWrite, success: (n: unknown) => `Sent to ${n} ${n === 1 ? "subscriber" : "subscribers"}` } });
export const useRemoveCampaign = () => useMutation({ mutationFn: (id: Id) => removeCampaign(id), meta: { ...campaignWrite, success: "Deleted" } });

export const newsletterSettingsResource: DocumentResource<NewsletterSettings, DocumentPatch<NewsletterSettings>> = {
  queries: documentQueries("newsletter-settings", getNewsletterSettings, "the newsletter settings"),
  update: updateNewsletterSettings,
  saved: "Newsletter settings saved",
};

// The emails the shop would have sent, until an email service is connected.
// Refetched every 15 seconds while open, so a queued email is seen going out.
export const useOutbox = () =>
  useQuery(queryOptions({ queryKey: outboxKey, queryFn: ({ signal }) => listOutbox({ signal }), meta: { label: "the outbox" }, refetchInterval: 15_000 }));
// A sent email never changes, so its preview is kept while the page is open.
export const useEmailPreview = (id: Id | null) =>
  useQuery(queryOptions({ queryKey: [...outboxKey, "preview", id], queryFn: ({ signal }) => previewEmail(id!, { signal }), enabled: Boolean(id), staleTime: Infinity, meta: { label: "the email" } }));
export const useRetryEmail = () => useMutation({ mutationFn: (id: Id) => retryEmail(id), meta: { invalidates: [outboxKey], success: "Sending again" } });
