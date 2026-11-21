# ABAROVIA frontend catalogue

The frontend reads real categories, subcategories, catalogue products and approved seller listings from /api. In production, the Cloudflare Worker proxies that route to the Render API. Browser sessions and private files therefore remain on the website origin.

Run npm run dev for local development, npm run lint for checks, and npm run build:hosting for the production build. Set the public settings from .env.example in Cloudflare Pages. Run npm run test:hosting to check proxying, product sharing and generated SEO routes.

Supabase stores photos and encrypted private evidence; R2 stores videos. The frontend and Cloudflare hosting configuration must never contain storage, database, email, encryption or Turnstile secret keys.
