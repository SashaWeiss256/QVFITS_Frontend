/* Newsletter Campaigns */
import { useState } from "react";
import { CalendarClock, FilePenLine, Plus, Send, Users } from "lucide-react";

import Button from "@/components/ui/Button";
import StatusChip from "@/components/ui/StatusChip";
import { useAdminAuth } from "@/store/context/AdminAuthContext";
import { useCampaigns, useSubscribers } from "@/store/tanstackStore/queries/admin";
import { formatDateTime } from "@/utils/format";
import DataTable from "@/AdminDashboard/components/DataTable";
import PageHeader from "@/AdminDashboard/components/PageHeader";
import Panel from "@/AdminDashboard/components/Panel";
import StatCard from "@/AdminDashboard/components/StatCard";
import { Notice, StatRow } from "../parts";
import CampaignEditor from "./CampaignEditor";
import SendToNew from "./SendToNew";

const BLANK = { subject: "", previewText: "", heading: "", body: "", productIds: [], cta: { label: "Shop now", target: {} } };
// "sending" lasts the moment its emails are being queued.
const STATE = { draft: ["draft", "Draft"], scheduled: ["pending", "Scheduled"], sending: ["pending", "Sending"], sent: ["active", "Sent"] };

/**
 * Emails to the list: write one, then send it now or schedule it. A sent
 * campaign is kept, locked, with how many it reached. Every
 * subscriber receives it, each with their own unsubscribe link.
 */
export default function Campaigns() {
  const { data: campaigns = [], isLoading } = useCampaigns();
  const { data: subs = [] } = useSubscribers();
  const { can } = useAdminAuth();
  const [editing, setEditing] = useState(null);
  // A sent campaign being sent to people who joined after it went.
  const [toNew, setToNew] = useState(null);
  const canEdit = can("newsletter", "edit");
  const confirmed = subs.filter((s) => s.status === "subscribed").length;

  const by = (st) => campaigns.filter((x) => x.status === st);
  const next = by("scheduled").sort((a, b) => Date.parse(a.sendAt) - Date.parse(b.sendAt))[0];

  return (
    <>
      <PageHeader
        lede="Write an email, preview it, then send it now or schedule it. Every subscriber receives it, each with their own unsubscribe link."
        action={canEdit && <Button onClick={() => setEditing(BLANK)}><Plus className="h-4 w-4" aria-hidden="true" /> <span className="btn-label">New campaign</span></Button>}
      />
      <StatRow label="Campaigns">
        <StatCard label="Audience" icon={Users} value={confirmed} note="Subscribers" />
        <StatCard label="Drafts" icon={FilePenLine} loading={isLoading} value={by("draft").length} note="Not sent yet" />
        <StatCard label="Scheduled" icon={CalendarClock} loading={isLoading} value={by("scheduled").length} note="Waiting for their time" />
        <StatCard label="Sent" icon={Send} loading={isLoading} value={by("sent").length} note="Kept, with who they reached" />
      </StatRow>
      {next && <Notice icon={CalendarClock} title={`Next send: ${next.subject || "Untitled"}`}>Goes out {formatDateTime(next.sendAt)} to {confirmed} {confirmed === 1 ? "subscriber" : "subscribers"}.</Notice>}
      <Panel title="All campaigns" hint="Open one to edit it. A sent campaign opens read only.">
        <DataTable
          rows={campaigns}
          loading={isLoading}
          columns={[
            { key: "subject", label: "Subject", sort: (c) => c.subject, render: (c) => <span><strong>{c.subject}</strong>{c.previewText && <span className="block text-xs text-ink-3">{c.previewText}</span>}</span> },
            { key: "status", label: "Status", render: (c) => <StatusChip status={(STATE[c.status] ?? STATE.draft)[0]} label={(STATE[c.status] ?? [null, c.status])[1]} /> },
            { key: "when", label: "When", sort: (c) => c.sentAt ?? c.sendAt ?? c.updatedAt, render: (c) => (c.sentAt ? `Sent ${formatDateTime(c.sentAt)}` : c.sendAt ? `For ${formatDateTime(c.sendAt)}` : `Edited ${formatDateTime(c.updatedAt)}`) },
            {
              key: "recipients",
              label: "Reached",
              align: "right",
              render: (c) => (c.status !== "sent" ? <span className="text-ink-4">-</span> : (
                <span>
                  {c.recipients}
                  {/* Joined since it went: a button to send it to them */}
                  {c.waiting > 0 && (canEdit
                    ? <button type="button" className="mt-1 block text-xs text-brand-600 underline" onClick={(e) => { e.stopPropagation(); setToNew(c); }}>{c.waiting} new: send to them</button>
                    : <span className="mt-1 block text-xs text-ink-3">{c.waiting} joined since</span>)}
                </span>
              )),
            },
          ]}
          rowActions={(c) => [{ label: `Send to new subscribers (${c.waiting ?? 0})`, onClick: () => setToNew(c), hidden: c.status !== "sent" || !c.waiting || !canEdit }]}
          onRowClick={(c) => setEditing(c)}
          empty="No campaigns yet. Write the first one: a new drop, a restock or an offer."
        />
      </Panel>
      {toNew && <SendToNew campaign={toNew} onClose={() => setToNew(null)} />}
      {editing && <CampaignEditor key={editing.id ?? "new"} initial={editing} confirmed={confirmed} onClose={() => setEditing(null)} />}
    </>
  );
}
