/* Newsletter Subscribers Service */
import { http } from "../api/client";
import { routes } from "../api/routes";
import type { Guard } from "../api/guard";
import type { Id, RequestOptions } from "../api/types";
import { logActivity } from "../admin/activityApi";
import type { DocumentPatch } from "../store/patches";
import type { NewsletterSettings, Subscriber, SubscriberSource } from "../types";

/**
 * The newsletter list on the API. Signing up under the consent words is the
 * consent, so the address is on the list at once, with those words kept as
 * the record; the welcome email (with its code) goes once per address, ever.
 * Every newsletter email carries its own signed unsubscribe link.
 * Unsubscribing keeps the record so the address is never mailed again;
 * erasing deletes it.
 */

const N = routes.newsletter;
const A = routes.adminNewsletter;
const ADMIN = { realm: "admin" } as const;

/** `already` when the address was on the list before this sign-up. */
type SignupResult = { status: "subscribed"; email: string; already?: boolean };

/**
 * Sign up from the footer, the home page or checkout: on the list at once.
 * Unsubscribed before: they rejoin. The API limits how often one address can
 * sign up.
 */
export async function subscribe(email: string, { source = "footer", name, guard }: { source?: SubscriberSource; name?: string; customerId?: Id; guard?: Guard & { turnstile?: string } } = {}) {
  return http.post<SignupResult>(N.subscribe, { email, source, name, guard });
}

/** A confirm link sent before sign-ups stopped needing one: it puts them on the list. */
export function confirmSubscription(token: string) {
  return http.post<Subscriber>(N.confirm, { token });
}

/** Every newsletter email's unsubscribe link. */
export function unsubscribe(token: string) {
  return http.post<{ email: string }>(N.unsubscribe, { token });
}

/* The account's newsletter switch (realm: customer): always the account's own email. */

export function subscriptionOf(_email: string) {
  return http.get<Subscriber["status"] | null>(N.mine, { realm: "customer" });
}

export async function setMyNewsletter(on: boolean) {
  const out = await http.put<SignupResult | { status: "unsubscribed" }>(N.mine, { on }, { realm: "customer" });
  return out.status;
}

/** The consent words shown under every signup form, from the admin's newsletter settings. */
export const getNewsletterConsent = ({ signal }: RequestOptions = {}) => http.get<string>(N.consent, { signal });

/* Admin (realm: admin) */

export const listSubscribers = ({ signal }: RequestOptions = {}) => http.get<Subscriber[]>(A.subscribers, { ...ADMIN, signal });

// Staff can unsubscribe someone on request; the record stays, marked unsubscribed.
export async function unsubscribeSubscriber(id: Id) {
  const s = await http.post<Subscriber>(`${A.subscribers}/${id}/unsubscribe`, undefined, ADMIN);
  logActivity({ module: "newsletter", action: "update", entityId: id, summary: `Unsubscribed ${s.email}` });
}

/** Sign-ups still waiting from before confirm links were dropped: on the list, each with the welcome email. */
export async function joinWaitingSubscribers(ids: Id[]) {
  const count = await http.post<number>(`${A.subscribers}/join`, { ids }, ADMIN);
  logActivity({ module: "newsletter", action: "update", summary: `Added ${count} waiting ${count === 1 ? "sign-up" : "sign-ups"} to the list` });
  return count;
}

/** Erase several at once (fake sign-ups, or privacy requests): each address and its consent record go. */
export async function eraseSubscribers(ids: Id[]) {
  const count = await http.post<number>(`${A.subscribers}/erase`, { ids }, ADMIN);
  logActivity({ module: "newsletter", action: "delete", summary: `Erased ${count} ${count === 1 ? "subscriber" : "subscribers"}` });
  return count;
}

/** A privacy request: the address and its consent record are deleted. */
export async function eraseSubscriber(id: Id) {
  await http.del(`${A.subscribers}/${id}`, ADMIN);
  logActivity({ module: "newsletter", action: "delete", entityId: id, summary: "Erased a subscriber at their request" });
}

export const getNewsletterSettings = ({ signal }: RequestOptions = {}) => http.get<NewsletterSettings>(A.settings, { ...ADMIN, signal });

// A welcome email that is switched on needs a subject, a heading and some words; the API checks.
export async function updateNewsletterSettings(patch: DocumentPatch<NewsletterSettings>) {
  const doc = await http.patch<NewsletterSettings>(A.settings, patch, ADMIN);
  logActivity({ module: "newsletter", action: "update", summary: "Updated the newsletter settings" });
  return doc;
}
