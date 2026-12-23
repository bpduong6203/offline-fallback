import {meritWallet} from '../xi-dach/merit-wallet.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {handleMeritRequest} from '../src/mebi-merit-api.js';
import {localMerit} from '../scripts/local-merit.mjs';
import {settle,Table} from '../bau-cua/engine.js';
import {bankApi} from '../src/bank-api.js';

test('Bầu Cua returns the stake only once per matched face',()=>{
  const bets=[50,10,0,0,0,0];
  assert.equal(settle(bets,[2,3,4]).net,-60);
  assert.equal(settle(bets,[0,3,4]).net,40);
  assert.equal(settle(bets,[0,0,1]).net,110);
  assert.equal(settle(bets,[0,0,0]).net,140);
  assert.equal(settle([10,10,10,0,0,0],[0,0,0]).payout,40);
});


async function setup(t){
  const env=localMerit();
  t.after(()=>env.close());
  Object.assign(env,{localBank:true,MEBI_BANK_ENABLED:'1'});
  const wallet=meritWallet(env);
  let time=1000,saved,table;
  const peers=[];
  for(let i=0;i<2;i++){
    const id=crypto.randomUUID();
    const headers={'Content-Type':'application/json',Cookie:'mebi_merit_id='+id};
    const base='https://game.mebidev.site';
    await handleMeritRequest(new Request(base+'/api/merit',{method:'POST',headers,
      body:JSON.stringify({delta:1000,legacyImport:true})}),env);
    if(!i)assert.equal((await bankApi(new Request(base+'/api/bank/overview',{headers}),env)).status,200);
    peers.push({id,send(m){if(m.error)this.error=m.error;else this.view=m;}});
  }
  const restart=()=>table=new Table({wallet,peers:()=>peers,state:saved,now:()=>time,
    save:async s=>{saved=structuredClone(s);}});
  restart();
  return {wallet,peers,table,restart,advance:async()=>{time=table.state.deadline;await table.tick();}};
}
test('shared round locks one stake per wallet and clears without history',async t=>{
  const {table,peers:[a,b],wallet,advance,restart}=await setup(t);
  const id=table.state.id,bets=[50,0,0,0,0,0];
  await Promise.all([table.bet(a,{id,bets}),table.bet(a,{id,bets}),table.bet(b,{id,bets:[0,20,0,0,0,0]})]);
  assert.equal(await wallet.get(a.id),950);
  assert.equal(await wallet.get(b.id),980);
  assert.equal(a.view.deadline,21000);
  assert.deepEqual(a.view.totals,[50,20,0,0,0,0]);
  assert.equal(JSON.stringify(a.view).includes(b.id),false);
  await advance();
  assert.equal(a.view.phase,'shake');
  assert.equal(a.view.dice,undefined);
  await table.bet(a,{id,bets});
  assert.match(a.error,/đóng cược/);
  restart();
  await advance();
  assert.deepEqual(a.view.dice,b.view.dice);
  for(const p of [a,b])assert.equal(await wallet.get(p.id),1000+settle(p.view.bets,p.view.dice).net);
  await advance();
  assert.notEqual(a.view.id,id);
  assert.equal(a.view.dice,undefined);
  assert.equal(a.view.bets,null);
  assert.equal(a.view.count,0);
});

test('invalid, stale and unaffordable bets never start the timer',async t=>{
  const {table,peers:[a],wallet}=await setup(t);
  const id=table.state.id;
  for(const bets of [[],[0,0,0,0,0,0],[-10,20,0,0,0,0],[1,9,0,0,0,0],[10000,10,0,0,0,0],['10',0,0,0,0,0],[1010,0,0,0,0,0]]){
    await table.bet(a,{id,bets});
    assert.ok(a.error);
  }
  await table.bet(a,{id:'old',bets:[10,0,0,0,0,0]});
  assert.equal(table.state.deadline,0);
  assert.equal(await wallet.get(a.id),1000);
});

test('lost debit and payout replies recover even after disconnect without duplicate transfers',async t=>{
  const {table,peers,wallet,advance,restart}=await setup(t);
  const [a]=peers;
  const change=wallet.change;
  let lose=true;
  wallet.change=async(...args)=>{
    const balance=await change(...args);
    if(lose){lose=false;throw Error('lost');}
    return balance;
  };
  const bets=[10,10,10,10,10,10];
  await assert.rejects(table.bet(a,{id:table.state.id,bets}),/lost/);
  peers.length=0;
  const resumed=restart();
  await resumed.tick();
  assert.equal(await wallet.get(a.id),940);
  await advance();
  const expected=1000+settle(bets,resumed.state.dice).net;
  lose=true;
  await assert.rejects(advance(),/lost/);
  restart();
  await advance();
  assert.equal(await wallet.get(a.id),expected);
});

test('room alarms settle the current game and remove its dice and stakes when nobody is connected',async t=>{
  const {BauCuaRoom}=await import('../bau-cua/room.js');
  const env=localMerit();
  t.after(()=>env.close());
  const id=crypto.randomUUID(),storage={
    async get(key){return this[key];},async put(key,value){this[key]=structuredClone(value);},
    async setAlarm(time){this.alarm=time;},async deleteAlarm(){this.alarm=null;}
  };
  const ctx={storage,getWebSockets:()=>[],blockConcurrencyWhile(fn){this.ready=fn();}};
  await meritWallet(env).change(id,100,'test:seed');
  let room=new BauCuaRoom(ctx,env);
  await ctx.ready;
  const bets=[10,0,0,0,0,0];
  await room.webSocketMessage({deserializeAttachment:()=>id},JSON.stringify({id:storage.current.id,bets}));
  assert.equal(await meritWallet(env).get(id),90);
  for(const phase of ['shake','result','bet']){
    assert.ok(storage.alarm);
    storage.current.deadline=Date.now()-1;
    room=new BauCuaRoom(ctx,env);
    await ctx.ready;
    await room.alarm();
    assert.equal(storage.current.phase,phase);
    if(phase==='result')assert.equal(await meritWallet(env).get(id),100+settle(bets,storage.current.dice).net);
  }
  assert.equal(storage.alarm,null);
  assert.equal(storage.current.dice,undefined);
  assert.deepEqual(storage.current.players,[]);
});
