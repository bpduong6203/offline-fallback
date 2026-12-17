import test from 'node:test';
import {timingSafeEqual} from 'node:crypto';
import assert from 'node:assert/strict';
import {localMerit} from '../scripts/local-merit.mjs';
import {handleAuthRequest} from '../src/auth.js';
import {handleDaily,calendar,dailyWallet} from '../src/daily-login.js';
import {dailyClient} from '../src/daily-client.js';

const start=Date.parse('2026-12-31T23:59:00+07:00'),day=86400000;
test('VN midnight, missed bonus, day eight and interruption',async t=>{
 const env=localMerit();t.after(()=>env.close());
 const storage=env.MERIT.get('calendar').ctx.storage;
 const visit=now=>calendar(storage,'check-in','wallet',now).json();
 assert.equal((await visit(start)).rows.length,1);
 assert.equal((await visit(start)).rows.length,1);
 const next=await visit(start+120000);
 assert.equal(next.rows.length,2);
 assert.equal(next.businessDate,'2027-01-01');
 for(let i=2;i<7;i++)await visit(start+i*day);
 const eighth=await visit(start+7*day);
 assert.equal(eighth.rows[0].day,1);
 assert.equal(eighth.rows[0].streak,8);
 assert.equal(eighth.stats.totalCompletedCycles,1);
 assert.equal(storage.sql.exec('SELECT * FROM daily_calendar WHERE day=7').toArray()[0].wallet,null);
 const reset=await visit(start+9*day);
 assert.equal(reset.rows[0].streak,1);
 assert.equal(reset.stats.longestStreak,8);
 assert.equal(reset.stats.totalLoginDays,9);
});
test('rollback when second ledger insert fails',t=>{
 const env=localMerit();t.after(()=>env.close());
 const p=env.MERIT.get('wallet'),sql=p.ctx.storage.sql;
 sql.exec("CREATE TRIGGER reject_bonus BEFORE INSERT ON merit_transactions WHEN NEW.delta=100 BEGIN SELECT RAISE(ABORT,'offline'); END");
 const input={account:'A',row:{date:'2026-12-31',cycle:'test',day:7,amount:40,bonus:100},credit:true};
 assert.throws(()=>dailyWallet(p,input,start),/offline/);
 assert.equal(p.balanceData().balance,0);
 assert.equal(sql.exec('SELECT * FROM merit_transactions').toArray().length,0);
 sql.exec('DROP TRIGGER reject_bonus');
 assert.equal(dailyWallet(p,input,start).status,200);
 assert.equal(p.balanceData().balance,140);
});
test('signed sessions, distinct wallets, retries and concurrent claims',async t=>{
 new Function(dailyClient);
 if(!crypto.subtle.timingSafeEqual){
  crypto.subtle.timingSafeEqual=timingSafeEqual;
  t.after(()=>delete crypto.subtle.timingSafeEqual);
 }
 const env={...localMerit(),HOME_SESSION_SECRET:'test',HOME_LOGIN_USERNAME:'test',HOME_LOGIN_PASSWORD:'secret'};
 t.after(()=>env.close());
 let now=start;
 t.mock.method(Date,'now',()=>now);
 const base='https://example.org/api/';
 const login=async()=>{
  const r=await handleAuthRequest(new Request(base+'auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:env.HOME_LOGIN_USERNAME,password:'secret'})}),env);
  return r.headers.get('Set-Cookie').split(';')[0];
 };
 async function api(action,cookie=''){
  const r=await handleDaily(new Request(base+'daily-login/'+action,{method:action==='status'?'GET':'POST',headers:{Cookie:cookie}}),env);
  return {...await r.json(),cookie:r.headers.get('Set-Cookie')?.split(';')[0]};
 }
 assert.equal((await api('claim')).code,'UNAUTHORIZED');
 const session=await login();
 assert.equal((await api('status',session)).currentCycleDay,0);
 const a=(await api('check-in',session)).cookie,b=(await api('check-in',session)).cookie;
 for(const [i,amount] of [10,10,10,20,20,20,140].entries()){
  now=start+i*day;
  const auth=await login(),cookie=auth+'; '+a;
  assert.equal((await api('check-in',cookie)).totalClaimable,amount);
  const results=await Promise.all(Array.from({length:12},()=>api('claim',cookie)));
  assert.equal(results.filter(r=>r.success).length,1);
  assert.equal(results.find(r=>r.success).totalReward,amount);
  if(i===0){
   const second=auth+'; '+b;
   const before=await api('status',second);
   assert.equal(before.canClaim,true);
   assert.notEqual(before.userId,(await api('status',cookie)).userId);
   assert.equal((await api('claim',second)).balanceAfter,10);
   assert.equal((await api('claim',second)).code,'ALREADY_CLAIMED');
  }
  if(i===2){
   const second=auth+'; '+b;
   assert.equal((await api('check-in',second)).currentStreak,1);
   assert.equal((await api('claim',second)).balanceAfter,20);
  }
  assert.equal((await api('status',cookie)).claimedToday,true);
 }
 const status=await api('status',await login()+'; '+a);
 assert.equal(status.balance,230);
 assert.equal(status.bonusClaimed,true);
 now+=day;
 const cookie=await login()+'; '+a;
 assert.equal((await api('claim',cookie)).code,'REWARD_EXPIRED');
 assert.equal((await api('check-in',cookie)).currentStreak,8);
 now+=day;
 assert.equal((await api('check-in',await login()+'; '+a)).rewards[0].status,'MISSED');
 env.HOME_LOGIN_USERNAME='other';
 assert.equal((await api('check-in',await login()+'; '+a)).currentStreak,9);
});

test('legacy receipts remain claimed and calendars stay isolated across Bank enrollment',async t=>{
 const env=localMerit();t.after(()=>env.close());
 t.mock.method(Date,'now',()=>start);
 const a=env.MERIT.get('wallet-a'),b=env.MERIT.get('wallet-b');
 const row={date:'2026-12-31',cycle:'old',day:3,amount:10,bonus:0};
 dailyWallet(a,{account:'shared',row,credit:true},start);
 const visit=async p=>{
  const r=await p.fetch(new Request('https://merit.internal/calendar',{method:'POST',
   body:JSON.stringify({action:'check-in',wallet:p.ctx.id})}));
  assert.equal(r.status,200);
  return r.json();
 };
 assert.equal((await visit(a)).rows[0].claimed,1);
 assert.equal((await dailyWallet(a,{account:'wallet-a',row,credit:true},start).json()).success,undefined);
 assert.equal(a.balanceData().balance,10);
 for(const p of [a,b]){
  const r=await p.fetch(new Request('https://merit.internal/bank/overview',{method:'POST',body:'{}',headers:{'X-Bank-Method':'GET'}}));
  assert.equal(r.status,200);
 }
 assert.equal((await visit(a)).rows[0].claimed,1);
 assert.equal((await visit(b)).rows[0].claimed,0);
 assert.notEqual((await visit(a)).rows[0].cycle,(await visit(b)).rows[0].cycle);
});
