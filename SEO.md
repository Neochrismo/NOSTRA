# ABARO search and social sharing

The public name is ABARO. The existing `https://nostraneo.netlify.app` remains the configurable canonical address until the owner chooses a new domain. Application folders, database names, session cookies and storage keys retain their existing names so the rename does not lose login sessions or saved captures.

## Build and deployment

`npm run build` builds the React app, then generates public HTML from the public catalogue API. Set `SEO_API_URL` to the catalogue API base (including `/api`), `VITE_SITE_URL` to the actual public website origin, and optionally `SEO_PUBLIC_API_URL` to an HTTPS API base for Netlify's `/api/*` proxy. See `.env.example`. Development builds can read `http://localhost:4000/api` while the backend is running. A failed catalogue fetch fails the SEO build instead of silently publishing missing metadata.

The generated `dist` includes homepage, category, subcategory and catalogue-product HTML, a sitemap containing only public canonical routes, robots rules, alias redirects, private route fallbacks, real 404 responses through Netlify and indexing headers. Non-JavaScript clients receive product names, descriptions, category links and the available seller offers in the build snapshot. React continues to fetch current data in the browser.

Publish the generated `dist` directory. Other hosts must implement equivalent redirects and `X-Robots-Tag` headers; `_redirects` and `_headers` are Netlify-specific. No hosting deployment, DNS update or Search Console submission is performed by these changes. Public product images served through `/api/media` need the API proxy or an equivalent same-origin route. The localhost API address must not be used as a production API destination.

Netlify product routes now use `netlify/functions/product-page.mjs` to return current product HTML and social tags, including for products added after a build. Deploy the repository with its `netlify/functions` directory as well as the generated `dist`. Set `SEO_PUBLIC_API_URL` (or `SEO_API_URL`) to the public HTTPS API base, including `/api`, in Netlify environment settings with **Functions** scope. Set `VITE_SITE_URL` to the same public website origin for both builds and Functions. Build-only environment files do not configure the deployed function. Set `VITE_SEO_INDEXABLE=false` in both scopes for staging. Product HTML is cached at the CDN for 60 seconds; unavailable API responses return a temporary error rather than a fabricated product preview. Netlify custom function routes run before static files and redirects; see [function configuration](https://docs.netlify.com/build/functions/configuration/) and [request routing](https://docs.netlify.com/resources/troubleshooting/request-chain/).

Homepage, category, subcategory and sitemap content remain build snapshots. Rebuild when those collections change. Other hosts need equivalent live rendering for product routes. Never publish test listings as genuine stock.

## Metadata

Titles, descriptions, canonicals, Open Graph and Twitter card tags use the same public origin. Tracking query strings and fragments are excluded from canonical URLs. `/product`, `/category`, `/subcategory` and legacy forest-product aliases resolve to canonical catalogue routes. The default 1200×630 PNG and leaf favicon contain ABARO branding; real product images replace the default sharing image when available.

Product pages provide Share product and Copy link actions. Shared links use the public canonical product URL, without tracking or pagination. A single seller offer includes its price and seller in the brief preview; multiple offers use a catalogue description without implying that one seller's price applies to all offers. Social apps choose their final card layout and may cache older previews. Private LAN URLs cannot provide public social previews. Recently viewed and related product sections appear only on product detail pages.

The obsolete placeholder domain, missing default image, developer social handles and keyword-stuffed meta tag have been removed. The existing Google verification token is retained; verify ownership of the final domain in Search Console and replace it if appropriate. Organization/WebSite, breadcrumbs and actual available product offers have JSON-LD. No invented stock, prices, ratings or fake review counts are published in structured data. Review stars are displayed from eligible purchase data; no rich-result eligibility is promised.

Private account, checkout, order, payment, message, notification, seller, logistics and admin routes are noindex. Publicly reachable staging builds should set `VITE_SEO_INDEXABLE=false`; the browser also excludes localhost and private LAN addresses. Authentication protects private API data; robots directives are not access controls.

After deploying: check a product URL's original HTML for its unique title/canonical/social image; verify image URLs are publicly reachable; inspect `/robots.txt`, `/sitemap.xml`, an unknown URL (404), and a private URL (noindex). Use Google's URL Inspection/Rich Results tools and a social preview debugger against the deployed site. Search engines choose their own indexing and snippets.

Run `npm run test:seo` for generated HTML, canonical safety, script escaping, social metadata, sitemap and private-indexing checks.
