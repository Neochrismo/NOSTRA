import { useLocation } from "react-router-dom";
import SEO from "./SEO";
const privatePages = [
  [/^\/admin(?:\/|$)/, "Admin dashboard"],
  [/^\/(orders|order-problems)(?:\/|$)/, "Your orders"],
  [/^\/messages(?:\/|$)/, "Messages"],
  [/^\/notifications(?:\/|$)/, "Notifications"],
  [/^\/(dashboard|seller|sell|logistics|profile)(?:\/|$)/, "Your account"],
  [/^\/(cart|checkout|wishlist)(?:\/|$)/, "Your shopping"],
  [/^\/(login|signup)(?:\/|$)/, "Your account"],
];
export default function RouteSEO() {
  const { pathname } = useLocation();
  const match = privatePages.find(([pattern]) => pattern.test(pathname));
  return match ? (
    <SEO
      title={match[1]}
      url={pathname}
      noindex
      description="Sign in to manage your ABAROVIA account, orders and activity."
    />
  ) : null;
}
