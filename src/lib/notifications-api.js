import {requestSignal} from './request-signal.js';
import {API_BASE} from './api-base';
export async function notificationRequest(path='',{method='GET',body,signal}={}){const response=await fetch(`${API_BASE}/notifications${path}`,{method,credentials:'include',signal:requestSignal(signal,15000),headers:body?{'Content-Type':'application/json'}:undefined,body:body?JSON.stringify(body):undefined});const result=await response.json();if(!response.ok)throw new Error(result.error?.message||'Unable to load notifications.');return result;}
export const refreshNotifications=()=>window.dispatchEvent(new Event('nostra:notifications'));
