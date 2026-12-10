/* Permission Matrix */
import { cn } from "@/utils/cn";

// Refund and Record payment only show on Orders, the one module that moves money.
const ACTIONS = [["view", "See"], ["edit", "Change"], ["delete", "Delete"], ["refund", "Refund"], ["payment", "Record payment"]];

/**
 * One row per admin module, a tick per action. Changing or deleting needs
 * seeing, so ticking either ticks See, and unticking See clears the row.
 * `base` marks what the role gives, for a person's overrides.
 */
export default function PermissionMatrix({ modules, value, onChange, base, disabled = false }) {
  // Changing, deleting, refunding or recording a payment all need to see the page, so ticking any of them ticks See; unticking See clears the row.
  const toggle = (mod, action) => {
    const had = value[mod] ?? [];
    let next = had.includes(action) ? had.filter((a) => a !== action) : [...had, action];
    if (action !== "view" && next.includes(action) && !next.includes("view")) next = ["view", ...next];
    if (action === "view" && !next.includes("view")) next = [];
    onChange({ ...value, [mod]: next });
  };

  return (
    <div className="min-w-0 max-w-full overflow-x-auto rounded-[14px] border border-line bg-white">
      <table className="w-full border-collapse text-sm">
        {/* Column Headings */}
        <thead>
          <tr className="border-b border-line">
            <th scope="col" className="eyebrow px-3 py-2 text-left">Module</th>
            {ACTIONS.map(([, l]) => <th key={l} scope="col" className="eyebrow px-3 py-2 text-center">{l}</th>)}
          </tr>
        </thead>
        {/* One row per module */}
        <tbody>
          {modules.map((m) => {
            // A row that differs from the role is highlighted, so a person's own access stands out.
            const changed = base && JSON.stringify([...(value[m.id] ?? [])].sort()) !== JSON.stringify([...(base[m.id] ?? [])].sort());
            return (
              <tr key={m.id} className={cn("border-b border-line last:border-0", changed && "bg-brand-50")}>
                <th scope="row" className="px-3 py-2 text-left font-normal">{m.label}{changed && <span className="ml-2 text-xs text-brand-600">changed for this person</span>}</th>
                {ACTIONS.map(([a, l]) => (
                  <td key={a} className="px-3 py-2 text-center">
                    {m.actions.includes(a) && (
                      <input type="checkbox" disabled={disabled} aria-label={`${l} ${m.label}`} checked={(value[m.id] ?? []).includes(a)} onChange={() => toggle(m.id, a)} />
                    )}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
