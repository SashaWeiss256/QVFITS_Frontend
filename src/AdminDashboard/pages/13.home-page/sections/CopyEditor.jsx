/* Copy Editor */
import { RotateCcw } from "lucide-react";

import Field from "@/components/ui/Field";
import ListEditor from "@/AdminDashboard/components/ListEditor";
import { human } from "./copyLabels";

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** Puts one field or list back to the site's original words. */
function Restore({ show, onClick }) {
  if (!show) return null;
  return (
    <button type="button" onClick={onClick} className="inline-flex min-h-9 items-center gap-1 self-start text-xs font-semibold text-brand-600 hover:underline">
      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /> Restore original
    </button>
  );
}

/**
 * Fields for any piece of page copy, whatever its shape (restored from the
 * earlier Pages module): text becomes an input (a textarea when long), a
 * list becomes an ordered list editor, and a group becomes a box of its own
 * fields. So a new line of copy added to pages.json is editable here with no
 * new screen. `original` is the site's own words for this piece, so anything
 * changed can be put back.
 */
export default function CopyEditor({ value, original, onChange, label }) {
  if (typeof value === "string") {
    const long = value.length > 70 || (original ?? "").length > 70;
    return (
      <div className="grid gap-1">
        <Field
          label={label}
          as={long ? "textarea" : undefined}
          rows={long ? 3 : undefined}
          value={value}
          placeholder={original}
          onChange={(e) => onChange(e.target.value)}
          hint={/\{\w+\}/.test(original ?? value) ? "Words in {braces} fill in from Settings; keep them as they are." : undefined}
        />
        <Restore show={original !== undefined && value !== original} onClick={() => onChange(original)} />
      </div>
    );
  }

  if (typeof value === "number") {
    return <Field label={label} inputMode="numeric" value={value} onChange={(e) => onChange(Number(e.target.value) || 0)} />;
  }

  if (Array.isArray(value)) {
    const strings = value.every((v) => typeof v === "string") && (original ?? []).every((v) => typeof v === "string");
    const sample = (original ?? value)[0] ?? {};
    const blank = strings ? "" : Object.fromEntries(Object.keys(sample).filter((k) => k !== "id").map((k) => [k, ""]));
    const items = strings ? value.map((text, i) => ({ id: i, text })) : value.map((v, i) => ({ ...v, id: v.id ?? i }));
    return (
      <div className="grid gap-2">
        {label && <p className="m-0 text-sm font-semibold text-ink-2">{label}</p>}
        <ListEditor
          items={items}
          onChange={(next) => onChange(strings ? next.map((x) => x.text) : next.map(({ id, ...rest }) => (value.some((v) => v.id === id) ? { id, ...rest } : rest)))}
          newItem={() => (strings ? { id: Date.now(), text: "" } : { ...blank, id: Date.now() })}
          addLabel="Add"
          itemLabel={(it, i) => (strings ? `${i + 1}` : it.title ?? it.name ?? `${i + 1}`)}
          render={(it, update) =>
            strings ? (
              <CopyEditor value={it.text} onChange={(text) => update({ text })} label="Text" />
            ) : (
              <div className="grid gap-3">
                {Object.entries(it).filter(([k]) => k !== "id").map(([k, v]) => (
                  <CopyEditor key={k} label={human(k)} value={v} onChange={(nv) => update({ [k]: nv })} />
                ))}
              </div>
            )
          }
        />
        <Restore show={original !== undefined && !same(value, original)} onClick={() => onChange(original)} />
      </div>
    );
  }

  if (value && typeof value === "object") {
    return (
      <fieldset className="m-0 grid gap-3 rounded-[14px] border border-line bg-cream p-4">
        {label && <legend className="px-1 text-sm font-semibold text-ink-2">{label}</legend>}
        {Object.entries(value).map(([k, v]) => (
          <CopyEditor key={k} label={human(k)} value={v} original={original?.[k]} onChange={(nv) => onChange({ ...value, [k]: nv })} />
        ))}
      </fieldset>
    );
  }

  return null;
}
