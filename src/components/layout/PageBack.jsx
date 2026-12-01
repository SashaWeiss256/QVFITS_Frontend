/* Page Back */
import { useLocation } from "react-router-dom";

import BackLink from "@/components/ui/BackLink";

// Pages that carry their own Back in their breadcrumb line (or need none: the home page).
const OWN = [/^\/$/, /^\/shop(\/|$)/, /^\/product\//, /^\/size-guide/, /^\/cart/, /^\/checkout/];

// Where Back goes when the page was opened fresh and there is nothing behind it.
const fallbackFor = (path) => (path.startsWith("/account/") ? "/account" : path.startsWith("/order/") ? "/track-order" : "/");

/**
 * A quiet Back on every storefront page that has no breadcrumb line of its
 * own (About, Contact, Track an order, the policies, the account, 404…), so
 * a shopper can always step back without the browser's button.
 */
export default function PageBack() {
  const { pathname } = useLocation();
  if (OWN.some((re) => re.test(pathname))) return null;
  return (
    <div className="wrap flex pt-4 text-[0.86rem] sm:pt-5">
      <BackLink fallback={fallbackFor(pathname)} className="ml-0 my-0" />
    </div>
  );
}
