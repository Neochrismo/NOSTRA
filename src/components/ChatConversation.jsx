import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import {messageRequest} from '../lib/messages-api';
import {createDraftId} from '../lib/draft-id';
import {mergeMessages} from '../lib/chat-timeline';
import {refreshNotifications} from '../lib/notifications-api';

export default function ChatConversation({id,user}) {
 const [conversation,setConversation]=useState(null),[messages,setMessages]=useState([]),[ready,setReady]=useState(false),[hasOlder,setHasOlder]=useState(false),[loadingOlder,setLoadingOlder]=useState(false),[text,setText]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[historyError,setHistoryError]=useState(''),[attempt,setAttempt]=useState(0);
 const viewport=useRef(null),timeline=useRef([]),pending=useRef(null),olderBusy=useRef(false),sending=useRef(false),position=useRef(null),lifetime=useRef(null);
 const other=conversation&&(conversation.buyerId===user.id?conversation.seller?.sellerProfile?.displayName||conversation.seller?.name:conversation.buyer?.name);
 function merge(incoming,{bottom=false,prepend=false}={}) {
  const element=viewport.current;
  if(element)position.current={height:element.scrollHeight,top:element.scrollTop,prepend,bottom:bottom||(!prepend&&element.scrollHeight-element.scrollTop-element.clientHeight<90)};
  else position.current={bottom:true};
  timeline.current=mergeMessages(timeline.current,incoming);setMessages(timeline.current);
 }
 useLayoutEffect(()=>{const element=viewport.current,saved=position.current;if(!element||!saved)return;element.scrollTop=saved.bottom?element.scrollHeight:saved.top+(saved.prepend?element.scrollHeight-saved.height:0);position.current=null;},[messages,ready]);
 useEffect(()=>{
  const controller=new AbortController();lifetime.current=controller;let inFlight=false;
  async function markRead(rows){if(rows.some(message=>message.senderId!==user.id&&!message.readAt))void messageRequest(`/conversations/${id}/read`,{method:'POST',body:{},signal:controller.signal}).then(refreshNotifications).catch(()=>{});}
  async function load(){
   if(inFlight||document.hidden||controller.signal.aborted)return;inFlight=true;
   try {
    if(!timeline.current.length){const result=await messageRequest(`/conversations/${id}/messages`,{signal:controller.signal});if(controller.signal.aborted)return;merge(result.data,{bottom:true});setHasOlder(result.pagination.hasMore);setReady(true);markRead(result.data);}
    else {
     let after=timeline.current.at(-1).id,more=true;
     while(more&&!controller.signal.aborted){const result=await messageRequest(`/conversations/${id}/messages?after=${after}`,{signal:controller.signal});if(controller.signal.aborted)return;merge(result.data);markRead(result.data);after=result.pagination.after;more=result.pagination.hasMore&&Boolean(after);}
     // Refresh read receipts without discarding messages already loaded above.
     const latest=await messageRequest(`/conversations/${id}/messages`,{signal:controller.signal});if(!controller.signal.aborted){merge(latest.data);markRead(latest.data);}
    }
    if(!controller.signal.aborted)setError('');
   } catch(error){if(!controller.signal.aborted)setError(error.message);}finally{inFlight=false;}
  }
  messageRequest(`/conversations/${id}`,{signal:controller.signal}).then(result=>{if(!controller.signal.aborted)setConversation(result.data);}).catch(error=>{if(!controller.signal.aborted)setError(error.message);});
  void load();const timer=setInterval(load,10000);window.addEventListener('focus',load);document.addEventListener('visibilitychange',load);
  return()=>{controller.abort();clearInterval(timer);window.removeEventListener('focus',load);document.removeEventListener('visibilitychange',load);};
 },[id,user.id,attempt]);
 async function older(){
  if(olderBusy.current||!hasOlder||!timeline.current.length)return;olderBusy.current=true;setLoadingOlder(true);setHistoryError('');
  try{const result=await messageRequest(`/conversations/${id}/messages?before=${timeline.current[0].id}`,{signal:lifetime.current?.signal});if(lifetime.current?.signal.aborted)return;merge(result.data,{prepend:true});setHasOlder(result.pagination.hasMore);}catch(error){if(!lifetime.current?.signal.aborted)setHistoryError(error.message);}finally{olderBusy.current=false;setLoadingOlder(false);}
 }
 async function send(event){
  event.preventDefault();if(sending.current||!text.trim())return;sending.current=true;setBusy(true);setError('');
  try{const body=text.trim();if(pending.current?.body!==body)pending.current={clientId:createDraftId(),body};const result=await messageRequest(`/conversations/${id}/messages`,{method:'POST',body:pending.current,signal:lifetime.current?.signal});if(lifetime.current?.signal.aborted)return;merge([{...result.data,conversation:{product:conversation?.product,sellerOrderId:conversation?.sellerOrderId}}],{bottom:true});pending.current=null;setText('');refreshNotifications();}
  catch(error){if(!lifetime.current?.signal.aborted)setError(error.message+' Your message remains here; retry to send it.');}finally{sending.current=false;setBusy(false);}
 }
 return <section className="mt-4"><h2 className="text-xl font-semibold">{other||'Conversation'}</h2><p className="text-xs text-stone-500 mt-1 mb-3">Your messages with this {conversation?.buyerId===user.id?'seller':'buyer'}, across products and orders.</p>
  {conversation?.product&&<p className="rounded-lg bg-green-50 p-3 text-sm mb-3">Discussing: <strong>{conversation.product.title}</strong></p>}
  {conversation?.sellerOrderId&&<p className="text-xs text-stone-500 mb-3">Discussing order {conversation.sellerOrderId.slice(0,8).toUpperCase()}</p>}
  <div ref={viewport} onScroll={event=>{if(event.currentTarget.scrollTop<40&&!historyError)void older();}} role="log" aria-label="Conversation messages" aria-live="polite" aria-relevant="additions" className="border border-stone-200 rounded-xl p-3 sm:p-4 space-y-3 h-[min(55dvh,32rem)] min-h-64 overflow-y-auto overscroll-contain">
   {loadingOlder&&<p role="status" className="text-center text-xs text-stone-500">Loading earlier messages…</p>}
   {historyError&&<button className="text-xs underline text-red-700" onClick={older}>Could not load earlier messages. Retry</button>}
   {!ready?<p role="status">Loading messages…</p>:!messages.length?<p className="text-sm text-stone-500">No messages yet. Start the conversation below.</p>:!hasOlder&&<p className="text-center text-xs text-stone-400">Beginning of conversation</p>}
   {messages.map(message=><article key={message.id} className={'rounded-xl p-3 w-fit max-w-[88%] '+(message.senderId===user.id?'bg-green-50 ml-auto':'bg-stone-100 mr-auto')}>
    {(message.conversation?.product||message.conversation?.sellerOrderId)&&<p className="text-xs font-medium text-green-800 border-b border-green-900/10 pb-1 mb-2">{message.conversation.product?.title||'Order '+message.conversation.sellerOrderId.slice(0,8).toUpperCase()}</p>}
    <p className="whitespace-pre-wrap break-words text-sm">{message.body}</p><p className="text-[11px] text-stone-500 mt-1">{new Date(message.createdAt).toLocaleString()}{message.senderId===user.id&&message.readAt?' · Read':''}</p>
   </article>)}
  </div>
  {error&&<p role="alert" className="text-sm text-red-700 mt-2">{error} <button className="underline" onClick={()=>setAttempt(value=>value+1)}>Retry connection</button></p>}
  <form onSubmit={send} className="flex max-w-2xl items-end gap-2 mt-3"><label className="min-w-0 flex-1"><span className="sr-only">Message</span><textarea required maxLength={2000} disabled={busy||!ready} value={text} onChange={event=>setText(event.target.value)} placeholder="Write a message…" rows={1} className="block w-full min-h-12 max-h-40 resize-y border border-stone-300 rounded-xl p-3 text-base"/></label><button disabled={busy||!ready||!text.trim()} className="shrink-0 rounded-xl bg-green-800 text-white disabled:bg-stone-300 px-4 py-3">{busy?'Sending…':'Send'}</button></form>
  <p className="text-xs text-stone-500 mt-3">Agree delivery costs, pickup and timing here before choosing direct delivery at checkout.</p>
 </section>;
}
