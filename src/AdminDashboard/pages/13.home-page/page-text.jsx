/* Admin Page Text */
import { Info, RotateCcw } from "lucide-react";

import Button from "@/components/ui/Button";
import PageLoader from "@/components/ui/PageLoader";
import { useAdminAuth } from "@/store/context/AdminAuthContext";
import { originalPages, pagesResource, useDocument } from "@/store/tanstackStore/queries/admin";
import PageHeader from "@/AdminDashboard/components/PageHeader";
import Panel from "@/AdminDashboard/components/Panel";
import SaveBar from "@/AdminDashboard/components/SaveBar";
import Tabs from "@/AdminDashboard/components/Tabs";
import { useDraft } from "@/AdminDashboard/lib/useDraft";
import { useTab } from "@/AdminDashboard/lib/useTab";
import CopyEditor from "./sections/CopyEditor";
import { human } from "./sections/copyLabels";

// One tab per page, in the order shoppers meet them. The home page and the About page have their own screens.
const PAGES = [
  ["shop", "Shop"],
  ["product", "Product page"],
  ["sizeGuide", "Size guide"],
  ["contact", "Contact"],
  ["checkout", "Checkout"],
  ["trackOrder", "Track an order"],
  ["notFound", "Page not found"],
  ["footer", "Footer"],
];
const TABS = PAGES.map(([id, label]) => ({ id, label }));

/**
 * Headings, text under them and buttons on every page (restored from the
 * earlier Pages module). Each field shows the site's original words as its
 * placeholder and can be put back with Restore original. Storefront
 * content, so it shares the Offers permission.
 */
export default function AdminPageText() {
  const doc = useDocument(pagesResource);
  const [tab, setTab] = useTab(TABS);
  if (!doc.data) return <PageLoader variant="form" />;
  return (
    <>
      <PageHeader lede="The headings, the text under them and the buttons on every page. Change the words, then save; Restore original puts the site's own words back." />
      {!doc.data.onServer && (
        <p className="m-0 mb-6 flex items-start gap-3 rounded-[14px] border border-line bg-sand-50 px-4 py-3 text-sm leading-relaxed text-ink-2">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-brand-500" aria-hidden="true" />
          <span>This is the text the shop shows today. Saving switches on once the server keeps the page text, so changes made now can be looked at but not saved yet.</span>
        </p>
      )}
      <p className="m-0 mb-6 text-sm text-ink-3">Edited text shows in English in every language until it is translated.</p>
      <Tabs tabs={TABS} value={tab} onChange={setTab} />
      {/* Keyed by page so switching tabs starts a fresh draft */}
      <PageCopy key={tab} doc={doc} page={tab} />
    </>
  );
}

function PageCopy({ doc, page }) {
  const { can } = useAdminAuth();
  const canEdit = can("offers", "edit");
  const original = originalPages()[page];
  const { draft, set, dirty, reset, commit } = useDraft(doc.data[page]);
  const changed = JSON.stringify(draft) !== JSON.stringify(original);

  return (
    <>
      <Panel>
        <fieldset disabled={!canEdit} className="m-0 grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4 border-0 p-0">
          {Object.entries(draft).map(([k, v]) => (
            <CopyEditor key={k} label={human(k)} value={v} original={original?.[k]} onChange={(nv) => set(k, nv)} />
          ))}
        </fieldset>
        {canEdit && changed && (
          <div className="mt-5 border-t border-line pt-4">
            <Button variant="ghost" onClick={() => set(original)}>
              <RotateCcw className="h-4 w-4" aria-hidden="true" /> Restore this whole page
            </Button>
          </div>
        )}
      </Panel>
      {canEdit && (
        <SaveBar dirty={dirty} saving={doc.isSaving} disabled={!doc.data.onServer} onReset={reset} onSave={async () => commit((await doc.save({ [page]: draft }))[page])} />
      )}
    </>
  );
}
