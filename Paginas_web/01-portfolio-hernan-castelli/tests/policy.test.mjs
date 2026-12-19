import test from 'node:test';
import assert from 'node:assert/strict';
import {isAllowedAdmin,safeWebUrl} from '../src/lib/policy.mjs';
test('UI refuses missing sessions, other accounts and email-provider identities',()=>{
 for(const user of [null,{}, {email:'other@gmail.com',app_metadata:{provider:'google'}},{email:'hernanci32@gmail.com',app_metadata:{provider:'email'}},{email:'hernanci32@gmail.com'},{email:'hernanci32@gmail.com.evil.test',app_metadata:{provider:'google'}}]) assert.equal(isAllowedAdmin(user),false);
 assert.equal(isAllowedAdmin({email:'hernanci32@gmail.com',app_metadata:{provider:'google'}}),true);
});
test('project links cannot execute script or data payloads',()=>{
 for(const value of ['javascript:alert(1)','data:text/html,<script>alert(1)</script>','//evil.test','/admin','not a url','file:///etc/passwd','vbscript:msgbox(1)']) assert.equal(safeWebUrl(value),'');
 assert.equal(safeWebUrl('https://example.com/path'),'https://example.com/path');
 assert.equal(safeWebUrl('http://localhost:3000'),'http://localhost:3000/');
});
