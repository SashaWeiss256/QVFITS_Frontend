/* Send A Campaign To New Subscribers */
import { useState } from "react";

import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import { useCampaignWaiting, useSendCampaignToMore } from "@/store/tanstackStore/queries/admin";
import { formatDate } from "@/utils/format";

/**
 * A sent campaign, for the people who joined after it went: each is listed
 * and ticked, untick anyone to leave out, then send. Whoever already has it
 * is never sent it again (the API checks too).
 */
export default function SendToNew({ campaign, onClose }) {
  const waiting = useCampaignWaiting(campaign.id);
  const send = useSendCampaignToMore();
  const people = waiting.data ?? [];
  // Everyone starts ticked; this holds the ones left out.
  const [left, setLeft] = useState(() => new Set());
  const picked = people.filter((s) => !left.has(s.id));
  const toggle = (id) => setLeft((was) => {
    const next = new Set(was);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    return next;
  });

  return (
    <Modal
      isOpen
      onClose={onClose}
      dismissable={!send.isPending}
      title={`Send "${campaign.subject}" to new subscribers`}
      footer={
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-sm text-ink-3">{picked.length} of {people.length} picked</span>
          <div className="flex gap-3">
            <Button variant="ghost" onClick={onClose} disabled={send.isPending}>Cancel</Button>
            <Button
              disabled={!picked.length}
              loading={send.isPending}
              onClick={async () => {
                await send.mutateAsync({ id: campaign.id, ids: picked.map((s) => s.id) });
                onClose();
              }}
            >
              Send to {picked.length}
            </Button>
          </div>
        </div>
      }
    >
      <p className="m-0 mb-4 text-sm text-ink-2">They joined after this campaign went out. Each gets it as it was sent, with their own unsubscribe link. Nobody who already has it is sent it again.</p>
      {waiting.isLoading ? (
        <div className="h-40 animate-pulse rounded-[14px] bg-line" aria-label="Loading who hasn't had it" />
      ) : !people.length ? (
        <p className="m-0 rounded-[14px] bg-white px-4 py-3 text-sm text-ink-3">Everyone on the list has had this campaign.</p>
      ) : (
        <fieldset className="m-0 border-0 p-0">
          <legend className="sr-only">Who to send it to</legend>
          <div className="mb-2 flex gap-4 text-xs">
            <button type="button" className="text-brand-600 underline" onClick={() => setLeft(new Set())}>Tick all</button>
            <button type="button" className="text-brand-600 underline" onClick={() => setLeft(new Set(people.map((s) => s.id)))}>Untick all</button>
          </div>
          <ul className="m-0 grid max-h-[50dvh] list-none gap-1 overflow-y-auto rounded-[14px] border border-line bg-white p-2">
            {people.map((s) => (
              <li key={s.id}>
                <label className="flex cursor-pointer items-center gap-3 rounded-[10px] px-2 py-2 hover:bg-cream">
                  <input type="checkbox" checked={!left.has(s.id)} onChange={() => toggle(s.id)} className="h-4 w-4 accent-brand-500" />
                  <span className="min-w-0 flex-1">
                    <strong className="block truncate text-sm">{s.email}</strong>
                    {s.name && <span className="block truncate text-xs text-ink-3">{s.name}</span>}
                  </span>
                  <span className="shrink-0 text-xs text-ink-3">Joined {formatDate(s.consentedAt)}</span>
                </label>
              </li>
            ))}
          </ul>
        </fieldset>
      )}
    </Modal>
  );
}
