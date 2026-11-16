import test from 'node:test';
import assert from 'node:assert/strict';
import {listingSubmissionReadiness} from '../src/lib/listing-submission-readiness.js';
const complete={verificationStatus:'VERIFIED',dashboardEnabled:true,captureReadiness:{ready:true,message:'Four captures ready.'}};
test('a verified seller with ready captures can submit',()=>assert.equal(listingSubmissionReadiness(complete).ready,true));
test('waiting verification and returned corrections explain the blocked button',()=>{const pending=listingSubmissionReadiness({...complete,verificationStatus:'PENDING',verificationUnderReview:true});assert.equal(pending.ready,false);assert.match(pending.missing[0],/awaiting an administrator/);const returned=listingSubmissionReadiness({...complete,verificationStatus:'REJECTED'});assert.equal(returned.ready,false);assert.match(returned.missing[0],/needs corrections/);});
test('fresh verified status immediately removes the verification blocker',()=>{assert.equal(listingSubmissionReadiness({...complete,verificationStatus:'PENDING'}).ready,false);assert.equal(listingSubmissionReadiness(complete).ready,true);});
test('restoration, recording, remote errors and missing captures remain explicit blockers',()=>{for(const change of [{restoring:true},{captureBusy:true},{mediaLoading:true},{mediaError:'Unable to check captures.'},{captureReadiness:{ready:false,message:'Add a video.'}}]){const state=listingSubmissionReadiness({...complete,...change});assert.equal(state.ready,false);assert(state.missing.length>0);}assert.equal(listingSubmissionReadiness({...complete,syncing:true}).ready,false);});

test('verified sellers still need admin dashboard activation',()=>{const result=listingSubmissionReadiness({...complete,dashboardEnabled:false});assert.equal(result.ready,false);assert.match(result.message||result.missing.join(' '),/activate your seller dashboard/);});
