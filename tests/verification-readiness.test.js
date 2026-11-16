import test from 'node:test';
import assert from 'node:assert/strict';
import { verificationReadiness } from '../src/lib/verification-readiness.js';
const complete={number:'12345678901',consent:true,evidence:{identityPhoto:{},selfieVideo:{}},challenge:'123456',sellerKind:'INDIVIDUAL'};
test('an individual can submit when all requirements and confirmation are complete',()=>{assert.equal(verificationReadiness(complete).ready,true);});
test('a recorded selfie is ready without a separate upload click',()=>{const local={...complete,evidence:{identityPhoto:{}},recording:{blob:new Blob(['synthetic']),challenge:complete.challenge}};assert.equal(verificationReadiness(local).ready,true);assert.equal(verificationReadiness({...local,recording:{...local.recording,challenge:'999999'}}).ready,false);});
test('every missing requirement explains why submission is disabled',()=>{for(const values of [{number:'123'},{consent:false},{evidence:{selfieVideo:{}}},{evidence:{identityPhoto:{}}},{expired:true},{cameraBusy:true}]){const state=verificationReadiness({...complete,...values});assert.equal(state.ready,false);assert(state.missing.length>0);}});
test('business evidence is required only for business sellers',()=>{assert.equal(verificationReadiness({...complete,sellerKind:'BUSINESS'}).ready,false);assert.equal(verificationReadiness({...complete,sellerKind:'BUSINESS',evidence:{...complete.evidence,businessDocument:{}}}).ready,true);});
test('submission stays disabled during an in-flight request',()=>{assert.equal(verificationReadiness({...complete,busy:true}).ready,false);});
