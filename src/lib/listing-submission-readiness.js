export function listingSubmissionReadiness({verificationStatus,dashboardEnabled=false,verificationUnderReview=false,restoring=false,syncing=false,captureBusy=false,mediaLoading=false,mediaError='',captureReadiness}) {
 const missing=[];
 if(verificationStatus!=='VERIFIED')missing
 .push(verificationUnderReview?'Your seller identity verification is awaiting an administrator’s approval.'
    :verificationStatus==='REJECTED'?'Your seller verification needs corrections. Open Profile Settings, read the reviewer’s message and submit fresh identity evidence.':'Complete seller identity verification in Profile Settings before submitting a product.');
 if(verificationStatus==='VERIFIED'&&!dashboardEnabled)missing
 .push('An administrator must activate your seller dashboard before listing submission.');
 if(restoring)missing
 .push('Wait for your saved draft and captures to finish restoring.');
 if(captureBusy)missing
 .push('Finish the current camera recording or capture.');
 if(mediaLoading)missing
 .push('Wait while uploaded captures are checked.');
 if(mediaError)missing
 .push(mediaError);
 if(!captureReadiness?.ready)missing
 .push(captureReadiness?.message||'Add four live captures, including at least one photo and one video.');
 return {ready:!syncing&&missing.length===0,missing};
}
