import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {localMerit} from '../scripts/local-merit.mjs';
import {bankApi} from '../src/bank-api.js';
import {HUB,tickBank} from '../src/bank-store.js';
import {policy,customer,advance,lend,pay,overview,totals,DAY,transferQuote,status} from '../src/bank-engine.js';
import {meritWallet} from '../xi-dach/merit-wallet.js';
import {reconcile} from '../scripts/bank-reconcile.mjs';
import {snapshot} from '../src/bank-store.js';
const start=Date.parse('2026-12-31T23:59:00+07:00');
const fund=()=>({cash:1000000,outstanding:0,collected:0,burned:0,open:true,policy:structuredClone(policy)});
const key=()=>crypto.randomUUID();
test('24h periods, cap, replay, payment waterfall and fund burn',()=>{
 const a=customer('a',start),f=fund(),events=[];
 lend(a,f,10000,start,key());
 for(const [days,expected] of [[1/1440,10000],[1,11000],[7,17000],[10,20000],[11,20000],[11,20000]]){
  advance(a,start+days*DAY,(...args)=>events.push(args));
  assert.equal(totals(a).debt,expected);
 }
 assert.equal(events.length,10);
 assert.equal(status(a,start+14*DAY),'OVERDUE');
 advance(a,start+14*DAY+1);
 assert.equal(status(a,start+14*DAY+1),'DEFAULTED');
 const score=a.score;advance(a,start+14*DAY+1);assert.equal(a.score,score);
 const b=customer('b',start),g=fund();lend(b,g,10000,start,key());
 advance(b,start+2*DAY);
 const r=pay(b,g,5000,12000,start+2*DAY);
 assert.equal(r.interest,2000);assert.equal(r.principal,3000);
 advance(b,start+3*DAY);assert.equal(totals(b).interest,700);
 const c=customer('c',start),h=fund();
 lend(c,h,10000,start,key());advance(c,start+2*DAY);
 for(const value of [1,1,1998,10000])pay(c,h,value,12000,start+2*DAY);
 assert.equal(h.cash,1000400);assert.equal(h.burned,1600);
});
test('tranches, fractional interest, policy snapshot, early payoff and reserve',()=>{
 const a=customer('a',start),f=fund();
 lend(a,f,6000,start,key());lend(a,f,4000,start+DAY/2,key());
 f.policy.term=12;advance(a,start+DAY);assert.equal(totals(a).interest,600);
 advance(a,start+1.5*DAY);assert.equal(totals(a).interest,1000);
 assert.equal(a.loan.due,start+7*DAY);
 const b=customer('b',start),g=fund();
 lend(b,g,100,start,key());pay(b,g,87,100,start);
 advance(b,start+4*DAY);assert.equal(totals(b).interest,5);
 const c=customer('c',start);lend(c,g,100,start,key());c.auto=25;
 pay(c,g,100,100,start+1);assert.equal(c.auto,0);assert.equal(c.score,530);
 g.cash=g.policy.reserve;
 assert.throws(()=>lend(c,g,100,start+2,key()));
 assert.equal(overview(c,g,0,start).maxLoan,0);
});
test('transfer caps, restricted funds and fees',()=>{
 const a=customer('a',start),f=fund(),b=customer('b',start);
 f.policy.transfers=true;lend(a,f,1000,start,key());
 assert.throws(()=>transferQuote(a,f,1000,10,b,start));
 assert.throws(()=>transferQuote(a,f,10000,10,a,start));
 assert.equal(transferQuote(a,f,2020,1000,b,start).fee,20);
 a.day='2026-12-31';a.sent=19999;
 assert.throws(()=>transferQuote(a,f,3000,10,b,start));
 assert.equal(transferQuote(a,f,3000,10,b,start+60000).fee,1);
});
function setup(t){
 const env=localMerit();t.after(()=>env.close());
 const token=key();
 env.localBank=true;env.MEBI_BANK_ENABLED='1';
 env.MEBI_BANK_ADMINS=JSON.stringify([{name:'operator',permissions:['view','policy','fund','waive'],hash:createHash('sha256').update(token).digest('hex')}]);
 function wallet(id=key()){
  const call=async(path,body,auth=false)=>{
   const headers={'Content-Type':'application/json',Cookie:'mebi_merit_id='+id};
   if(auth)headers.Authorization='Bearer '+token;
   const method=body?['admin/policy','auto-repayment','name'].includes(path)?'PUT':'POST':'GET';
   const res=await bankApi(new Request('https://example.test/api/bank/'+path,{method,headers,body:JSON.stringify(body)}),env);
   const data=await res.json();
   if(!res.ok)throw Error(data.error);
   return data;
  };
  const quote=async(path,amount,extra={})=>{
   const input={amount,...extra},q=await call(path+'/preview',input);
   return {...input,at:q.at,quote:q.quote,key:key()};
  };
  const game=async(path,body)=>{
   const r=await env.MERIT.get(id).fetch(new Request('https://internal/'+path,{method:body?'POST':'GET',body:JSON.stringify(body)}));
   return r.json();
  };
  return {id,call,quote,game};
 }
 return {env,wallet};
}
test('bank reads and hourly accrual skip unchanged rows but persist due interest once',async t=>{
 const {env,wallet}=setup(t),a=wallet();
 let now=start;
 t.mock.method(Date,'now',()=>now);
 await a.call('overview');
 const storage=env.MERIT.get(HUB).ctx.storage;
 storage.getAlarm=async()=>now+3600000;
 storage.setAlarm=async()=>{};
 const sql=storage.sql,exec=sql.exec;
 let writeCalls=0;
 sql.exec=(query,...args)=>{
  if(/^(INSERT|UPDATE|DELETE)\b/i.test(query))writeCalls++;
  return exec(query,...args);
 };
 const changes=()=>storage.sql.exec('SELECT total_changes() AS n').toArray()[0].n;
 const baseline=changes();
 await a.call('overview');
 await a.call('transactions');
 await a.call('credit-score');
 await tickBank(storage);
 assert.equal(changes(),baseline);
 assert.equal(writeCalls,0);
 await a.call('loans',await a.quote('loans',1000));
 now+=DAY;
 const due=(await a.call('overview')).debt;
 assert.equal(due,1100);
 const accrued=changes();
 await a.call('overview');
 await tickBank(storage);
 assert.equal(changes(),accrued);
 const interest=storage.sql.exec("SELECT COUNT(*) AS n FROM bank_log WHERE kind='INTEREST'").toArray()[0].n;
 assert.equal(interest,1);
 now+=7*DAY;
 await a.call('overview');
 const overdue=changes();
 now+=3600000;
 await a.call('overview');
 await tickBank(storage);
 assert.equal(changes(),overdue);
});

test('the clean period restarts at full overdue repayment',()=>{
 const a=customer('a',start),f=fund();
 lend(a,f,1000,start,key());
 const now=start+20*DAY;
 advance(a,now);
 pay(a,f,totals(a).debt,5000,now);
 assert.equal(a.cleanFrom,now);
 const score=a.score;
 advance(a,now+30*DAY-1);
 assert.equal(a.score,score);
 advance(a,now+30*DAY);
 assert.equal(a.score,score+f.policy.clean);
});
test('migration is idempotent; preserves balance and blocks legacy writes',async t=>{
 const {env,wallet}=setup(t),a=wallet(),p=env.MERIT.get(a.id);
 p.ctx.storage.sql.exec('UPDATE merit_debt SET debt=100; UPDATE merit_balance SET balance=55');
 for(let i=0;i<2;i++){
  const s=await a.call('overview');
  assert.equal(s.balance,55);assert.equal(s.debt,140);assert.equal(s.maxLoan,0);
  assert.equal((await a.call('admin',undefined,true)).fund.outstanding,100);
 }
 assert.ok((await a.game('balance',{action:'borrow',requestId:key()})).error);
 await a.call('repayments',await a.quote('repayments',50));
 assert.equal((await a.game('balance')).balance,5);
});
test('two concurrent 6000 draws, duplicate retries, rollback and betting restriction',async t=>{
 const {wallet,env}=setup(t),a=wallet(),s=await a.call('overview');
 const q=await a.quote('loans',6000);
 const results=await Promise.allSettled([a.call('loans',q),a.call('loans',{...q,key:key()})]);
 assert.equal(results.filter(x=>x.status==='fulfilled').length,1);
 const completed=results.find(x=>x.status==='fulfilled').value;
 if(results[0].status==='fulfilled')assert.equal((await a.call('loans',q)).receipt.ref,completed.receipt.ref);
 assert.equal((await a.game('balance')).balance,6000);
 const m=meritWallet(env),seat=key();
 assert.equal(await m.change(a.id,-10,'xidach:bet:'+seat+':0:'+key()),5990);
 assert.equal(await m.change(a.id,10,'xidach:refund:'+seat+':10:'+key()),6000);
 assert.equal((await a.call('overview')).transferable,0);
 const sql=env.MERIT.get(HUB).ctx.storage.sql;
 sql.exec("CREATE TRIGGER fail_ledger BEFORE INSERT ON bank_log WHEN NEW.kind='PAYMENT' BEGIN SELECT RAISE(ABORT,'stop'); END");
 const repay=await a.quote('repayments',6000);
 await assert.rejects(a.call('repayments',repay));
 assert.equal((await a.call('overview')).debt,6000);
 assert.equal((await a.call('admin',undefined,true)).fund.cash,994000);
 sql.exec('DROP TRIGGER fail_ledger');
 await a.call('repayments',repay);
 assert.equal((await a.call('overview')).balance,s.balance);
});
test('legacy debt 89 leaves all 31 playable but refunds cannot unlock transfers',async t=>{
 const {env,wallet}=setup(t),a=wallet(),m=meritWallet(env),seat=key();
 env.MERIT.get(a.id).ctx.storage.sql.exec('UPDATE merit_debt SET debt=89; UPDATE merit_balance SET balance=31');
 assert.equal((await a.call('overview')).wagerable,31);
 assert.equal(await m.get(a.id),31);
 const change=(amount,kind,previous)=>m.change(a.id,amount,['xidach',kind,seat,previous,key()].join(':'));
 await assert.rejects(change(-40,'bet',0));
 assert.equal(await change(-30,'bet',0),1);
 assert.equal(await change(10,'refund',30),11);
 assert.equal(await change(20,'refund',20),31);
 assert.equal((await a.call('overview')).transferable,0);
 await change(-10,'bet',0);
 assert.equal(await change(20,'win',10),41);
 const s=await a.call('overview');
 assert.equal(s.transferable,10);
 assert.equal(s.principal,89);
});
test('automatic repayment on a unique daily claim and CMS-controlled transfers',async t=>{
 const {wallet}=setup(t),a=wallet(),b=wallet();
 const receiver=await b.call('overview');
 await a.call('overview');
 await assert.rejects(a.call('admin'));
 await a.call('admin/policy',{key:key(),reason:'test policy',open:true,transfers:true},true);
 await a.call('loans',await a.quote('loans',100));
 await a.call('repayments',await a.quote('repayments',88));
 await a.call('auto-repayment',{key:key(),rate:25});
 const row={date:new Date(Date.now()+25200000).toISOString().slice(0,10),day:7,cycle:key(),amount:40,bonus:100};
 for(let i=0;i<2;i++)await a.game('daily-wallet',{account:'me',row,credit:true});
 const s=await a.call('overview');
 assert.equal(s.balance,140);assert.equal(s.debt,0);assert.equal(s.auto,0);
 const q=await a.quote('transfers',100,{to:receiver.id,memo:'test'});
 await Promise.all([a.call('transfers',q),a.call('transfers',q)]);
 assert.equal((await a.call('overview')).balance,38);
 assert.equal((await b.game('balance')).balance,100);
 assert.equal((await b.game('tea')).balance,100);
});
test('dry run imports two copies without changing the origin or funding the debt twice',async t=>{
 const {env,wallet}=setup(t),records=[];
 for(const debt of [0,99,10000]){
  const source=wallet().id,sql=env.MERIT.get(source).ctx.storage.sql;
  sql.exec('UPDATE merit_debt SET debt=? WHERE id=1',debt);
  sql.exec('UPDATE merit_balance SET balance=321');
  records.push({source,data:snapshot(sql)});
 }
 const anomaly=structuredClone(records[0]);
 anomaly.source=key();
 anomaly.data.merit_debt[0].debt=12000;
 records.push(anomaly);
 const report=await reconcile(records);
 assert.equal(report.outstanding,22099);
 assert.equal(report.cash,1000000);
 assert.equal(report.rows[1].estimatedLegacyInterest,40);
 await assert.rejects(reconcile([...records,records[0]]));
});
test('refund provenance, weekly event deduplication and admin permissions',async t=>{
 const {env,wallet}=setup(t),a=wallet(),seat=key();
 await a.call('overview');
 const row={date:new Date(Date.now()+25200000).toISOString().slice(0,10),day:7,cycle:key(),amount:40,bonus:100};
 await a.game('daily-week',{cycle:row.cycle});
 await a.game('daily-week',{cycle:row.cycle});
 await a.game('daily-wallet',{account:'me',row,credit:true});
 assert.equal((await a.call('overview')).score,505);
 const m=meritWallet(env);
 await m.change(a.id,-100,'xidach:bet:'+seat+':0:'+key());
 await m.change(a.id,100,'xidach:refund:'+seat+':100:'+key());
 assert.equal((await a.call('overview')).transferable,140);
 await a.call('loans',await a.quote('loans',500));
 const s=await a.call('overview');
 const body={owner:s.id,contract:s.contract,amount:50,key:key(),reason:'đối soát'};
 await assert.rejects(a.call('admin/waive',body));
 await a.call('admin/waive',body,true);
 assert.equal((await a.call('overview')).debt,450);
 assert.equal((await a.call('admin',undefined,true)).fund.outstanding,450);
});
