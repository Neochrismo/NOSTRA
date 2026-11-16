import {requestSignal} from './request-signal.js';
import { useEffect, useState } from 'react';
import { API_BASE } from './api-base';
export async function adminRequest(path, { method='GET', body, signal }={}) {
  const response=await fetch(`${API_BASE}/admin${path}`,{method,credentials:'include',signal:requestSignal(signal,30000),headers:body?{'Content-Type':'application/json'}:undefined,body:body?JSON.stringify(body):undefined});
  if(response.status===204) return {};
  const result=await response.json();
  if(!response.ok) throw new Error(result.error?.details?.map((d)=>`${d.field}: ${d.message}`).join(' ') || result.error?.message || 'Unable to complete this action.');
  return result;
}
export function useAdminData(path, attempt=0) {
  const [state,setState]=useState(null);
  const key=`${path}:${attempt}`;
  useEffect(()=>{const controller=new AbortController();adminRequest(path,{signal:controller.signal}).then((result)=>{if(!controller.signal.aborted)setState({key,...result});}).catch((e)=>{if(!controller.signal.aborted)setState({key,error:e.message});});return()=>controller.abort();},[path,key]);
  return state?.key===key?state:{loading:true};
}
export const dateText=(value)=>value?new Date(value).toLocaleString():'';
export const reviewLabel=(value)=>({PENDING:'Awaiting approval',CHANGES_REQUESTED:'Changes requested',APPROVED:'Approved',SUSPENDED:'Suspended',DRAFT:'Draft'})[value] || String(value || '').replaceAll('_',' ').toLowerCase();
