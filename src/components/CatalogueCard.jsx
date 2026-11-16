import {Link,useLocation} from 'react-router-dom';
export default function CatalogueCard({product}) {
 const location=useLocation();
 return <Link state={{fromBrowse:location.pathname+location.search+location.hash}} to={'/products/'+product.slug} aria-label={'View '+product.name+' and sellers'} className="catalogue-card group flex h-full min-w-0 flex-col overflow-hidden rounded-xl border border-stone-200/70 bg-white hover:border-green-600 hover:shadow-sm transition">
  <div className="aspect-square w-full overflow-hidden bg-stone-50"><img src={product.image} alt={product.name} loading="lazy" decoding="async" onError={event=>{event.currentTarget.onerror=null;event.currentTarget.src='/catalogue-placeholder.svg';}} className="h-full w-full object-cover"/></div>
  <div className="flex flex-1 min-w-0 flex-col p-2 sm:p-2.5">
   <h3 className="line-clamp-2 min-h-[2.5em] text-[13px] sm:text-sm leading-[1.25] font-semibold capitalize text-stone-800 group-hover:text-green-800">{product.name}</h3>
   <p className="mt-1 truncate text-[10px] sm:text-[11px] leading-4 text-stone-500">{product.subCategory}</p>
   <span className="mt-auto pt-2 text-[11px] sm:text-xs font-semibold text-green-800">View sellers <span aria-hidden="true">→</span></span>
  </div>
 </Link>;
}
