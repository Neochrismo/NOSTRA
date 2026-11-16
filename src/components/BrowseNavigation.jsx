import {useLayoutEffect,useRef} from 'react';import {Link,useLocation,useNavigationType} from 'react-router-dom';
import {useCatalogue} from '../context/catalogue-context';import {useBrowseReturn} from '../context/browse-context';import {browseStore,shoppingHref} from '../lib/browse-state';
function snapshot(){const rails={};document.querySelectorAll('[data-scroll-key]').forEach(el=>{rails[el.dataset.scrollKey]=el.scrollLeft;});const link=document.activeElement?.closest?.('a[href]');return {y:window.scrollY,rails,focus:link?.getAttribute('href')};}
export default function BrowseNavigation(){const location=useLocation(),action=useNavigationType(),{categories}=useCatalogue(),current=useRef(null),position=useRef(null),restoring=useRef(false);const href=location.pathname+location.search+location.hash;
 useLayoutEffect(()=>{const old=history.scrollRestoration;history.scrollRestoration='manual';return()=>{history.scrollRestoration=old;};},[]);
 useLayoutEffect(()=>{const route=shoppingHref(href,categories);if(route&&!/^\/products?\//.test(location.pathname))browseStore.setLast(route);},[href,categories,location.pathname]);
 useLayoutEffect(()=>{
  const save=()=>{if(current.current&&!restoring.current){position.current=snapshot();browseStore.save(current.current.key,current.current.href,position.current);}};
  let frame;const scroll=()=>{if(!restoring.current){cancelAnimationFrame(frame);frame=requestAnimationFrame(save);}};
  const click=event=>{if(event.target.closest?.('a[href]'))save();};
  window.addEventListener('scroll',scroll,{passive:true,capture:true});document.addEventListener('click',click,true);window.addEventListener('pagehide',save);
  return()=>{cancelAnimationFrame(frame);save();window.removeEventListener('scroll',scroll,true);document.removeEventListener('click',click,true);window.removeEventListener('pagehide',save);};
 },[]);
 useLayoutEffect(()=>{
  const previous=current.current;if(previous&&position.current)browseStore.save(previous.key,previous.href,position.current);
  current.current={key:location.key,href,pathname:location.pathname};
  const browse=shoppingHref(href,categories);if(browse&&!/^\/products?\//.test(location.pathname))browseStore.setLast(browse);
  const queryReplace=previous?.pathname===location.pathname&&action!=='POP'&&(action==='REPLACE'||['INPUT','SELECT','TEXTAREA'].includes(document.activeElement?.tagName));
  const target=location.state?.resetBrowse?null:browseStore.read(location.key,href,Boolean(location.state?.resumeBrowse));
  const restore=Boolean(target&&(action==='POP'||location.state?.resumeBrowse));
  if(queryReplace){position.current=snapshot();return;}
  position.current=target||{y:0,rails:{}};restoring.current=true;
  let frame,settled=false;
  const content=document.querySelector('[data-route-content]')||document.body;
  function stop(capture=true){if(settled)return;settled=true;restoring.current=false;observer.disconnect();resize.disconnect();clearTimeout(timeout);cancelAnimationFrame(frame);if(capture)position.current=snapshot();window.removeEventListener('wheel',cancel);window.removeEventListener('touchstart',cancel);window.removeEventListener('keydown',cancel);}
  function cancel(){stop();}
  function attempt(){if(settled)return;const ready=!browse||Boolean(content.querySelector('[data-browse-ready="true"]'));if(!ready)return;if(browse)browseStore.setLast(browse);
   let hash=null;try{hash=location.hash?document.getElementById(decodeURIComponent(location.hash.slice(1))):null;}catch{/* Invalid fragments behave like a normal page link. */}
   if(hash&&!restore){const header=document.querySelector('.nostra-header')?.getBoundingClientRect().height||0;window.scrollTo({top:hash.getBoundingClientRect().top+window.scrollY-header-16,behavior:'instant'});stop();return;}
   const y=restore?target.y:0;if(document.documentElement.scrollHeight-window.innerHeight+2<y)return;
   if(restore)content.querySelectorAll('[data-scroll-key]').forEach(el=>{const x=target.rails[el.dataset.scrollKey];if(x!==undefined)el.scrollTo({left:x,behavior:'instant'});});
   window.scrollTo({top:y,behavior:'instant'});
   const focus=restore&&target.focus?[...content.querySelectorAll('a[href]')].find(el=>el.getAttribute('href')===target.focus):content.querySelector('h1,main');
   if(focus){if(!focus.matches('a,button,input,select,textarea'))focus.setAttribute('tabindex','-1');focus.focus({preventScroll:true});}
   stop();
  }
  const schedule=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(attempt);};
  const observer=new MutationObserver(schedule),resize=new ResizeObserver(schedule);observer.observe(content,{childList:true,subtree:true});resize.observe(content);
  const timeout=setTimeout(()=>{if(!settled){window.scrollTo({top:restore?target.y:0,behavior:'instant'});stop();}},12000);
  window.addEventListener('wheel',cancel,{passive:true,once:true});window.addEventListener('touchstart',cancel,{passive:true,once:true});window.addEventListener('keydown',cancel,{once:true});schedule();
  return()=>{stop(false);};
 // Categories resolve aliases after loading, but must not restart a settled scroll.
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[location.key]);
 return null;
}
export function ContinueBrowsing(){const{href,label,collection}=useBrowseReturn(),{pathname}=useLocation();if(href==='/'||!/^\/(dashboard|profile|messages|notifications|cart|wishlist|orders|login|signup)(\/|$)/.test(pathname))return null;return <div className="max-w-7xl mx-auto px-4 sm:px-8 pt-4"><Link to={href} state={{resumeBrowse:true,fromBrowse:collection}} className="inline-flex max-w-full items-center gap-2 rounded-full border border-green-200 bg-green-50 px-4 py-2 text-sm font-semibold text-green-900"><span aria-hidden="true">←</span><span className="truncate">Continue browsing {label}</span></Link></div>;}
export function BackToBrowsing({fallback='/'}){const location=useLocation(),{categories}=useCatalogue(),{collection}=useBrowseReturn();const target=shoppingHref(location.state?.fromBrowse,categories)||collection||fallback;return <Link className="inline-block text-sm font-semibold text-green-800 mb-4" to={target} state={{resumeBrowse:true}}>← Back to browsing</Link>;}
