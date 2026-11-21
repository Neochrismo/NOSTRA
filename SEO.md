# ABAROVIA search and product sharing

The canonical website is https://abarovia.com. Existing database identifiers, session cookies and browser capture-storage keys remain unchanged.

The build generates crawlable catalogue HTML, category and subcategory pages, legal pages, sitemap.xml, robots.txt, private entry points and a real 404.html. Set SEO_API_URL to the public catalogue API including /api. A failed catalogue fetch fails the build. Staging sets VITE_SEO_INDEXABLE=false.

Cloudflare Pages serves the generated dist directory. scripts/build-cloudflare.mjs bundles cloudflare/worker.js as dist/_worker.js and generates _routes.json. API routes, live product previews and nested account routes invoke the Worker; static assets bypass it.

The API handler streams requests and responses to the configured HTTPS SEO_PUBLIC_API_URL, preserves same-origin cookies and video Range responses, and disables API caching. It does not follow upstream redirects.

Product URLs use src/lib/product-page-handler.js to generate current HTML and Open Graph tags from the public catalogue API. The Worker reads the app template through the ASSETS binding without forwarding visitor cookies. New products therefore have share previews without waiting for another build.

Cloudflare _redirects contains legacy URL redirects. The Worker serves nested account shells from their private entry pages and prevents caching or indexing. External API proxying is implemented in the Worker. Cloudflare automatically uses the generated 404.html for missing static pages.

Set VITE_SITE_URL, SEO_API_URL, SEO_PUBLIC_API_URL and VITE_SEO_INDEXABLE consistently for builds and the Worker runtime. Runtime settings are declared in wrangler.jsonc. No server secrets belong in the frontend project.
