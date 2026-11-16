import {createDraftId} from '../lib/draft-id';
import {useEffect,useRef,useState} from 'react';
import {Link,useParams} from 'react-router-dom';
import {useAuth} from '../context/AuthContext';
import {commerceRequest,formatMoney} from '../lib/commerce-api';
import {refreshNotifications} from '../lib/notifications-api';
import Footer from '../components/Footer';

function Payment({id}){
 const[state,setState]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState(''),[attempt,setAttempt]=useState(0);
 const intent=useRef(null),lock=useRef(false),storageKey='nostra-test-payment:'+id;
 useEffect(()=>{
  const controller=new AbortController();let inFlight=false;
  async function load(){if(inFlight||document.visibilityState==='hidden')return;inFlight=true;try{const result=await commerceRequest('/payments/orders/'+id,{signal:controller.signal});if(!controller.signal.aborted)setState({...result.data});}catch(e){if(!controller.signal.aborted)setError(e.message);}finally{inFlight=false;}}
  void load();const timer=setInterval(()=>{if(!document.hidden)void load();},15000);window.addEventListener('focus',load);
  return()=>{controller.abort();clearInterval(timer);window.removeEventListener('focus',load);};
 },[id,attempt]);
 async function start(){
  if(lock.current)return;lock.current=true;setBusy(true);setError('');setMessage('');
  try{
   if(!intent.current){try{intent.current=sessionStorage.getItem(storageKey);}catch{/* Memory retries remain available. */}if(!intent.current)intent.current=createDraftId();try{sessionStorage.setItem(storageKey,intent.current);}catch{/* Storage is optional. */}}
   await commerceRequest('/payments/orders/'+id,{method:'POST',body:{idempotencyKey:intent.current}});
   intent.current=null;try{sessionStorage.removeItem(storageKey);}catch{/* Storage is optional. */}setAttempt(n=>n+1);
  }catch(e){setError(e.message);}finally{lock.current=false;setBusy(false);}
 }
 async function simulate(outcome){
  if(lock.current)return;lock.current=true;setBusy(true);setError('');setMessage('');
  try{const result=await commerceRequest('/payments/attempts/'+state.attempts[0].id+'/simulate',{method:'POST',body:{outcome}});setMessage(result.data.message||({SUCCEEDED:'Test payment succeeded. No money was charged.',FAILED:'Test payment failed. You can start another attempt before the stock reservation expires.',CANCELLED:'Test payment cancelled. Your order is still unpaid.',PENDING:'Payment is still pending. The order stays unpaid until success is confirmed.'})[result.data.attempt.status]||'Payment status updated.');refreshNotifications();setAttempt(n=>n+1);}catch(e){setError(e.message);setAttempt(n=>n+1);}finally{lock.current=false;setBusy(false);}
 }
 const row=state?.order,latest=state?.attempts[0],paid=row?.paymentStatus==='PAID',expired=row&&(!row.reservationExpiresAt||new Date(row.reservationExpiresAt)<=new Date()),pending=latest?.status==='PENDING'&&!expired,canStart=state?.simulationEnabled&&row?.paymentEnvironment==='SIMULATION'&&!paid&&!expired&&row.status==='PENDING';
 return <div className="space-y-5">
  <section className="rounded-2xl bg-amber-50 border border-amber-200 p-4 sm:p-5"><p className="font-bold text-amber-950">Test payments only</p><p className="text-sm text-amber-900 mt-2 leading-relaxed">No money is collected, held or sent to a seller. Do not enter card or bank details. A successful test lets you practise order processing and delivery.</p></section>
  {error&&<p role="alert" className="text-red-700 break-words">{error}</p>}{message&&<p role="status" className="rounded-xl bg-green-50 p-4 text-green-900 text-sm">{message}</p>}
  {!state?<>{!error&&<p role="status">Loading payment details…</p>}{error&&<button className="underline" onClick={()=>setAttempt(n=>n+1)}>Try again</button>}</>:<>
   <section className="rounded-2xl border p-4 sm:p-5 bg-white"><h2 className="font-semibold text-lg">Order {id.slice(0,8).toUpperCase()}</h2><p className="text-3xl font-bold text-green-900 my-4">{formatMoney(row.total,row.currency)}</p><p className="text-sm">{paid?'Test payment confirmed':row.status==='CANCELLED'?'Order cancelled':'Awaiting payment'}</p>{row.reservationExpiresAt&&!paid&&<p className="text-sm text-stone-500 mt-2">Stock reserved until {new Date(row.reservationExpiresAt).toLocaleTimeString()}.</p>}
   {paid&&<p className="text-sm text-stone-600 mt-3">This is a simulated payment. Sellers and logistics providers can practise fulfilment; no seller payout or wallet credit has been made.</p>}
   {expired&&!paid&&<p className="mt-3 text-sm text-amber-900">The stock reservation expired. Create a new order from the current listings.</p>}
   {row.paymentEnvironment!=='SIMULATION'&&<p className="mt-3 text-sm text-amber-900">This earlier order is not eligible for simulated payments. Create a new test order.</p>}
   {!state.simulationEnabled&&<p className="mt-3 text-sm text-amber-900">The simulator is disabled. Live payment collection is not connected.</p>}
   </section>
   {canStart&&(pending?<section className="rounded-2xl border p-4 sm:p-5 bg-white space-y-4"><h2 className="font-bold text-lg">Choose a test outcome</h2><p className="text-xs text-stone-500 break-all">Reference: {latest.reference}</p><p className="text-sm text-stone-600">Pending, failed and cancelled attempts do not mark the order paid. You can return to this page to continue a pending test.</p><div className="grid sm:grid-cols-2 gap-3">{[['SUCCEEDED','Simulate success'],['PENDING','Keep pending'],['FAILED','Simulate failure'],['CANCELLED','Cancel test payment']].map(([outcome,text])=><button key={outcome} disabled={busy} onClick={()=>simulate(outcome)} className={'rounded-xl px-4 py-3 text-sm font-semibold disabled:opacity-50 '+(outcome==='SUCCEEDED'?'bg-green-800 text-white':'border border-stone-300 text-stone-700')}>{text}</button>)}</div></section>:<button disabled={busy} className="w-full rounded-xl bg-green-800 text-white p-3 font-semibold disabled:opacity-50" onClick={start}>{busy?'Starting…':latest?'Start another test payment':'Start test payment'}</button>)}
   {busy&&<p role="status" className="text-sm text-stone-500">Saving payment status…</p>}
   {state.attempts.length>0&&<section className="rounded-2xl border p-4 sm:p-5 bg-white"><h2 className="font-bold mb-3">Payment attempts</h2><div className="divide-y">{state.attempts.map(item=><div className="py-3 text-sm" key={item.id}><div className="flex justify-between gap-3 flex-wrap"><span className="font-semibold">{item.status==='PENDING'&&new Date(item.expiresAt)<=new Date()?'EXPIRED':item.status}</span><span>{formatMoney(item.amount,item.orderCurrency)}</span></div><p className="text-xs text-stone-500 break-all mt-2">{item.reference}</p><p className="text-xs text-stone-400 mt-1">{new Date(item.createdAt).toLocaleString()}</p></div>)}</div><p className="text-xs text-stone-500 mt-3">Showing up to 20 recent attempts.</p></section>}
  </>}
  <div className="flex flex-wrap gap-4 text-sm"><Link to={'/orders/'+id} className="underline text-green-800">Return to order</Link><Link to="/" className="underline text-green-800">Continue shopping</Link></div>
 </div>;
}
export default function OrderPayment(){const{orderId}=useParams(),{user,loading}=useAuth();return <><main className="max-w-2xl mx-auto p-4 sm:p-8 min-h-[70vh]"><h1 className="text-3xl font-bold my-5">Order payment</h1>{loading?<p>Checking your account…</p>:!user?<Link to="/login" state={{from:'/orders/'+orderId+'/payment'}} className="underline text-green-800">Sign in to continue</Link>:<Payment key={user.id+':'+orderId} id={orderId}/>}</main><Footer/></>;}
