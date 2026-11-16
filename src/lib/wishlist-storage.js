export function readWishlist(storage) {
 try {
  const value=JSON.parse(storage.getItem('wishlist_items')||'[]');
  return Array.isArray(value)?value.filter(item=>item&&typeof item==='object'&&((typeof item.id==='string'&&item.id.length>0)||(typeof item.id==='number'&&Number.isFinite(item.id)))):[];
 } catch {return [];}
}
export function saveWishlist(storage,items) {
 try {storage.setItem('wishlist_items',JSON.stringify(items));return true;}catch{return false;}
}
