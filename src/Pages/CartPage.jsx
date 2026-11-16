import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { formatMoney } from '../lib/commerce-api';
import { mediaUrl } from '../lib/camera-api';
import { displayUnit } from '../lib/product-unit';
import Footer from '../components/Footer';
function CartLine({item}) {
 const {updateQuantity,removeFromCart}=useCart();const [quantity,setQuantity]=useState(item.quantity),[busy,setBusy]=useState(false),[error,setError]=useState('');
 async function run(action){setBusy(true);setError('');try{await action();}catch(error){setError(error.message);}finally{setBusy(false);}}
 return <article className="border rounded-xl p-4 space-y-3"><div className="flex gap-4"><img src={item.image?mediaUrl(item.image):'/catalogue-placeholder.svg'} alt={item.title} className="w-20 h-20 object-cover rounded-lg"/><div><h2 className="font-bold">{item.title}</h2><p className="text-sm text-stone-600">Sold by {item.sellerName}</p><p className="text-green-800 font-semibold">{formatMoney(item.price,item.currency)} / {displayUnit(item)}</p>{item.grade&&<p className="text-sm">Grade: {item.grade}</p>}</div></div>
  <form onSubmit={event=>{event.preventDefault();void run(()=>updateQuantity(item.productId,quantity));}} className="flex flex-wrap gap-3 items-end"><label className="text-sm">Quantity ({displayUnit(item)})<input type="number" required min={item.minOrderQuantity} step="0.001" value={quantity} onChange={event=>setQuantity(event.target.value)} className="block w-32 border rounded-lg p-2 mt-1"/></label><button disabled={busy} className="border rounded-lg px-3 py-2 disabled:opacity-50">Update</button><button type="button" disabled={busy} onClick={()=>run(()=>removeFromCart(item.productId))} className="text-red-700 underline px-2 py-2">Remove</button><p className="ml-auto font-bold py-2">{formatMoney(item.lineTotal,item.currency)}</p></form>
  <p className="text-xs text-stone-500">Available: {item.availableQuantity} · Minimum order: {item.minOrderQuantity} {displayUnit(item)}</p>
  {item.unavailableReason&&<p role="alert" className="text-sm text-amber-800">{item.unavailableReason}</p>}{error&&<p role="alert" className="text-sm text-red-700">{error}</p>}
 </article>;
}
export default function CartPage() {
 const {user}=useAuth(),{cart,cartData,loading,error,refreshCart}=useCart();
 return <><main className="max-w-5xl mx-auto p-4 sm:p-8 min-h-[65vh]"><h1 className="text-3xl font-bold mb-6">Your cart</h1>{loading?<p role="status">Loading your cart…</p>:!user?<p><Link to="/login" state={{from:'/cart'}} className="underline text-green-800">Sign in</Link> to save a cart to your account.</p>:!user.roles.includes('BUYER')?<p>Buying is optional for this account. <Link to="/dashboard" className="underline text-green-800">Enable buying from Your dashboards</Link> to use a cart.</p>:<>
  {error&&<p role="alert" className="text-red-700 mb-4">{error}</p>}
  {!cart.length?<div><p>Your cart is empty.</p><Link to="/" className="underline text-green-800 inline-block mt-3">Explore products</Link></div>:<div className="grid lg:grid-cols-[1fr_280px] gap-6"><div className="space-y-4">{cart.map(item=><CartLine key={`${item.productId}:${item.quantity}`} item={item}/>)}</div><aside className="border rounded-xl p-5 h-fit space-y-4"><h2 className="font-bold text-xl">Order summary</h2><p className="flex justify-between gap-3"><span>Products subtotal</span><strong>{formatMoney(cartData.subtotal,cartData.currency||'NGN')}</strong></p><p className="text-sm text-stone-600">Choose a delivery service for each seller at checkout. Fees depend on your destination. Payment is not connected yet; orders remain unpaid.</p>{cartData.canCheckout?<Link to="/checkout" className="block text-center bg-green-800 text-white rounded-lg px-4 py-3">Review checkout</Link>:<p className="text-amber-800 text-sm">Resolve unavailable items before checkout.</p>}<button className="underline text-sm" onClick={()=>refreshCart().catch(()=>{})}>Refresh availability</button></aside></div>}
 </>}</main><Footer/></>;
}
