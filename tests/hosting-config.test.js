import test from 'node:test';import assert from 'node:assert/strict';import {checkHosting} from '../scripts/check-hosting.mjs';
const valid={DEPLOYMENT_ENV:'staging',VITE_SITE_URL:'https://abarovia-preview.pages.dev',VITE_API_URL:'/api',SEO_API_URL:'https://abaro-staging-api.onrender.com/api',SEO_PUBLIC_API_URL:'https://abaro-staging-api.onrender.com/api',VITE_SEO_INDEXABLE:'false'};
test('hosted website requires HTTPS, one API destination, same-origin sessions and staging noindex',()=>{
 assert.equal(checkHosting(valid),true);
 for(const change of [{VITE_SITE_URL:'http://localhost:5173'},{SEO_PUBLIC_API_URL:'http://localhost:4000/api'},{SEO_PUBLIC_API_URL:'https://api.example.com'},{SEO_API_URL:'https://another-api.example.com/api'},{VITE_API_URL:'https://api.example.com/api'},{VITE_SEO_INDEXABLE:'true'}])assert.throws(()=>checkHosting({...valid,...change}),/Hosting configuration/);
 assert.doesNotThrow(()=>checkHosting({...valid,DEPLOYMENT_ENV:'production',VITE_SEO_INDEXABLE:'true'}));
});
