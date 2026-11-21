import test from 'node:test';
import assert from 'node:assert/strict';
import {authRequest} from '../src/lib/auth-api.js';

test('password submission rejects insecure pages before sending a network request',async()=>{
 const oldWindow=globalThis.window,oldFetch=globalThis.fetch;let sent=false;
 try{globalThis.window={isSecureContext:false};globalThis.fetch=async()=>{sent=true;throw Error('Must not send');};await assert.rejects(authRequest('/login',{method:'POST',body:{email:'test@example.invalid',password:'synthetic-password'}}),/HTTPS/);assert.equal(sent,false);}
 finally{oldWindow===undefined?delete globalThis.window:globalThis.window=oldWindow;globalThis.fetch=oldFetch;}
});
test('email verification errors keep their code for the sign-in redirect',async()=>{
 const oldFetch=globalThis.fetch;
 try{globalThis.fetch=async()=>new Response(JSON.stringify({error:{code:'EMAIL_NOT_VERIFIED',message:'Verify your email.'}}),{status:403});await assert.rejects(authRequest('/me'),error=>error.code==='EMAIL_NOT_VERIFIED'&&error.status===403);}
 finally{globalThis.fetch=oldFetch;}
});
