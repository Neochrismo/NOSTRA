import { createContext,useContext,useState,useEffect,useRef,useCallback } from 'react';
import { useAuth } from './AuthContext';
import { commerceRequest } from '../lib/commerce-api';
const CartContext=createContext();
const empty={items:[],subtotal:'0.00',canCheckout:false};
export function CartProvider({children}) {
 const {user,loading:authLoading}=useAuth(),ownerId=user?.roles?.includes('BUYER')?user.id:undefined;
 const [state,setState]=useState(null),queue=useRef(Promise.resolve()),requestVersion=useRef(0),currentOwner=useRef(ownerId);
 currentOwner.current=ownerId;
 useEffect(()=>{try{localStorage.removeItem('cartItems');}catch{/* The server cart does not require device storage. */}},[]);
 const refreshCart=useCallback(async(signal)=>{
  if(!ownerId)return empty;
  await queue.current;
  const version=++requestVersion.current;
  const result=await commerceRequest('/cart',{signal});
  if(!signal?.aborted&&currentOwner.current===ownerId&&version===requestVersion.current)setState({ownerId,data:result.data});
  return result.data;
 },[ownerId]);
 useEffect(()=>{if(!ownerId)return;const controller=new AbortController();refreshCart(controller.signal).catch(error=>{if(!controller.signal.aborted)setState({ownerId,data:empty,error:error.message});});return()=>controller.abort();},[ownerId,refreshCart]);
 function mutate(path,options) {
  if(!ownerId)return Promise.reject(new Error('Sign in to save items in your cart.'));
  const execute=async()=>{if(currentOwner.current!==ownerId)throw new Error('Your account changed. Please try again.');try{const version=++requestVersion.current;const result=await commerceRequest(path,options);if(currentOwner.current===ownerId&&version===requestVersion.current)setState({ownerId,data:result.data});return result.data;}catch(error){if(currentOwner.current===ownerId)setState(previous=>({...previous,ownerId,error:error.message}));throw error;}};
  const result=queue.current.then(execute,execute);queue.current=result.catch(()=>{});return result;
 }
 const data=ownerId&&state?.ownerId===ownerId?state.data:empty;
 const items=(data?.items||[]).map(item=>({...item,id:item.productId,name:item.title}));
 return <CartContext.Provider value={{cart:items,cartItems:items,cartData:data||empty,loading:authLoading||Boolean(ownerId&&state?.ownerId!==ownerId),checkoutCompleted:()=>{requestVersion.current++;setState({ownerId,data:empty});void refreshCart().catch(()=>{});},error:ownerId&&state?.ownerId===ownerId?(state.error||''):'',refreshCart,
  addToCart:(product)=>mutate('/cart/items',{method:'POST',body:{productId:product.productId||product.id,quantity:String(product.selectedQuantity??product.minOrderQuantity??'1')}}),
  updateQuantity:(id,quantity)=>mutate('/cart/items',{method:'PUT',body:{productId:id,quantity:String(quantity)}}),removeFromCart:id=>mutate(`/cart/items/${id}`,{method:'DELETE'}),clearCart:()=>mutate('/cart',{method:'DELETE'}),subtotal:Number(data?.subtotal||0)}}>{children}</CartContext.Provider>;
}
// eslint-disable-next-line react-refresh/only-export-components
export function useCart(){return useContext(CartContext);}
