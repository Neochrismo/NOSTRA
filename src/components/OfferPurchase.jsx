import { useState } from 'react';
import { Link,useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { displayUnit } from '../lib/product-unit';
export default function OfferPurchase({offer}) {
 const {user}=useAuth(),location=useLocation(),{addToCart}=useCart();
 const [quantity,setQuantity]=useState(String(offer.minOrderQuantity)),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState('');
 if(!user)return <Link to="/login" state={{from:location.pathname+location.search+location.hash}} className="inline-block mt-5 bg-green-800 text-white rounded-lg px-4 py-3">Sign in to buy</Link>;
 if(!user.roles.includes('BUYER')&&user.id!==offer.seller.id)return <Link to="/dashboard" className="inline-block mt-5 underline text-green-800">Enable buying from Your dashboards</Link>;
 if(user.id===offer.seller.id)return <p className="text-sm mt-5 text-stone-500">This is your listing.</p>;
 return <form className="mt-5 border-t pt-4 space-y-3" onSubmit={async event=>{event.preventDefault();if(busy)return;setBusy(true);setError('');setMessage('');try{await addToCart({...offer,selectedQuantity:quantity});setMessage('Added to your cart.');}catch(error){setError(error.message);}finally{setBusy(false);}}}>
  <label className="block text-sm font-medium">Quantity ({displayUnit(offer)})<input required type="number" min={offer.minOrderQuantity} max={offer.availableQuantity} step="0.001" value={quantity} onChange={event=>setQuantity(event.target.value)} className="block w-full border rounded-lg p-3 mt-1"/></label>
  <div className="flex flex-wrap gap-4 items-center"><button disabled={busy} className="bg-green-800 text-white rounded-lg px-4 py-3 disabled:opacity-50">{busy?'Adding…':'Add to cart'}</button><Link to="/cart" className="underline text-green-800">View cart</Link></div>
  <p className="text-xs text-stone-500">Message this seller to agree delivery before ordering, or check available delivery services below.</p>
  {message&&<p role="status" className="text-sm text-green-800">{message}</p>}{error&&<p role="alert" className="text-sm text-red-700">{error}</p>}
 </form>;
}
