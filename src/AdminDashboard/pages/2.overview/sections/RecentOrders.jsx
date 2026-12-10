/* Overview Recent Orders */
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";

import StatusChip from "@/components/ui/StatusChip";
import { formatDate } from "@/utils/format";
import Panel from "@/AdminDashboard/components/Panel";

/** The six newest orders in any state, as a compact table. */
export default function RecentOrders({ orders = [], loading, money, canOpen }) {
  {/* Latest Orders: the six newest, whatever their state; All orders opens the full list for anyone who may view orders */}
  return (
    <Panel
      flush
      title="Latest orders"
      action={canOpen && (
        <Link to="/admin/orders" className="group -my-2 inline-flex min-h-10 items-center gap-1 text-[.82rem] font-semibold text-brand-600 transition-colors duration-200 hover:text-brand-500">
          All orders <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 ease-q group-hover:translate-x-0.5" aria-hidden="true" />
        </Link>
      )}
    >
      {loading ? (
        <div className="grid gap-2 p-5">{[0, 1, 2].map((i) => <span key={i} className="skel block h-10 rounded-[14px]" aria-hidden="true" />)}</div>
      ) : orders.length === 0 ? (
        <p className="m-0 p-6 text-sm text-ink-3">No orders yet. Orders from the shop and WhatsApp land here.</p>
      ) : (
        <>
        {/* Phones: one stacked row per order, no sideways scrolling */}
        <ul className="m-0 list-none divide-y divide-line border-t border-line p-0 sm:hidden">
          {orders.map((o) => (
            <li key={o.id} className="grid gap-1.5 px-5 py-3 text-sm">
              <div className="flex items-baseline justify-between gap-3">
                <span className="font-semibold tabular-nums">{o.ref}</span>
                <span className="font-semibold tabular-nums">{money(o.total)}</span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
                <span className="min-w-0 text-ink-2 [overflow-wrap:anywhere]">
                  {o.name} <span className="whitespace-nowrap text-ink-4">· {formatDate(o.createdAt)}</span>
                </span>
                <StatusChip status={o.status} />
              </div>
            </li>
          ))}
        </ul>
        <div className="hidden overflow-x-auto sm:block">
          <table className="w-full min-w-[560px] border-collapse text-sm">
            <thead>
              <tr className="text-left text-[.7rem] uppercase tracking-[0.14em] text-ink-4">
                <th scope="col" className="px-5 py-3 font-semibold sm:px-6">Order</th>
                <th scope="col" className="px-3 py-3 font-semibold">Customer</th>
                <th scope="col" className="px-3 py-3 font-semibold">Placed</th>
                <th scope="col" className="px-3 py-3 font-semibold">Status</th>
                <th scope="col" className="px-5 py-3 text-right font-semibold sm:px-6">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line border-t border-line">
              {orders.map((o) => (
                <tr key={o.id} className="transition-colors duration-150 hover:bg-cream">
                  <td className="px-5 py-3 font-semibold tabular-nums sm:px-6">{o.ref}</td>
                  <td className="px-3 py-3 text-ink-2">{o.name}</td>
                  <td className="px-3 py-3 whitespace-nowrap text-ink-4">{formatDate(o.createdAt)}</td>
                  <td className="px-3 py-3"><StatusChip status={o.status} /></td>
                  <td className="px-5 py-3 text-right font-semibold tabular-nums sm:px-6">{money(o.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        </>
      )}
    </Panel>
  );
}
