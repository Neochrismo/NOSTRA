import { Helmet } from "react-helmet-async";
import { pageMetadata, DEFAULT_SITE_URL, safeJson } from "../lib/seo.js";
export default function SEO({ structuredData, ...props }) {
  const local =
    typeof window !== "undefined" &&
    (["localhost", "127.0.0.1", "[::1]"].includes(window.location.hostname) ||
      /^192\.168\.|^10\.|^172\.(1[6-9]|2\d|3[01])\./.test(
        window.location.hostname,
      ));
  const meta = pageMetadata(
    {
      ...props,
      noindex:
        props.noindex ||
        local ||
        import.meta.env.VITE_SEO_INDEXABLE === "false",
    },
    import.meta.env.VITE_SITE_URL || DEFAULT_SITE_URL,
  );
  return (
    <Helmet>
      <html lang="en" prefix="og: https://ogp.me/ns#" />
      <title>{meta.title}</title>
      <meta name="description" content={meta.description} />
      <meta name="robots" content={meta.robots} />
      <link rel="canonical" href={meta.url} />
      <meta property="og:site_name" content="ABAROVIA" />
      <meta property="og:type" content={meta.type} />
      <meta property="og:title" content={meta.title} />
      <meta property="og:description" content={meta.description} />
      <meta property="og:url" content={meta.url} />
      <meta property="og:image" content={meta.image} />
      {meta.image.startsWith("https:") && (
        <meta property="og:image:secure_url" content={meta.image} />
      )}{" "}
      {meta.imageType && (
        <meta property="og:image:type" content={meta.imageType} />
      )}{" "}
      {meta.imageWidth && (
        <meta property="og:image:width" content={String(meta.imageWidth)} />
      )}{" "}
      {meta.imageHeight && (
        <meta property="og:image:height" content={String(meta.imageHeight)} />
      )}
      <meta property="og:image:alt" content={meta.imageAlt} />
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={meta.title} />
      <meta name="twitter:description" content={meta.description} />
      <meta name="twitter:image" content={meta.image} />
      <meta name="twitter:image:alt" content={meta.imageAlt} />
      {structuredData && (
        <script type="application/ld+json">{safeJson(structuredData)}</script>
      )}
    </Helmet>
  );
}
