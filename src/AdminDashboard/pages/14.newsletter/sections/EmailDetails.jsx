/* Email Details */
import { Link } from "react-router-dom";
import { ExternalLink } from "lucide-react";

import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import StatusChip from "@/components/ui/StatusChip";
import { useEmailPreview } from "@/store/tanstackStore/queries/admin";
import { formatDateTime } from "@/utils/format";

// Links in the email open in a new tab, never inside the preview.
const inNewTab = (html) => html.replace(/<head>/i, '<head><base target="_blank">');

/**
 * One email from the outbox: who it went to, what happened to it, and the
 * email itself, drawn by the API with the same layout it sends.
 */
export default function EmailDetails({ email, kindLabel, statusLabel, onClose, onRetry, retrying }) {
  const preview = useEmailPreview(email?.id ?? null);
  if (!email) return null;
  const stuck = ["failed", "held"].includes(email.status);

  const rows = [
    ["To", email.to],
    ["Kind", kindLabel],
    ["Written", formatDateTime(email.createdAt)],
    ["Sent", email.sentAt ? formatDateTime(email.sentAt) : null],
    ["Tries", email.attempts || null],
    ["Order", email.ref],
  ].filter(([, v]) => v);

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={email.subject}
      size="lg"
      footer={
        <div className="flex flex-wrap justify-end gap-3">
          {email.link && (
            <Link to={email.link} target="_blank" className="btn btn--ghost">
              <ExternalLink className="h-4 w-4" aria-hidden="true" /> Open the page it links to
            </Link>
          )}
          {stuck && onRetry && <Button variant="soft" loading={retrying} onClick={() => onRetry(email.id)}>Send again</Button>}
          <Button onClick={onClose}>Close</Button>
        </div>
      }
    >
      <div className="grid gap-5">
        {/* What happened to it */}
        <div className="flex flex-wrap items-center gap-3">
          <StatusChip status={email.status} label={statusLabel} />
          {email.status === "sent" && <span className="text-xs text-ink-3">The email service took it; that is not proof it reached the inbox.</span>}
        </div>
        {email.error && email.status !== "no_email" && <p role="alert" className="m-0 rounded-[14px] bg-warn/5 px-4 py-3 text-sm text-warn">{email.error}</p>}

        <dl className="m-0 grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-2 text-sm">
          {rows.map(([label, value]) => (
            <div key={label} className="contents">
              <dt className="text-ink-3">{label}</dt>
              <dd className="m-0 break-words">{value}</dd>
            </div>
          ))}
        </dl>

        {/* The email as the recipient sees it */}
        <div>
          <p className="m-0 mb-2 text-[.82rem] font-medium text-ink-3">The email</p>
          {preview.isLoading ? (
            <div className="h-[28rem] animate-pulse rounded-[14px] bg-line" aria-label="Loading the email" />
          ) : preview.data ? (
            <iframe
              title={`The email: ${email.subject}`}
              srcDoc={inNewTab(preview.data.html)}
              sandbox="allow-popups allow-popups-to-escape-sandbox"
              className="h-[28rem] w-full rounded-[14px] border border-line bg-white"
            />
          ) : (
            <p className="m-0 whitespace-pre-line rounded-[14px] border border-line bg-white px-4 py-3 text-sm text-ink-2">{email.body}</p>
          )}
        </div>
      </div>
    </Modal>
  );
}
