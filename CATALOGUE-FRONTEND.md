# API-backed catalogue

Run npm start in NOSTRA-SERVER and npm run dev in NOSTRA (separate terminals).
The frontend uses the relative `/api` address. Vite proxies it to the local backend;
the Netlify staging build generates an HTTPS proxy to Render. The backend
FRONTEND_ORIGINS must include the frontend origin.

Home, category/subcategory pages, navigation categories, navbar search, filter search,
and catalogue details now use backend records. Product URLs use catalogue slugs.
Catalogue cards have no mock price or Add to Cart action. Detail pages request current
seller listings and show an empty state until approved offers exist. Cart, checkout,
delivery arrangements, test payments and order workflows use the backend.
Missing images use a local SVG placeholder. Existing frontend public image paths still work.

The shared provider follows every API page (100 at a time), so the last 12 seeded products
are not lost. For this initial 112-item catalogue, local search/filtering uses that shared
snapshot. If the catalogue becomes large, move browsing/search to query-specific requests.
Detail seller offers are paginated from the API, not loaded into the shared snapshot.

The active browsing pages are ApiCataloguePage and CatalogueDetails. On 17 November
2026, the unreachable mock pages, their supporting mock data/components, an unused
filter modal and the superseded shop-request review page were removed after checking
imports and routes. The current admin shop-request workflow remains in place.
Public catalogue image assets are retained because database records can reference
them even when no JavaScript module directly imports them. Migrations, tests, deployment
files, uploads and verification evidence are not cleanup targets.
