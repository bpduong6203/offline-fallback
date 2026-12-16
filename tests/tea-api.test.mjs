import test from 'node:test';
import assert from 'node:assert/strict';
import {handleTeaRequest} from '../src/tea-api.js';
import {createTeaRequest} from '../tea-shop/api.js';

for(const method of ['GET','POST']){
 test(method+' returns JSON and redirects once without retry on 401',async()=>{
  const response=await handleTeaRequest(new Request('https://local/api/tea-shop',{method}),{HOME_SESSION_SECRET:'test'});
  assert.equal(response.status,401);
  assert.match((await response.clone().json()).error,/đăng nhập lại/);
  for(const reply of [response,new Response('Login required',{status:401})]){
   let calls=0, redirects=0;
   const request=createTeaRequest(()=>redirects++,async(_,options)=>{
    calls++;
    assert.equal(options.method??'GET',method);
    return reply;
   });
   assert.equal(await request(method==='POST'?'{}':undefined),null);
   assert.equal(await request(),null);
   assert.equal(calls,1);
   assert.equal(redirects,1);
  }
 });
}

test('invalid responses and network failures show Vietnamese messages',async()=>{
 const request=createTeaRequest(()=>{},async()=>new Response('<html>'));
 await assert.rejects(request(),/Không đọc được/);
 let calls=0;
 const offline=createTeaRequest(()=>{},async()=>{calls++;throw Error('Failed to fetch');});
 await assert.rejects(offline('{}'),/kiểm tra mạng/);
 assert.equal(calls,3);
});
