import {requestSignal} from './request-signal.js';
import { mediaUrl } from './camera-api';
import { API_BASE } from './api-base.js';
const base = API_BASE;
export async function apiGet(path, signal) {
  const response = await fetch(`${base}${path}`, { signal:requestSignal(signal,20000) });
  const body = await response.json();
  if (!response.ok) {const error=new Error(body.error?.message || 'Unable to load catalogue.');error.status=response.status;throw error;}
  return body;
}
export function catalogueCard(product) {
  return { ...product, databaseId: product.id, id: product.slug, isCatalogue: true,
    image: product.listingImage ? mediaUrl(product.listingImage) : product.representativeImage || '/catalogue-placeholder.svg',
    category: product.subcategory.category.name, categorySlug: product.subcategory.category.slug,
    subCategory: product.subcategory.name, subcategorySlug: product.subcategory.slug };
}
export async function loadCatalogue(signal) {
  const [categoryResponse, first] = await Promise.all([apiGet('/categories', signal), apiGet('/catalogue-products?limit=100&page=1', signal)]);
  const products = first.data.map(catalogueCard);
  let page = 2;
  let next = first.pagination.hasNextPage;
  while (next) {
    const response = await apiGet(`/catalogue-products?limit=100&page=${page}`, signal);
    products.push(...response.data.map(catalogueCard));
    next = response.pagination.hasNextPage;
    page++;
  }
  return { categories: categoryResponse.data.map((c) => ({ ...c, subCategory: c.subcategories })), products };
}
