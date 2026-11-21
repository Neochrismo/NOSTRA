import { Link } from "react-router-dom";
import { useCatalogue } from "../context/catalogue-context";
export default function Footer() {
  const { categories } = useCatalogue();
  return (
    <footer className="bg-gray-950 text-gray-300 mt-12">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 py-10">
        <div className="grid gap-8 sm:grid-cols-3">
          <div>
            <Link
              to="/"
              state={{ resetBrowse: true }}
              className="text-xl font-bold text-white"
            >
              ABAROVIA
            </Link>
            <p className="text-sm text-gray-400 mt-3 leading-relaxed">
              Connecting agricultural producers with consumers.
            </p>
            <a
              href="mailto:customersupport@abarovia.com"
              className="mt-4 inline-block break-all text-sm text-gray-300 hover:text-green-300"
            >
              customersupport@abarovia.com
            </a>
          </div>
          <nav aria-label="Footer marketplace">
            <h2 className="text-sm font-bold text-gray-200 uppercase tracking-wider">
              Marketplace
            </h2>
            <ul className="mt-3 space-y-2 text-sm text-gray-400">
              {categories.map((category) => (
                <li key={category.slug}>
                  <Link
                    className="hover:text-green-300"
                    to={"/" + category.slug}
                  >
                    {category.name}
                  </Link>
                </li>
              ))}
              <li>
                <Link className="hover:text-green-300" to="/search">
                  Search all products
                </Link>
              </li>
            </ul>
          </nav>
          <nav aria-label="Footer account">
            <h2 className="text-sm font-bold text-gray-200 uppercase tracking-wider">
              Your ABAROVIA
            </h2>
            <ul className="mt-3 space-y-2 text-sm text-gray-400">
              {[
                ["/terms", "Terms and Conditions"],
                ["/privacy", "Privacy Policy"],
                ["/dashboard", "Your account"],
                ["/orders", "Your orders"],
                ["/messages", "Messages"],
                ["/order-problems", "Order help"],
                ["/sell", "Sell products"],
                ["/logistics/register", "Provide delivery"],
              ].map(([href, label]) => (
                <li key={href}>
                  <Link className="hover:text-green-300" to={href}>
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
        <p className="border-t border-gray-800 mt-8 pt-5 text-xs text-gray-500">
          © {new Date().getFullYear()} ABAROVIA. All rights reserved.
        </p>
      </div>
    </footer>
  );
}
