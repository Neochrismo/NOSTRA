import { useCatalogue } from "../context/catalogue-context";
import CatalogueStatus from "../components/CatalogueStatus";
import ProductSection from "../components/ProductSection";
import Footer from "../components/Footer";
import HeroSection from "../components/HeroSection";
import SEO from "../components/SEO";
export default function Home() {
  const { categories, products, loading, error } = useCatalogue();
  return (
    <>
      <SEO
        title="Agricultural Marketplace"
        description="Explore agricultural products, compare seller offers and connect with producers on ABAROVIA."
        url="/"
        structuredData={{
          "@context": "https://schema.org",
          "@type": "WebSite",
          name: "ABAROVIA",
          url: import.meta.env.VITE_SITE_URL || "https://abarovia.com",
        }}
      />
      <main
        data-browse-ready={!loading && !error ? "true" : "false"}
        style={{ paddingInline: 0 }}
      >
        <HeroSection />
        <CatalogueStatus />
        <div className="max-w-7xl mx-auto px-3 sm:px-6">
          {!loading &&
            !error &&
            categories.map((category) => (
              <ProductSection
                key={category.slug}
                title={category.name}
                subtitle="Explore the catalogue"
                products={products
                  .filter((p) => p.categorySlug === category.slug)
                  .slice(0, 8)}
                viewAllLink={`/${category.slug}`}
              />
            ))}
          {!loading && !error && !products.length && (
            <p className="py-8">The catalogue is empty.</p>
          )}
        </div>
      </main>
      <Footer />
    </>
  );
}
