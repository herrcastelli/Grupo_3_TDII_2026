import assert from 'node:assert/strict';
import {generateKeyPair,SignJWT} from 'jose';
import {DEFAULT_GOOGLE_CLIENT_ID,verifyGoogleToken,signAuth,verifyAuth,cookie,cookieValue} from '../app/google-auth-policy.mjs';
import {memberFor} from '../app/shop-policy.mjs';
const {privateKey,publicKey}=await generateKeyPair('RS256');
const claims={sub:'google-sub',email:'owner@gmail.com',email_verified:true,name:'Owner',nonce:'challenge'};
const token=(p={},options={})=>new SignJWT({...claims,...p}).setProtectedHeader({alg:'RS256'}).setIssuer(options.issuer||'https://accounts.google.com').setAudience(options.audience||DEFAULT_GOOGLE_CLIENT_ID).setIssuedAt().setExpirationTime(options.exp||'5m').sign(privateKey);
const good=await verifyGoogleToken(await token(),DEFAULT_GOOGLE_CLIENT_ID,'challenge',publicKey);assert.equal(good.googleSub,'google-sub');assert(good.authoritativeEmail);
await assert.rejects(()=>verifyGoogleToken(token(),DEFAULT_GOOGLE_CLIENT_ID,'challenge',publicKey));
for(const [p,o,nonce] of [[{}, {audience:'other-app'},'challenge'],[{}, {issuer:'https://evil.invalid'},'challenge'],[{email_verified:false},{},'challenge'],[{}, {},'wrong-nonce'],[{}, {exp:1},'challenge']]){await assert.rejects(async()=>verifyGoogleToken(await token(p,o),DEFAULT_GOOGLE_CLIENT_ID,nonce,publicKey));}
const external=await verifyGoogleToken(await token({email:'someone@example.com'}),DEFAULT_GOOGLE_CLIENT_ID,'challenge',publicKey);assert.equal(external.authoritativeEmail,false);
const secret='a'.repeat(43),origin='https://store.example';
const session=await signAuth({userId:'google:sub',email:good.email},secret,origin,'paola-session',300);assert.equal((await verifyAuth(session,secret,origin,'paola-session')).userId,'google:sub');
await assert.rejects(()=>verifyAuth(session,secret,'https://other.example','paola-session'));await assert.rejects(()=>verifyAuth(session,secret,origin,'challenge'));await assert.rejects(()=>verifyAuth(session.slice(0,-5)+'abcde',secret,origin,'paola-session'));
const expired=await signAuth({},secret,origin,'paola-session',-1);await assert.rejects(()=>verifyAuth(expired,secret,origin,'paola-session'));
assert.match(cookie('paola_session',session,origin,300),/HttpOnly; SameSite=Lax/);assert.match(cookie('paola_session',session,origin,300),/Secure/);assert.equal(cookieValue('x=1; paola_session=abc','paola_session'),'abc');
const shop={users:[{id:'owner',email:'owner@gmail.com',active:true,role:'Administrador'}]};assert.equal(memberFor(shop,{userId:'g',email:'owner@gmail.com',provider:'google',authoritativeEmail:true},'owner@gmail.com').id,'owner');assert.equal(memberFor(shop,{userId:'g',email:'owner@gmail.com',provider:'google',authoritativeEmail:false},'owner@gmail.com'),null);
console.log('PASS Google signature, issuer, audience, nonce, verified email, expiry, session tampering, cross-origin session and admin eligibility');
