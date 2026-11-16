import { uploadCapture } from './camera-api.js';
// Two files at a time; each large file has at most three resumable pieces in flight.
// No local-storage dependency occurs after captures have been loaded.
export async function uploadSavedCaptures(productId, captures, signal, { onStage, onUploaded } = {}) {
  const local = captures.filter((capture) => capture.blob);
  const uploaded = new Array(local.length), percentages = local.map((c) => c.status === 'READY' ? 100 : 0);
  const totalBytes = local.reduce((sum,c) => sum+c.blob.size,0);
  const abort = new AbortController(); let cursor = 0, firstError, finished = 0;
  const cancel = () => abort.abort(signal?.reason);
  if(signal?.aborted)cancel();else signal?.addEventListener('abort',cancel,{once:true});
  const notify = (index, phase, percent) => onStage?.({ phase, index, total:local.length, percent, finished, overallPercent:totalBytes?Math.round(local.reduce((sum,c,i)=>sum+c.blob.size*percentages[i],0)/totalBytes):100 });
  const worker=async()=>{
    while(cursor<local.length&&!firstError&&!abort.signal.aborted){
      const index=cursor++,capture=local[index];
      try{
        if(capture.status==='READY'&&capture.serverRegistered){uploaded[index]=capture;finished++;notify(index,'verified',100);continue;}
        notify(index,'preparing',0);
        const result=await uploadCapture(productId,capture,abort.signal,(percent)=>{percentages[index]=percent;notify(index,percent<100?'sending':'verifying',percent);});
        uploaded[index]={...capture,checksumSha256:result.checksumSha256||capture.checksumSha256,serverRegistered:true,status:'READY',url:result.url};
        percentages[index]=100;finished++;onUploaded?.(uploaded[index]);notify(index,'verified',100);
      }catch(error){if(!firstError)firstError=error;abort.abort();}
    }
  };
  try{
    await Promise.all(Array.from({length:Math.min(2,local.length)},worker));
    if(firstError)throw firstError;
    if(abort.signal.aborted)throw signal?.reason||new DOMException('Upload paused.','AbortError');
    return uploaded;
  }finally{signal?.removeEventListener('abort',cancel);}
}
