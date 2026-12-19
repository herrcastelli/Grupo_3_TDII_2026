import test from 'node:test';
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {validSignature, approvedPayment} from './validation.js';

const secret='test-only-secret';
const signature=createHmac('sha256',secret).update('id:123;request-id:request;ts:1704908010;').digest('hex');
test('signed request accepted; altered IDs, request ID, secret and malformed signatures rejected',async()=>{
  const header=`ts=1704908010,v1=${signature}`;
  assert.equal(await validSignature('123','request',header,secret),true);
  for(const args of [['124','request',header,secret],['123','other',header,secret],['123','request',header,'wrong'],['123','request',header+',ts=1',secret],['123','request','ts=1,v1=bad',secret]]) {
    assert.equal(await validSignature(...args),false);
  }
});
test('only approved ARS payment for correct account, mode and reference qualifies',()=>{
  const payment={id:123,status:'approved',currency_id:'ARS',live_mode:false,collector_id:42,external_reference:'11111111-1111-1111-1111-111111111111',transaction_amount:30000,transaction_amount_refunded:0};
  assert.equal(approvedPayment(payment,'123',42,false),true);
  for(const change of [{id:124},{status:'pending'},{status:'rejected'},{currency_id:'USD'},{collector_id:99},{live_mode:true},{external_reference:'invalid'},{transaction_amount:0},{transaction_amount_refunded:1}]) {
    assert.equal(approvedPayment({...payment,...change},'123',42,false),false);
  }
});
