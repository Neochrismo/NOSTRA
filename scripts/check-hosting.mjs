import {loadEnv} from 'vite';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';

function httpsUrl(value,{origin=false}={}) {
 try{const url=new URL(value),host=url.hostname;return url.protocol==='https:'&&!url.username&&!url.password&&!url.hash&&!url.search&&(!origin||url.pathname==='/')&&!host.includes('*')&&host!=='localhost'&&!host.endsWith('.local')&&!host.endsWith('.localhost')&&!host.endsWith('.invalid')&&!host.startsWith('[')&&!/^\d+(?:\.\d+){3}$/.test(host);}catch{return false;}
}
export function checkHosting(env) {
 const errors=[];
 if(!httpsUrl(env.VITE_SITE_URL,{origin:true}))errors.push('Set VITE_SITE_URL to the exact public HTTPS website origin.');
 if(!httpsUrl(env.SEO_PUBLIC_API_URL)||!new URL(env.SEO_PUBLIC_API_URL).pathname.endsWith('/api'))errors.push('Set SEO_PUBLIC_API_URL to the public HTTPS API URL ending in /api.');
 if(env.SEO_API_URL!==env.SEO_PUBLIC_API_URL)errors.push('Use the same staging API for SEO_API_URL and SEO_PUBLIC_API_URL.');
 if((env.VITE_API_URL||'/api')!=='/api')errors.push('VITE_API_URL must be /api so website sessions and media use the same-origin proxy.');
 if(env.DEPLOYMENT_ENV==='staging'&&env.VITE_SEO_INDEXABLE!=='false')errors.push('Staging must set VITE_SEO_INDEXABLE=false for the build and Cloudflare runtime.');
 if(errors.length)throw Error('Hosting configuration is incomplete:\n'+errors.join('\n'));
 return true;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){checkHosting({...loadEnv('production',process.cwd(),''),...process.env});console.log('Public website/API configuration checks passed.');}
