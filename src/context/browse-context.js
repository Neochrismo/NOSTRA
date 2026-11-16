import {useSyncExternalStore} from 'react';
import {browseStore,shoppingHref} from '../lib/browse-state';
import {useCatalogue} from './catalogue-context';
export function useBrowseReturn(){const{categories,products}=useCatalogue(),last=useSyncExternalStore(browseStore.subscribe,browseStore.getLast,browseStore.getLast);const href=shoppingHref(last,categories)||'/';const slug=href.match(/^\/products?\/([^?#/]+)/)?.[1],product=products.find(p=>p.slug===slug);return {href,label:product?.name||'your products',collection:shoppingHref(browseStore.getCollection(),categories)||'/'};}
