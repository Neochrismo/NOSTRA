import { useEffect, useRef, useState } from 'react';
import {Link} from 'react-router-dom';
import { verificationRequest, uploadVerificationEvidence } from '../lib/verification-api';
import { verificationReadiness } from '../lib/verification-readiness';
import { mediaUrl } from '../lib/camera-api';
import VerificationCamera from './VerificationCamera';
const labels={DRAFT:'Verification required',PENDING:'Under review',APPROVED:'Verified',CHANGES_REQUESTED:'Changes requested',EXPIRED:'Verification expired'};
function RecordingPreview({blob}) {
  const [url,setUrl]=useState('');
  useEffect(()=>{const object=URL.createObjectURL(blob);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setUrl(object);return()=>URL.revokeObjectURL(object);},[blob]);
  return <video controls playsInline preload="metadata" src={url} className="w-full max-h-72 rounded-lg bg-black"/>;
}
function DocumentPicker({slot,title,evidence,busy,onUpload}) {
  const business=slot==='businessDocument';
  return <section className="rounded-xl border border-stone-300 bg-stone-50 p-4 space-y-3">
    <h3 className="font-semibold">{title} <span className="text-red-700">*</span></h3>
    <p className="text-sm text-stone-600">{business?'Upload your business registration certificate (JPG, PNG or PDF).':'Upload a clear photo of your national identity document (JPG or PNG).'} Maximum 12 MB.</p>
    <label className={`relative inline-flex min-h-11 items-center rounded-lg bg-green-800 px-4 py-3 text-sm font-medium text-white ${busy?'opacity-50':''}`}>
      {evidence?'Replace document':'Choose '+(business?'business document':'identity photo')}
      <input type="file" aria-label={title} accept={business?'image/jpeg,image/png,application/pdf':'image/jpeg,image/png'} disabled={busy} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" onChange={event=>{const file=event.target.files?.[0];event.target.value='';if(file)onUpload(slot,file);}}/>
    </label>
    {evidence&&<div className="text-sm text-green-800"><p>✓ Uploaded successfully</p><a href={mediaUrl(evidence.url)} target="_blank" rel="noreferrer" className="inline-block underline mt-1">View uploaded document</a></div>}
  </section>;
}
export default function SellerVerification({ onStatusChanged, profileVersion }) {
  const [state,setState]=useState(null),[attempt,setAttempt]=useState(0),[busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
  const [cameraBusy,setCameraBusy]=useState(false),[now,setNow]=useState(Date.now);
  const [number,setNumber]=useState(''),[consent,setConsent]=useState(false),[recording,setRecording]=useState(null),[progress,setProgress]=useState(null);
  const working=useRef(false),renewAfter=useRef(0);
  useEffect(()=>{
    const controller=new AbortController();
    async function load() {
      const data=await verificationRequest('',{signal:controller.signal});
      if(controller.signal.aborted)return;
      if(data.enabled&&!data.profileChanged&&data.submission?.state==='DRAFT') {
        data.submission=await verificationRequest(`/${data.submission.id}/challenge`,{method:'POST',body:{expectedChallenge:data.submission.challenge},signal:controller.signal});
      }
      if(!controller.signal.aborted){setState({attempt,data});setRecording(null);setNow(Date.now());}
    }
    load().catch(error=>{if(!controller.signal.aborted)setState({attempt,error:error.message});});
    return()=>controller.abort();
  },[attempt,profileVersion]);
  useEffect(()=>{const timer=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(timer);},[]);
  async function action(run) { if(working.current)return;working.current=true;setBusy(true);setError('');setMessage('');try{await run();}catch(error){setError(error.message);}finally{working.current=false;setBusy(false);setProgress(null);} }
  const data=state?.attempt===attempt?state.data:null,row=data?.submission;
  function replaceRow(submission) { setState(current=>({...current,data:{...current.data,submission,profileChanged:false}})); }
  const editable=!data?.profileChanged&&row?.state==='DRAFT';
  const expired=editable&&Date.parse(row.challengeExpiresAt)<=now;
  async function renewCode() {
    await action(async()=>{const updated=await verificationRequest(`/${row.id}/challenge`,{method:'POST',body:{expectedChallenge:row.challenge}});replaceRow(updated);setRecording(null);setMessage('New recording code generated. Record a new selfie video. Your uploaded document photos are kept.');});
  }
  useEffect(()=>{
    if(!expired||busy||cameraBusy||working.current||now<renewAfter.current)return;
    renewAfter.current=Date.now()+30000;
    void renewCode();
    // The server serializes renewal. Retry a failed renewal at most once per 30 seconds.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[expired,busy,cameraBusy,now]);
  async function upload(slot,blob,duration,challenge) {
    await action(async()=>{if(blob.size>12*1024*1024)throw new Error('Choose a file smaller than 12 MB.');replaceRow(await uploadVerificationEvidence(row.id,slot,blob,duration,setProgress,challenge));setMessage('Private document uploaded successfully.');});
  }
  const readiness=verificationReadiness({number,consent,evidence:row?.evidence,recording,challenge:row?.challenge,expired,sellerKind:row?.sellerKind,cameraBusy,busy});
  const remaining=Math.min(600,Math.max(0,Math.ceil((Date.parse(row?.challengeExpiresAt)-now)/1000)));
  async function submit() {
    if(!readiness.ready)return;
    await action(async()=>{
      if(recording) {
        const uploaded=await uploadVerificationEvidence(row.id,'selfieVideo',recording.blob,recording.duration,setProgress,recording.challenge);
        replaceRow(uploaded);setRecording(null);
      }
      const submitted=await verificationRequest(`/${row.id}/submit`,{method:'POST',body:{nationalIdentityNumber:number,consentVersion:data.consentVersion}});
      replaceRow(submitted);setNumber('');setConsent(false);setMessage('Verification submitted successfully. Your status will update here after review.');onStatusChanged?.();
    });
  }
  return <section className="border rounded-xl p-5 mt-8" aria-labelledby="verification-heading"><h2 id="verification-heading" className="text-2xl font-bold">Seller identity verification</h2>
    {!state||state.attempt!==attempt?<p role="status" className="mt-3">Loading verification…</p>:state.error?<div role="alert"><p>{state.error}</p><button className="underline" onClick={()=>setAttempt(n=>n+1)}>Try again</button></div>:<>
      <p className="mt-3 font-semibold">{data.profileStatus==='VERIFIED'?'Verified':(row?.state==='APPROVED'?'Verification required':labels[row?.state])||'Verification required'}</p>
      <p className="text-sm text-stone-600 mt-2">Your identity documents, NIN and selfie video are private. Buyers see your seller name, verification status and reviews.</p>
      {row?.reviewNote&&<p className="mt-3 p-3 rounded-lg bg-amber-50">Reviewer message: {row.reviewNote}</p>}
      {row?.state==='PENDING'&&<p className="mt-3">Your evidence has been submitted. An administrator will review it here. Shop details are locked during review.</p>}
      {data.profileChanged&&<p className="mt-3 text-amber-800">Your shop details changed. Start a fresh submission so the reviewer sees your current details.</p>}
      {data.profileStatus!=='VERIFIED'&&row?.state!=='PENDING'&&!editable&&<button type="button" disabled={busy||!data.enabled} className="mt-4 bg-green-800 text-white px-4 py-3 rounded-lg disabled:opacity-50" onClick={()=>action(async()=>{replaceRow(await verificationRequest('',{method:'POST',body:{}}));setNumber('');setConsent(false);setRecording(null);})}>{row?'Start a fresh submission':'Start verification'}</button>}
      {!data.enabled&&<p className="mt-3 text-amber-800">Verification is temporarily unavailable. Please try again later.</p>}
      {editable&&<div className="space-y-5 mt-5">
        <p className="text-sm">Complete each required item below. For business sellers, a registration certificate is also required. Your recorded selfie uploads when you press Submit verification for review.</p>
        <label className="block font-medium">National identity number (NIN) *<input type="password" inputMode="numeric" autoComplete="off" maxLength={11} value={number} onChange={e=>setNumber(e.target.value.replace(/\D/g,''))} className="block w-full border rounded-lg p-3 mt-2" placeholder="Enter your 11-digit NIN" disabled={busy}/></label>
        <DocumentPicker slot="identityPhoto" title="Identity document photo" evidence={row.evidence.identityPhoto} busy={busy} onUpload={upload}/>
        <div className="rounded-xl bg-green-50 p-4"><p className="text-sm font-medium">Live video code: <strong className="text-xl tracking-widest">{row.challenge}</strong></p><p className="text-sm mt-2">{expired?'Code expired. Generating a new code…':`Expires in ${Math.floor(remaining/60)}:${String(remaining%60).padStart(2,'0')}`}</p><p className="text-xs text-stone-600 mt-2">A fresh code is generated when this page is refreshed or the code expires. Record a new selfie after the code changes; uploaded document photos stay saved.</p><button type="button" disabled={busy||cameraBusy} onClick={renewCode} className="text-sm underline mt-2 disabled:opacity-50">Generate a new code</button></div>
        <VerificationCamera key={`${row.id}:${row.challenge}`} onActivity={setCameraBusy} challenge={row.challenge} disabled={busy||expired} onRecorded={(blob,duration)=>{setRecording({blob,duration,challenge:row.challenge});setMessage('Selfie recorded. Complete the checklist below, then submit.');}}/>
        {recording?<div className="space-y-2"><RecordingPreview blob={recording.blob}/><p className="text-sm text-green-800">✓ Selfie recorded — ready to upload with your submission.</p><p className="text-xs text-stone-500">Keep this page open until submission completes. Refreshing requires a new recording.</p></div>:row.evidence.selfieVideo&&<p className="text-green-800 text-sm">✓ Live selfie video uploaded.</p>}
        {row.sellerKind==='BUSINESS'&&<DocumentPicker slot="businessDocument" title="Business registration certificate" evidence={row.evidence.businessDocument} busy={busy} onUpload={upload}/>}
        <p className="text-sm text-stone-600">Evidence and the encrypted NIN are retained for up to 180 days while unfinished or under review, and 90 days after a decision. We use them for manual seller verification.</p>
        <label className="flex gap-3 items-start text-sm"><input type="checkbox" checked={consent} disabled={busy} onChange={e=>setConsent(e.target.checked)} className="mt-1"/><span>Read the <Link to="/terms#sellers" target="_blank" rel="noopener noreferrer" className="underline">seller terms</Link> and <Link to="/privacy" target="_blank" rel="noopener noreferrer" className="underline">Privacy Policy</Link>. I confirm these documents are mine or I am authorised to represent this business, and agree to their private use for seller verification and the retention period above.</span></label>
        <div id="verification-checklist" className={`rounded-lg p-4 text-sm ${readiness.ready?'bg-green-50 text-green-900':'bg-amber-50 text-amber-900'}`}>{readiness.ready?<p>✓ All requirements complete. Ready to submit for review.</p>:<><p className="font-semibold mb-2">Before you can submit:</p><ul className="list-disc pl-5 space-y-1">{readiness.missing.map(item=><li key={item}>{item}</li>)}</ul></>}</div>
        <button type="button" aria-describedby="verification-checklist" disabled={!readiness.ready} className="bg-green-800 text-white px-4 py-3 rounded-lg disabled:opacity-50" onClick={submit}>Submit verification for review</button>
      </div>}
      <p className="text-sm text-stone-600 mt-5">{data.quota.kind==='INDIVIDUAL'?`Individual sellers: five new listing submissions per subcategory in ${data.quota.period} (Lagos time). Drafts and edits do not use another slot. Stock quantity is unrestricted.`:'Business seller: the individual monthly listing limit does not apply.'}</p>
      <button type="button" disabled={busy||cameraBusy} onClick={()=>setAttempt(n=>n+1)} className="text-sm underline mt-3">Refresh verification status</button>
    </>}
    {busy&&<p role="status" className="mt-3">{progress===null?'Saving…':progress<100?`Uploading private evidence: ${progress}%`:'Securing uploaded evidence…'}</p>}
    {message&&<p role="status" className="text-green-800 mt-3">{message}</p>}{error&&<p role="alert" className="text-red-700 mt-3">{error}</p>}
  </section>;
}
