# API-backed catalogue

Run npm start in NOSTRA-SERVER and npm run dev in NOSTRA (separate terminals).
The frontend defaults to http://localhost:4000/api. Override VITE_API_URL in .env.local
if needed, then restart Vite. The backend FRONTEND_ORIGINS must include the frontend origin.

Home, category/subcategory pages, navigation categories, navbar search, filter search,
and catalogue details now use backend records. Product URLs use catalogue slugs.
Catalogue cards have no mock price or Add to Cart action. Detail pages request current
seller listings and show an empty state until offers exist. Ordering is not implemented.
Missing images use a local SVG placeholder. Existing frontend public image paths still work.

The shared provider follows every API page (100 at a time), so the last 12 seeded products
are not lost. For this initial 112-item catalogue, local search/filtering uses that shared
snapshot. If the catalogue becomes large, move browsing/search to query-specific requests.
Detail seller offers are paginated from the API, not loaded into the shared snapshot.

Old mock data files and the edited original CategoryPage/ProductDetails are retained,
but those pages are no longer routed. The new pages are ApiCataloguePage and CatalogueDetails.
Other areas, including authentication, wishlist and cart, retain their existing behavior.
The catalogue integration does not implement those backend features.
