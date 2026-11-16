import {useState} from 'react';
import {Link,useNavigate} from 'react-router-dom';
import {useAuth} from '../context/AuthContext';

export default function AccountActions(){
 const {user,logout}=useAuth(),navigate=useNavigate();
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 if(!user)return null;
 return <section aria-label="Account settings and sign out" className="rounded-2xl border border-stone-200 bg-stone-50 p-4 mb-5">
  <div className="flex flex-wrap items-center justify-between gap-4">
   <div className="min-w-0"><p className="font-semibold text-stone-900 break-words">{user.name}</p>{user.email&&<p className="text-xs text-stone-500 break-all mt-1">{user.email}</p>}<Link to="/profile" className="inline-block text-sm font-medium text-green-800 underline mt-2">Profile settings</Link></div>
   <button type="button" disabled={busy} className="min-h-11 w-full sm:w-auto rounded-xl border border-red-200 bg-white px-5 py-2.5 font-semibold text-sm text-red-700 hover:bg-red-50 disabled:opacity-60" onClick={async()=>{if(busy)return;setBusy(true);setError('');const success=await logout();if(success)navigate('/login',{replace:true});else{setError('Unable to sign out. Please try again.');setBusy(false);}}}>{busy?'Signing out…':'Sign out'}</button>
  </div>
  {error&&<p role="alert" className="text-sm text-red-700 mt-3">{error}</p>}
 </section>;
}
