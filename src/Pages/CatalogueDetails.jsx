import ProductOffer from '../components/ProductOffer';
import ProductCaptureGallery from '../components/ProductCaptureGallery';
import ShareProduct from '../components/ShareProduct';
import {productShareDetails} from '../lib/product-sharing';
import ProductDiscovery from '../components/ProductDiscovery';
import {BackToBrowsing} from '../components/BrowseNavigation';
import {pageNumber} from '../lib/browse-state';
import {peekProductPage,loadProductPage} from '../lib/product-page-cache';
import {catalogueStructuredData,DEFAULT_SITE_URL} from '../lib/seo.js';
import {useAuth} from '../context/AuthContext';
import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import Footer from '../components/Footer';
import SEO from '../components/SEO';
export default function CatalogueDetails() {
  const {user}=useAuth();
  const { productId } = useParams();
  const [params,setParams]=useSearchParams();
  const page=pageNumber(params.get('page'));
  const setPage=update=>{const value=update(page),next=new URLSearchParams(params);value>1?next.set('page',String(value)):next.delete('page');setParams(next);};
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState(null);
  const key = `${productId}/${page}/${attempt}`;
  useEffect(() => {
    const controller = new AbortController();
    loadProductPage(productId,page,{refresh:attempt>0})
      .then((body) => { if (!controller.signal.aborted) setState({ key, ...body }); })
      .catch((error) => { if (!controller.signal.aborted) setState(peekProductPage(productId,page)&&error.status!==404?{key,...peekProductPage(productId,page),refreshError:error.message}:{key,error:error.message}); });
    return () => controller.abort();
  }, [productId, page, attempt, key]);
  const current=state?.key===key?state:peekProductPage(productId,page)?{key,...peekProductPage(productId,page)}:null;
  if (!current) return <p role="status" className="p-8">Loading product…</p>;
  if (current.error) return <><SEO title="Product unavailable" noindex/><main className="p-8" role="alert"><BackToBrowsing/><p>{current.error}</p><button onClick={() => setAttempt((n) => n + 1)} className="text-green-700 underline mr-5">Try again</button><Link to="/">Return home</Link></main></>;
  const product = current.data;
  const category = product.subcategory.category;
  const sharing=productShareDetails(product,{site:import.meta.env.VITE_SITE_URL||DEFAULT_SITE_URL,totalOffers:current.pagination.total});
  const heroImage = product.representativeImage || (!product.listings.length ? '/catalogue-placeholder.svg' : null);
  return <><SEO title={sharing.title} description={sharing.description} image={sharing.image} imageAlt={sharing.imageAlt} structuredData={catalogueStructuredData(product,import.meta.env.VITE_SITE_URL||DEFAULT_SITE_URL)} url={`/products/${product.slug}${page>1?'?page='+page:''}`} />
    <main data-browse-ready="true" className="max-w-7xl mx-auto p-4 sm:p-8"><BackToBrowsing/>{current.refreshError&&<p role="status" className="text-sm text-amber-800 mb-4">Showing previously loaded details. Check your connection and refresh for current availability.</p>}<nav aria-label="Breadcrumb" className="text-sm text-stone-500 mb-5"><Link to="/">Home</Link> / <Link to={'/'+category.slug}>{category.name}</Link> / <Link to={'/'+category.slug+'/'+product.subcategory.slug}>{product.subcategory.name}</Link></nav>
      {!product.listings.length ? <section className="max-w-3xl mx-auto">
        <img className="w-full max-h-96 object-contain rounded-xl bg-gray-50" src={heroImage} alt={product.name} onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = '/catalogue-placeholder.svg'; }} />
        <div className="flex items-start justify-between gap-3 mt-3"><h1 className="min-w-0 text-3xl font-bold capitalize">{product.name}</h1><ShareProduct product={product} totalOffers={current.pagination.total} compact/></div>
        {product.commonName && <p className="mt-2">Also known as {product.commonName}</p>}
        <p className="mt-5 text-gray-600 leading-relaxed">{product.description}</p>
        <p className="mt-4 text-sm text-stone-500">{category.name} / {product.subcategory.name}</p>
        <p className="mt-4 p-6 border rounded-xl text-gray-600">No approved, available seller listings yet.</p>
      </section> : <section aria-label={`${product.name} seller offers`}>
        <h1 className="sr-only">{product.name} seller offers</h1>
        <div className="space-y-8">{product.listings.map(offer=><ProductOffer key={offer.id} offer={offer} product={product} totalOffers={current.pagination.total} user={user}/>)}</div>
      </section>}
      {current.pagination.totalPages > 1 && <nav className="flex gap-5 mt-6" aria-label="Seller listing pages"><button disabled={page === 1} onClick={() => setPage((n) => n - 1)}>Previous</button><span>Page {page}</span><button disabled={!current.pagination.hasNextPage} onClick={() => setPage((n) => n + 1)}>Next</button></nav>}
      <ProductCaptureGallery offers={product.listings}/>
      <ProductDiscovery key={product.slug} product={product}/>
    </main><Footer /></>;
}
