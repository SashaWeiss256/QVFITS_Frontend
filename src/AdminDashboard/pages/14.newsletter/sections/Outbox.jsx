/* Email Outbox */
import { useState } from "react";
import { CheckCircle2, Clock3, MailWarning, Smartphone } from "lucide-react";

import Button from "@/components/ui/Button";

import StatusChip from "@/components/ui/StatusChip";
import { useOutbox, useRetryEmail } from "@/store/tanstackStore/queries/admin";
import { formatDateTime } from "@/utils/format";
import DataTable from "@/AdminDashboard/components/DataTable";
import PageHeader from "@/AdminDashboard/components/PageHeader";
import Panel from "@/AdminDashboard/components/Panel";
import StatCard from "@/AdminDashboard/components/StatCard";
import { Notice, StatRow } from "../parts";
import EmailDetails from "./EmailDetails";

const KIND = {
  "newsletter-confirm": "Newsletter confirmation",
  "newsletter-welcome": "Welcome email",
  campaign: "Campaign",
  "order-update": "Order update",
  "password-reset": "Password reset",
  "account-confirm": "Account confirmation",
  "low-stock": "Low stock alert",
  "staff-invite": "Team invite",
  "new-message": "New message",
};

// What happened to each email, short enough for the column; the page's intro explains Held and Phone only.
const STATUS = {
  queued: "Sending",
  sent: "Sent",
  failed: "Failed",
  held: "Held",
  no_email: "Phone only",
};

/**
 * Every email the shop sends, sent through Zoho Mail by the API's queue, with
 * what happened to each. One that failed, or was held before the mailbox was
 * set up, can be sent again.
 */
export default function Outbox() {
  const { data: mail = [], isLoading } = useOutbox();
  const retry = useRetryEmail();
  const [openId, setOpenId] = useState(null);
  // Read from the live list, so the popup follows the status as it changes.
  const open = mail.find((m) => m.id === openId) ?? null;
  const n = (...s) => mail.filter((m) => s.includes(m.status)).length;
  const stuck = mail.filter((m) => ["failed", "held"].includes(m.status));
  return (
    <>
      <PageHeader lede="Every email the shop sends, and whether it went. Failed ones are tried again on their own a few times; you can also send them again from here." />
      <StatRow label="Email status">
        <StatCard label="Sent" icon={CheckCircle2} loading={isLoading} value={n("sent")} note="Delivered to the mail server" />
        <StatCard label="Sending" icon={Clock3} loading={isLoading} value={n("queued")} note="In the queue now" />
        <StatCard label="Needs attention" icon={MailWarning} loading={isLoading} value={n("failed", "held")} note="Failed, or held with no mailbox" />
        <StatCard label="Phone only" icon={Smartphone} loading={isLoading} value={n("no_email")} note="No email given: send on WhatsApp" />
      </StatRow>
      {stuck.length > 0 && (
        <Notice
          tone="warn"
          title={`${stuck.length} ${stuck.length === 1 ? "email has" : "emails have"} not gone out`}
          action={<Button variant="soft" onClick={() => stuck.forEach((m) => retry.mutate(m.id))} loading={retry.isPending}>Send all again</Button>}
        >
          Held means no mailbox was set up when it was written. Once the mailbox is connected, send them again.
        </Notice>
      )}
      <Panel title="All emails" hint="Newest first. Open an email to see it as it was sent, with its details.">
        <DataTable
          filterDrawer
          rows={mail}
          loading={isLoading}
          onRowClick={(m) => setOpenId(m.id)}
          columns={[
            { key: "createdAt", label: "When", sort: (m) => m.createdAt, render: (m) => formatDateTime(m.createdAt) },
            { key: "to", label: "To", sort: (m) => m.to },
            { key: "kind", label: "Kind", render: (m) => KIND[m.kind] ?? m.kind },
            { key: "subject", label: "Email", card: "wide", render: (m) => <span><strong>{m.subject}</strong><span className="block max-w-[38ch] truncate text-xs text-ink-3">{m.body}</span></span> },
            { key: "status", label: "Status", sort: (m) => m.status, render: (m) => <span title={m.error ?? undefined}><StatusChip status={m.status} label={STATUS[m.status] ?? m.status} />{m.error && m.status !== "no_email" && <span className="mt-1 block max-w-[28ch] truncate text-xs text-ink-3">{m.error}</span>}</span> },
            { key: "open", label: "Email", render: (m) => <button type="button" className="text-brand-600 underline" onClick={(e) => { e.stopPropagation(); setOpenId(m.id); }}>Open</button> },
          ]}
          rowActions={(m) => [{ label: "Send again", onClick: () => retry.mutate(m.id), hidden: !["failed", "held"].includes(m.status) }]}
          initialSort={{ key: "createdAt", dir: "desc" }}
          search={(m) => `${m.to} ${m.subject} ${m.ref ?? ""}`}
          searchLabel="Search address, subject or order"
          filters={[
            { id: "kind", label: "Kind", options: Object.entries(KIND).map(([value, label]) => ({ value, label })), test: (m, v) => m.kind === v },
            { id: "status", label: "Status", options: Object.entries(STATUS).map(([value, label]) => ({ value, label })), test: (m, v) => m.status === v },
          ]}
          empty="No emails yet."
        />
      </Panel>
      <EmailDetails
        email={open}
        kindLabel={open && (KIND[open.kind] ?? open.kind)}
        statusLabel={open && (STATUS[open.status] ?? open.status)}
        onClose={() => setOpenId(null)}
        onRetry={(id) => retry.mutate(id)}
        retrying={retry.isPending}
      />
    </>
  );
}
