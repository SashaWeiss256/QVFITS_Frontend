/* Newsletter Subscribers */
import { useState } from "react";
import { Gift, MailCheck, MailQuestion, MailX, ShieldAlert, UserPlus } from "lucide-react";

import ConfirmDialog from "@/components/ui/ConfirmDialog";
import StatusChip from "@/components/ui/StatusChip";
import { useAdminAuth } from "@/store/context/AdminAuthContext";
import { useEraseSubscriber, useEraseSubscribers, useJoinWaitingSubscribers, useSubscribers, useUnsubscribeSubscriber } from "@/store/tanstackStore/queries/admin";
import Button from "@/components/ui/Button";
import { formatDate } from "@/utils/format";
import DataTable from "@/AdminDashboard/components/DataTable";
import PageHeader from "@/AdminDashboard/components/PageHeader";
import Panel from "@/AdminDashboard/components/Panel";
import StatCard from "@/AdminDashboard/components/StatCard";
import { Notice, SplitBar, StatRow } from "../parts";

// "Waiting": signed up when joining still needed an emailed confirm link, and never tapped it.
const STATUS = [{ value: "subscribed", label: "Subscribed" }, { value: "pending", label: "Waiting" }, { value: "unsubscribed", label: "Unsubscribed" }];
const SOURCE = { footer: "Footer", home: "Home page", checkout: "Checkout", account: "Their account", resubscribe: "Rejoined" };
const MONTH = 30 * 86_400_000;

// Fake-looking addresses, from the API's checks; the rest of the flags are what Brevo reported.
const FAKE = new Set(["dotted", "same-inbox"]);
const FLAG_LABEL = { dotted: "Looks fake", "same-inbox": "Looks fake", hard_bounce: "Bounced", invalid_email: "Not valid", blocked: "Blocked", spam: "Marked spam" };
const FLAGS = [{ value: "fake", label: "Looks fake" }, { value: "brevo", label: "Reported by Brevo" }, { value: "none", label: "Not flagged" }];

/**
 * Everyone who joined, with the consent they gave. Nobody is added by hand:
 * signing up in the shop, under the consent words, puts them straight on the
 * list. Unsubscribe keeps the record so
 * the address is never mailed again; Erase deletes it for a privacy request.
 */
export default function Subscribers() {
  const { data: subs = [], isLoading } = useSubscribers();
  const unsubscribe = useUnsubscribeSubscriber();
  const erase = useEraseSubscriber();
  const eraseMany = useEraseSubscribers();
  const joinWaiting = useJoinWaitingSubscribers();
  const { can } = useAdminAuth();
  const [pending, setPending] = useState(null);
  // "Joined in 30 days" counts from when the page opened.
  const [now] = useState(() => Date.now());
  const count = (s) => subs.filter((x) => x.status === s).length;
  // Flagged ones are left out of "Add all": a bot shouldn't be welcomed on to the list.
  const waiting = subs.filter((s) => s.status === "pending" && !s.flag);
  const fake = subs.filter((s) => FAKE.has(s.flag));

  return (
    <>
      <PageHeader lede="Everyone who joined from the shop. Signing up puts them straight on the list, and every subscriber gets your campaigns." />
      <StatRow label="The list">
        <StatCard label="Subscribed" icon={MailCheck} loading={isLoading} value={count("subscribed")} note="Get every campaign" />
        <StatCard label="Unsubscribed" icon={MailX} loading={isLoading} value={count("unsubscribed")} note="Never mailed again" />
        <StatCard label="Welcomed" icon={Gift} loading={isLoading} value={subs.filter((s) => s.welcomeSentAt).length} note="Got the welcome email" />
        <StatCard label="Joined in 30 days" icon={UserPlus} loading={isLoading} value={subs.filter((s) => now - Date.parse(s.createdAt) < MONTH).length} note="New this month" />
      </StatRow>
      {/* Sign-ups that look like bots, ready to erase in one go */}
      {fake.length > 0 && (
        <Notice
          tone="warn"
          icon={ShieldAlert}
          title={`${fake.length} ${fake.length === 1 ? "address looks" : "addresses look"} fake`}
          action={can("newsletter", "delete") && <Button variant="soft" loading={eraseMany.isPending} onClick={() => setPending({ kind: "erase-many", ids: fake.map((s) => s.id), what: "fake-looking" })}>Erase all {fake.length}</Button>}
        >
          Gmail addresses full of dots, or several addresses that reach one Gmail inbox: a common bot trick that lands your emails with someone who never signed up. Filter by Looks fake to check them first.
        </Notice>
      )}
      {/* Sign-ups from before joining went direct: they consented, so staff can add them, each with the welcome email */}
      {waiting.length > 0 && (
        <Notice
          icon={MailQuestion}
          title={`${waiting.length} ${waiting.length === 1 ? "sign-up is" : "sign-ups are"} waiting`}
          action={can("newsletter", "edit") && <Button variant="soft" loading={joinWaiting.isPending} onClick={() => setPending({ kind: "join", ids: waiting.map((s) => s.id) })}>Add all to the list</Button>}
        >
          They signed up when joining still needed a confirm link and never tapped it. Adding them puts them on the list and sends each the welcome email.
        </Notice>
      )}
      {/* How the list divides, at a glance */}
      {subs.length > 0 && (
        <Panel title="List health" hint="Subscribed addresses are your audience; unsubscribed ones are never mailed again." className="mb-6">
          <SplitBar parts={[
            { label: "Subscribed", value: count("subscribed"), className: "bg-brand-grad" },
            { label: "Unsubscribed", value: count("unsubscribed"), className: "bg-line-2" },
          ]} />
        </Panel>
      )}
      <Panel title="Everyone on the list" hint="Open the filters to narrow by status or where they joined. Export downloads the subscribed addresses." flush={false}>
        <DataTable
          filterDrawer
          rows={subs}
          loading={isLoading}
          columns={[
            {
              key: "email",
              label: "Subscriber",
              sort: (s) => s.email,
              render: (s) => (
                <span>
                  <strong>{s.email}</strong>
                  {s.name && <span className="block text-xs text-ink-3">{s.name}</span>}
                  {s.flag && <span className="mt-1 block text-xs font-semibold text-warn" title={s.flagText ?? undefined}>{FLAG_LABEL[s.flag] ?? "Flagged"}: <span className="font-normal">{s.flagText}</span></span>}
                </span>
              ),
            },
            { key: "status", label: "Status", render: (s) => <StatusChip status={s.status === "subscribed" ? "active" : s.status === "pending" ? "pending" : "inactive"} label={STATUS.find((x) => x.value === s.status)?.label} /> },
            { key: "source", label: "Joined from", render: (s) => SOURCE[s.source] ?? s.source },
            { key: "consentedAt", label: "Joined", sort: (s) => s.consentedAt, render: (s) => <span title={s.consentText}>{formatDate(s.consentedAt)}</span> },
          ]}
          initialSort={{ key: "consentedAt", dir: "desc" }}
          search={(s) => `${s.email} ${s.name ?? ""}`}
          searchLabel="Search email or name"
          filters={[
            { id: "status", label: "Status", options: STATUS, test: (s, v) => s.status === v },
            { id: "source", label: "Joined from", options: Object.entries(SOURCE).map(([value, label]) => ({ value, label })), test: (s, v) => s.source === v },
            { id: "flag", label: "Flag", options: FLAGS, test: (s, v) => (v === "fake" ? FAKE.has(s.flag) : v === "brevo" ? Boolean(s.flag) && !FAKE.has(s.flag) : !s.flag) },
          ]}
          bulkActions={can("newsletter", "delete") && ((ids, clear) => (
            <button type="button" className="btn btn--danger min-h-9 px-3 text-xs" onClick={() => setPending({ kind: "erase-many", ids, clear, what: "picked" })}>Erase</button>
          ))}
          rowActions={(s) => [
            { label: "Add to the list", onClick: () => setPending({ kind: "join", ids: [s.id], s }), hidden: s.status !== "pending" || Boolean(s.flag) || !can("newsletter", "edit") },
            { label: "Unsubscribe", onClick: () => setPending({ kind: "unsubscribe", s }), hidden: s.status === "unsubscribed" || !can("newsletter", "edit") },
            { label: "Erase (privacy request)", danger: true, onClick: () => setPending({ kind: "erase", s }), hidden: !can("newsletter", "delete") },
          ]}
          exportName="newsletter-subscribed"
          exportRow={(s) => (s.status === "subscribed" ? { email: s.email, name: s.name ?? "", source: s.source, consentedAt: s.consentedAt } : null)}
          empty="Nobody yet. Sign-ups from the footer and the home page land here."
        />
      </Panel>
      <ConfirmDialog
        isOpen={Boolean(pending)}
        onClose={() => setPending(null)}
        title={pending?.kind === "join" ? "Add to the list?" : pending?.kind === "erase-many" ? `Erase ${pending.ids.length} ${pending.ids.length === 1 ? "address" : "addresses"}?` : pending?.kind === "erase" ? "Erase this subscriber?" : "Unsubscribe them?"}
        itemName={pending?.s?.email}
        confirmLabel={pending?.kind === "join" ? "Add and send welcome" : pending?.kind === "erase" || pending?.kind === "erase-many" ? "Erase" : "Unsubscribe"}
        {...(pending?.kind === "join" && {
          variant: "primary",
          message: <>{pending.s ? <strong>{pending.s.email}</strong> : `${pending.ids.length} waiting ${pending.ids.length === 1 ? "sign-up" : "sign-ups"}`} will be on the list and get the welcome email{pending.s ? "" : ", each once"}.</>,
        })}
        {...(pending?.kind === "erase-many" && {
          message: <>The {pending.ids.length} {pending.what} {pending.ids.length === 1 ? "address" : "addresses"} and {pending.ids.length === 1 ? "its" : "their"} consent records are deleted. This can't be undone.</>,
        })}
        loading={unsubscribe.isPending || erase.isPending || eraseMany.isPending || joinWaiting.isPending}
        onConfirm={async () => {
          if (pending.kind === "erase-many") {
            await eraseMany.mutateAsync(pending.ids);
            pending.clear?.();
          } else if (pending.kind === "join") await joinWaiting.mutateAsync(pending.ids);
          else await (pending.kind === "erase" ? erase : unsubscribe).mutateAsync(pending.s.id);
          setPending(null);
        }}
      />
    </>
  );
}
