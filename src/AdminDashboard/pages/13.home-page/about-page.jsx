/* Admin About Page */
import { Info } from "lucide-react";

import PageLoader from "@/components/ui/PageLoader";
import { useAdminAuth } from "@/store/context/AdminAuthContext";
import { aboutOriginal, homeResource, useDocument } from "@/store/tanstackStore/queries/admin";
import PageHeader from "@/AdminDashboard/components/PageHeader";
import Panel from "@/AdminDashboard/components/Panel";
import SaveBar from "@/AdminDashboard/components/SaveBar";
import Tabs from "@/AdminDashboard/components/Tabs";
import { useDraft } from "@/AdminDashboard/lib/useDraft";
import { useTab } from "@/AdminDashboard/lib/useTab";
import AboutPictures from "./sections/AboutPictures";
import AboutStory from "./sections/AboutStory";
import CopyEditor from "./sections/CopyEditor";

const TABS = [
  { id: "opening", label: "Opening and closing" },
  { id: "story", label: "Story" },
  { id: "vision", label: "Vision and name" },
  { id: "pictures", label: "Pictures" },
];

/**
 * The whole About page: every word, the story's tiles and layout, and the
 * opening and showroom pictures. Kept in the same content document as the
 * home page, so it shares its save, its permission (Offers) and its "not on
 * the server yet" state. Each field can go back to the original words.
 */
export default function AdminAboutPage() {
  const doc = useDocument(homeResource);
  if (!doc.data) return <PageLoader variant="form" />;
  return <Editor doc={doc} />;
}

function Editor({ doc }) {
  const { can } = useAdminAuth();
  const canEdit = can("offers", "edit");
  const { draft, set, dirty, reset, commit } = useDraft(doc.data);
  const ready = doc.data.onServer;
  const [tab, setTab] = useTab(TABS);
  const text = draft.aboutText;
  const setText = (patch) => set("aboutText", { ...text, ...patch });

  return (
    <>
      <PageHeader lede="Everything on the About page: the words, the story's layout and tiles, and the pictures. Change what you need, then save." />
      {!ready && (
        <p className="m-0 mb-6 flex items-start gap-3 rounded-[14px] border border-line bg-sand-50 px-4 py-3 text-sm leading-relaxed text-ink-2">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-brand-500" aria-hidden="true" />
          <span>This is what the About page shows today. Saving switches on once the server keeps the page content, so changes made now can be looked at but not saved yet.</span>
        </p>
      )}
      <Tabs tabs={TABS} value={tab} onChange={setTab} />
      <fieldset disabled={!canEdit} className="m-0 grid min-w-0 gap-6 border-0 p-0">
        {tab === "opening" && (
          <>
            <Panel title="Opening" hint="The headline over the opening picture, the line under it and its button.">
              <CopyEditor value={text.hero} original={aboutOriginal.hero} onChange={(hero) => setText({ hero })} />
            </Panel>
            <Panel title="Closing" hint="The last line of the page and its two buttons.">
              <CopyEditor value={text.closing} original={aboutOriginal.closing} onChange={(closing) => setText({ closing })} />
            </Panel>
          </>
        )}
        {tab === "story" && <AboutStory text={text} onChange={(next) => set("aboutText", next)} uploaded={draft.about} original={aboutOriginal} />}
        {tab === "vision" && (
          <>
            <Panel title="Our vision">
              <CopyEditor value={text.vision} original={aboutOriginal.vision} onChange={(vision) => setText({ vision })} />
            </Panel>
            <Panel title="The meaning behind the name" hint="The two halves of the name, the line under them and the paragraphs that follow.">
              <CopyEditor value={text.name} original={aboutOriginal.name} onChange={(name) => setText({ name })} />
            </Panel>
          </>
        )}
        {tab === "pictures" && <AboutPictures about={draft.about} onChange={(v) => set("about", v)} />}
      </fieldset>
      {canEdit && (
        <SaveBar dirty={dirty} saving={doc.isSaving} disabled={!ready} onReset={reset} onSave={async () => commit(await doc.save({ about: draft.about, aboutText: draft.aboutText }))} />
      )}
    </>
  );
}
