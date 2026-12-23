import {policy,advance,customer,overview,totals,pay,lend,transferQuote,preview,points,dateVN,check,BankError} from './bank-engine.js';
import {quote,validStake} from '../mebi-battleship/rules.js';
import {fishingTransaction} from '../mebi-fishing/service.js';
import {dailySchema} from './daily-schema.js';
export const HUB='mebi-bank:v1';
const tables=['merit_balance','merit_debt','merit_transactions','merit_reward_cooldowns','merit_fortune','daily_receipts','daily_calendar','tea_save','tea_archives','naval_inventory','naval_receipts'];
const tablePattern=new RegExp('\\b('+tables.join('|')+')\\b','g');
const one=(sql,q,...args)=>sql.exec(q,...args).toArray()[0];
const parse=row=>row?JSON.parse(row.data):null;
const money=n=>Number.isSafeInteger(n)&&n>=0;
const stamp=()=>crypto.randomUUID();
const reply=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
export function failure(error){
 return error instanceof BankError?reply({error:error.message},409):reply({error:'Chưa thể xử lý. Hãy thử lại với cùng mã giao dịch.'},503);
}
// The SQL templates come only from the existing profile modules. Values stay bound.
// Only wallets enrolled in the bank are moved. The old DB stays frozen for audit.
function scoped(storage,id){
 check(/^[0-9a-f]{32}$/.test(id),'Mã ví không hợp lệ.');
 const name='w'+id+'_';
 return {sql:{exec:(query,...args)=>storage.sql.exec(query.replace(tablePattern,name+'$1'),...args)},
  transactionSync:fn=>storage.transactionSync(fn)};
}
function init(sql,local){
 sql.exec(`CREATE TABLE IF NOT EXISTS bank_users(id TEXT PRIMARY KEY, source TEXT UNIQUE, alias TEXT, data TEXT);
 CREATE TABLE IF NOT EXISTS bank_state(id INTEGER PRIMARY KEY,data TEXT);
 CREATE TABLE IF NOT EXISTS bank_log(ref TEXT PRIMARY KEY,owner TEXT,kind TEXT,at INTEGER,data TEXT);
 CREATE INDEX IF NOT EXISTS bank_history ON bank_log(owner,at);
 CREATE TABLE IF NOT EXISTS bank_borrowed_stakes(owner TEXT,seat TEXT,amount INTEGER,PRIMARY KEY(owner,seat));
 CREATE TABLE IF NOT EXISTS bank_escrow(owner TEXT,seat TEXT,unverified INTEGER,PRIMARY KEY(owner,seat));
 CREATE TABLE IF NOT EXISTS bank_requests(owner TEXT,key TEXT,input TEXT,result TEXT,PRIMARY KEY(owner,key));`);
 if(!one(sql,'SELECT id FROM bank_state')){
  const fund={policy,open:local===true,cash:policy.capital,pending:0,outstanding:0,collected:0,burned:0,fees:0};
  saveFund(sql,fund);
  log(sql,'fund','CAPITAL',Date.now(),policy.capital,0,policy.capital,{source:'Vốn khởi tạo Mebi Games'});
 }
}
function log(sql,owner,kind,at,amount,before,after,detail={}){
 const ref=detail.ref||stamp();
 const record={ref,owner,kind,at,amount,before,after,status:'SUCCESS',...detail};
 sql.exec('INSERT INTO bank_log VALUES (?,?,?,?,?)',ref,owner,kind,at,JSON.stringify(record));
 return record;
}
const fundOf=sql=>parse(one(sql,'SELECT data FROM bank_state WHERE id=1'));
function saveFund(sql,f){
 check(money(f.cash)&&money(f.outstanding),'Quỹ không hợp lệ.');
 const data=JSON.stringify(f),stored=one(sql,'SELECT data FROM bank_state WHERE id=1');
 if(!stored)sql.exec('INSERT INTO bank_state VALUES(1,?)',data);
 else if(stored.data!==data)sql.exec('UPDATE bank_state SET data=? WHERE id=1',data);
}
function read(sql,id){return parse(one(sql,'SELECT data FROM bank_users WHERE id=?',id))}
function save(sql,a,f){
 for(const e of a.events)log(sql,a.id,'SCORE',e.at,e.delta,e.score-e.delta,e.score,{...e,ref:a.id+':'+e.ref});
 a.events=[];
 const alias=a.name.toLowerCase(),data=JSON.stringify(a);
 const stored=one(sql,'SELECT alias,data FROM bank_users WHERE id=?',a.id);
 if(stored&&(stored.alias!==alias||stored.data!==data))
  sql.exec('UPDATE bank_users SET alias=?,data=? WHERE id=?',alias,data,a.id);
 const db=scoped({sql},a.id).sql;
 const principal=totals(a).principal;
 const debt=one(db,'SELECT debt FROM merit_debt WHERE id=1');
 if(debt&&debt.debt!==principal)db.exec('UPDATE merit_debt SET debt=? WHERE id=1',principal);
 saveFund(sql,f);
}
const balance=(sql,id)=>one(scoped({sql},id).sql,'SELECT balance FROM merit_balance WHERE id=1').balance;
function setBalance(sql,id,value){
 check(money(value),'Số dư không hợp lệ.');
 scoped({sql},id).sql.exec('UPDATE merit_balance SET balance=?,legacy_imported=1 WHERE id=1',value);
}
function accrue(sql,a,f,now){
 const bal=balance(sql,a.id);
 advance(a,now,(kind,amt,at,info)=>{log(sql,a.id,kind,at,amt,bal,bal,{contract:a.loan.id,...info});},f.policy);
}
function settle(sql,a,f,value,now,kind,meta={}){
 const before=balance(sql,a.id),cash=f.cash,contract=a.loan?.id,waive=kind==='WAIVE';
 const detail=pay(a,f,value,before,now,waive),after=waive?before:before-value;
 setBalance(sql,a.id,after);
 const row=log(sql,a.id,kind,now,value,before,after,{...meta,contract,...detail});
 log(sql,'fund',kind,now,f.cash-cash,cash,f.cash,{contract,reference:row.ref,burned:detail.burned,waived:waive?value:0});
 return row;
}
// Called inside the same transaction as the game's own unique receipt.
export function gameChange(profile,delta,source,income=0,week=null,reference='',returned=null){
 if(!profile.bank)return;
 const {sql,id}=profile.bank,a=read(sql,id),f=fundOf(sql),now=Date.now();
 accrue(sql,a,f,now);
 const after=balance(sql,id),before=after-delta;
 const {restricted:loanBefore,unknown:unknownBefore}=a;
 if(delta<0){
  // Spending consumes verified funds first. Unknown recredits never unlock transfers.
  a.restricted=Math.min(a.restricted,after);
  a.unknown=Math.min(a.unknown,after-a.restricted);
 }else if(source==='IMPORT'||source==='UNVERIFIED')a.unknown+=delta;
 if(/^(xidach|baucua):/.test(reference)){
  const [,kind,seat,oldBet]=reference.split(':');
  if(seat&&oldBet){
   // Only the previously reserved stake can be refunded, never the winnings.
   const held=one(sql,'SELECT unverified FROM bank_escrow WHERE owner=? AND seat=?',id,seat);
   const prior=Number(oldBet);
   let unverified=prior?(held?.unverified??prior):0;
   let borrowed=prior?(one(sql,'SELECT amount FROM bank_borrowed_stakes WHERE owner=? AND seat=?',id,seat)?.amount??0):0;
   if(kind==='bet'){
    borrowed+=loanBefore-a.restricted;
    unverified+=unknownBefore-a.unknown;
   }else{
    // Restore the loan portion of the stake, excluding net winnings.
    const stake=delta-income;
    const loanRefund=Math.min(stake,borrowed);
    a.restricted+=loanRefund;borrowed-=loanRefund;
    const restored=Math.min(stake-loanRefund,unverified);
    a.unknown+=restored;unverified-=restored;
   }
   // Bầu Cua pays all winning faces in one transfer. Lost stakes are no longer held.
   if(kind==='settle')borrowed=0;
   if(borrowed)sql.exec('INSERT OR REPLACE INTO bank_borrowed_stakes VALUES(?,?,?)',id,seat,borrowed);
   else sql.exec('DELETE FROM bank_borrowed_stakes WHERE owner=? AND seat=?',id,seat);
   if(kind==='bet'||(kind==='refund'&&prior>delta))sql.exec('INSERT OR REPLACE INTO bank_escrow VALUES(?,?,?)',id,seat,unverified);
   else sql.exec('DELETE FROM bank_escrow WHERE owner=? AND seat=?',id,seat);
  }
 }
 if(returned){
  a.restricted+=returned.restricted;
  a.unknown+=returned.unknown;
 }
 const record=log(sql,id,source,now,delta,before,after,{reference});
 if(week)awardWeek(sql,a,f,week,now);
 const amount=Math.min(totals(a).debt,Math.floor(income*a.auto/100));
 if(amount)settle(sql,a,f,amount,now,'AUTO',{reference:record.ref});
 a.revision++;
 save(sql,a,f);
}
function awardWeek(sql,a,f,cycle,now){
 const ref='week:'+cycle;
 if(!one(sql,'SELECT ref FROM bank_log WHERE ref=?',a.id+':'+ref)){
  points(a,f.policy.week,'Điểm danh đủ 7 ngày',now,ref);
 }
}
export function checkWeek(profile,cycle){
 if(!profile.bank)return;
 const {sql,id}=profile.bank;
 profile.ctx.storage.transactionSync(()=>{
  const a=read(sql,id),f=fundOf(sql);
  awardWeek(sql,a,f,cycle,Date.now());
  save(sql,a,f);
 });
}
export function restricted(profile){
 return profile.bank?read(profile.bank.sql,profile.bank.id).restricted:0;
}
function history(sql,id,input){
 const limit=30,offset=Number(input.offset)||0,params=[id];
 let where='owner=?';
 if(input.kind){where+=' AND kind=?';params.push(input.kind);}
 if(input.date){
  const start=Date.parse(input.date+'T00:00:00+07:00');
  check(Number.isFinite(start),'Ngày không hợp lệ.');
  where+=' AND at>=? AND at<?';params.push(start,start+86400000);
 }
 if(input.status&&input.status!=='SUCCESS')return [];
 return sql.exec('SELECT data FROM bank_log WHERE '+where+' ORDER BY at DESC,rowid DESC LIMIT ? OFFSET ?',...params,limit,offset).toArray().map(parse);
}
function perform(sql,id,path,b,now){
 const a=read(sql,id),f=fundOf(sql);
 check(a,'Ví chưa được kích hoạt.');
 accrue(sql,a,f,now);
 const bal=balance(sql,id);
 const view=()=>overview(a,f,balance(sql,id),now);
 if(path==='overview'){
  save(sql,a,f);
  return {...view(),recent:history(sql,id,{}).slice(0,5)};
 }
 if(path==='transactions'||path==='credit-score'){
  save(sql,a,f);
  return {rows:history(sql,id,path==='credit-score'?{...b,kind:'SCORE'}:b)};
 }
 if(path==='recipients'){
  const name=String(b.q||'').trim().toLowerCase();
  check(name.length>=2,'Nhập tên hoặc ID.');
  return {rows:sql.exec('SELECT data FROM bank_users WHERE (id=? OR alias=?) AND id<>? LIMIT 15',name,name,id).toArray().map(parse).map(x=>({id:x.id,name:x.name}))};
 }
 if(path==='auto-repayment'){
  check([0,10,25,50,75,100].includes(b.rate)&&(!b.rate||a.loan),'Tỷ lệ không hợp lệ hoặc chưa có nợ.');
  log(sql,id,'SETTINGS',now,0,bal,bal,{rate:b.rate,previous:a.auto});a.auto=b.rate;
 }else if(path==='name'){
  check(typeof b.name==='string'&&/^[\p{L}\p{M}0-9 ._-]{2,32}$/u.test(b.name.trim()),'Tên cần 2–32 ký tự.');
  a.name=b.name.trim();
 }else{
  const [kind,mode]=path.split('/');
  check(['loans','repayments','transfers'].includes(kind),'Thao tác không hợp lệ.');
  const to=kind==='transfers'?read(sql,String(b.to)):null;
  if(!mode)check(Number.isSafeInteger(b.at)&&b.at<=now&&now-b.at<120000,'Vui lòng xem lại giao dịch.');
  const amount=b.amount,info=preview(kind,a,f,bal,amount,mode?now:b.at,to);
  if(mode==='preview'){
   save(sql,a,f);
   return {...info,at:now};
  }
  check(Number.isSafeInteger(b.at)&&b.at<=now&&now-b.at<120000&&info.quote===b.quote,'Dữ liệu đã thay đổi. Hãy xem lại trước khi xác nhận.');
  let receipt;
  if(kind==='loans'){
   const ref=stamp(),cash=f.cash;
   lend(a,f,amount,now,ref);
   setBalance(sql,id,bal+amount);
   receipt=log(sql,id,'LOAN',now,amount,bal,bal+amount,{ref,contract:a.loan.id,version:a.loan.policy.version,due:a.loan.due});
   log(sql,'fund','LOAN',now,-amount,cash,f.cash,{contract:a.loan.id,reference:ref});
  }else if(kind==='repayments')receipt=settle(sql,a,f,amount,now,'PAYMENT');
  else{
   const {fee,total}=transferQuote(a,f,bal,amount,to,now);
   check(typeof b.memo==='string'&&b.memo.length<=200,'Nội dung tối đa 200 ký tự.');
   const other=balance(sql,to.id);
   setBalance(sql,id,bal-total);setBalance(sql,to.id,other+amount);
   a.sent=(a.day===dateVN(now)?a.sent:0)+amount;a.day=dateVN(now);f.fees+=fee;
   const fields={from:id,sender:a.name,to:to.id,recipient:to.name,memo:b.memo,fee};
   receipt=log(sql,id,'SEND',now,amount,bal,bal-total,fields);
   log(sql,to.id,'RECEIVE',now,amount,other,other+amount,{...fields,reference:receipt.ref});
   log(sql,'fund','FEE',now,fee,f.cash,f.cash,{reference:receipt.ref});
   to.revision++;save(sql,to,f);
  }
  a.revision++;save(sql,a,f);
  return {receipt,overview:{...view(),recent:history(sql,id,{}).slice(0,5)}};
 }
 a.revision++;save(sql,a,f);
 return view();
}
function once(sql,owner,b,path,fn){
 check(typeof b.key==='string'&&/^[a-zA-Z0-9-]{16,80}$/.test(b.key),'Thiếu mã giao dịch.');
 const input=JSON.stringify([path,b]);
 const previous=one(sql,'SELECT input,result FROM bank_requests WHERE owner=? AND key=?',owner,b.key);
 if(previous){
  check(previous.input===input,'Mã đã dùng cho giao dịch khác.');
  return JSON.parse(previous.result);
 }
 const result=fn();
 sql.exec('INSERT INTO bank_requests VALUES (?,?,?,?)',owner,b.key,input,JSON.stringify(result));
 return result;
}
function admin(sql,path,b,actor,now){
 const f=fundOf(sql);
 if(path==='admin'){
  const list=sql.exec('SELECT data FROM bank_users').toArray().map(parse).map(a=>{
   accrue(sql,a,f,now);save(sql,a,f);return overview(a,f,balance(sql,a.id),now);
  });
  return {fund:f,list,unpaid:sumInterest(list),rows:history(sql,b.owner||'fund',b),actor:actor.name,permissions:actor.permissions};
 }
 const role={'admin/policy':'policy','admin/fund':'fund','admin/waive':'waive'}[path];
 check(role&&actor.permissions.includes(role),'Không đủ quyền.');
 check(typeof b.reason==='string'&&b.reason.trim().length>=5&&b.reason.length<=300,'Cần lý do từ 5 đến 300 ký tự.');
 const audit={actor:actor.name,reason:b.reason,reference:b.reference||''};
 if(role==='waive'){
  const a=read(sql,b.owner);
  check(a,'Không tìm thấy hợp đồng.');
  accrue(sql,a,f,now);
  check(a.loan?.id===b.contract,'Hợp đồng đã thay đổi.');
  const before=totals(a);
  const receipt=settle(sql,a,f,b.amount,now,'WAIVE',{...audit,debtBefore:before});
  a.revision++;save(sql,a,f);return {receipt};
 }
 const old=structuredClone(f);
 if(role==='fund'){
  check(Number.isSafeInteger(b.amount)&&b.amount!==0&&money(f.cash+b.amount),'Số tiền không hợp lệ.');
  f.cash+=b.amount;
 }else{
  const p=f.policy;
  for(const k of ['reserve','ceiling','term','grace','burn','early','onTime','monthly','clean','week','late','defaultPenalty','minSend','maxSend','daily','fee']){
   if(b[k]===undefined)continue;
   check(money(b[k])&&b[k]<=100000000,'Giá trị chính sách không hợp lệ.');
   p[k]=b[k];
  }
  check(p.term>0&&p.term<=365&&p.grace<=365&&p.burn<=100&&p.fee<=100&&p.minSend>=1&&p.minSend<=p.maxSend&&p.maxSend<=p.daily,'Kiểm tra lại chính sách.');
  if(b.limits!==undefined){
   check(Array.isArray(b.limits)&&b.limits.length===p.tiers.length&&b.limits.every(n=>money(n)&&n<=10000&&n%100===0),'Hạn mức theo điểm không hợp lệ.');
   p.tiers=p.tiers.map(([min,,label],i)=>[min,b.limits[i],label]);
  }
  if(b.pending!==undefined){
   check(money(b.pending),'Gốc chờ chuyển không hợp lệ.');
   f.pending=b.pending;
  }
  p.version++;
  p.scoring=b.scoring===true;p.transfers=b.transfers===true;f.open=b.open===true;
 }
 saveFund(sql,f);
 return {receipt:log(sql,'fund',role==='fund'?'ADJUST':'POLICY',now,f.cash-old.cash,old.cash,f.cash,{...audit,old,new:f})};
}
const sumInterest=rows=>rows.reduce((n,r)=>n+r.interest,0);
export function snapshot(sql){
 const data={};
 for(const table of tables){
  try{data[table]=sql.exec('SELECT * FROM '+table).toArray();}
  catch(e){if(!String(e).includes('no such table'))throw e;}
 }
 return data;
}
function importWallet(storage,source,data,Profile,now){
 const sql=storage.sql,found=one(sql,'SELECT id FROM bank_users WHERE source=?',source);
 if(found)return found.id;
 const id=stamp().replaceAll('-',''),db=scoped(storage,id);
 // A legacy anomaly must remain payable even if it exceeds today's lending limit.
 db.sql.exec('CREATE TABLE IF NOT EXISTS merit_debt (id INTEGER PRIMARY KEY CHECK (id=1),debt INTEGER NOT NULL CHECK(debt>=0))');
 new Profile({storage:db});
 db.sql.exec(`CREATE TABLE IF NOT EXISTS tea_save (id INTEGER PRIMARY KEY,data TEXT NOT NULL,backup TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS tea_archives (id TEXT PRIMARY KEY,economy INTEGER NOT NULL,data TEXT NOT NULL);
 ${dailySchema}`);
 for(const table of tables){
  for(const row of data[table]||[]){
   const keys=Object.keys(row);
   check(keys.every(k=>/^[a-zA-Z_]+$/.test(k)),'Cột dữ liệu không hợp lệ.');
   db.sql.exec('INSERT OR REPLACE INTO '+table+' ('+keys.join(',')+') VALUES ('+keys.map(()=>'?').join(',')+')',...Object.values(row));
  }
 }
 const a=customer(id,now),f=fundOf(sql),bal=balance(sql,id),debt=data.merit_debt[0].debt;
 check(money(debt)&&money(bal)&&bal===data.merit_balance[0].balance,'Đối soát thất bại.');
 a.restricted=Math.min(debt,bal);a.unknown=bal-a.restricted;
 if(debt){
  lend(a,f,debt,now,'legacy:'+id,true);
  f.pending=Math.max(0,(f.pending||0)-debt);
 }
 sql.exec('INSERT INTO bank_users VALUES(?,?,?,?)',id,source,'',JSON.stringify(a));
 save(sql,a,f);
 const counts=Object.fromEntries(tables.map(table=>[table,data[table]?.length||0]));
 for(const table of tables)check(one(db.sql,'SELECT COUNT(*) AS n FROM '+table).n===counts[table],'Số bản ghi không khớp.');
 const audit={sourceId:id,counts,debt,legacyInterest:totals(a).interest,source:'Xì Dách',cash:f.cash};
 log(sql,id,'MIGRATION',now,0,bal,bal,audit);
 log(sql,'fund','MIGRATION',now,0,f.cash,f.cash,audit);
 return id;
}
// Internal hub commands only. Both seats, the pot and the commission share one SQL transaction.
function navalWager(sql,b,now){
 sql.exec('CREATE TABLE IF NOT EXISTS bank_naval_pots (id TEXT PRIMARY KEY,data TEXT)');
 const {key,action}=b;
 const pot=parse(one(sql,'SELECT data FROM bank_naval_pots WHERE id=?',key));
 const store=value=>sql.exec('INSERT OR REPLACE INTO bank_naval_pots VALUES(?,?)',key,JSON.stringify(value));
 if(action==='hold'){
  check(!pot&&validStake(b.stake)&&b.sources.length===2&&b.sources[0]!==b.sources[1],'Cược không hợp lệ.');
  const seats=b.sources.map(source=>{
   const id=one(sql,'SELECT id FROM bank_users WHERE source=?',source)?.id;
   check(id,'Chưa đồng bộ ví.');
   const before=balance(sql,id),a=read(sql,id);
   check(before>=b.stake,'Một trong hai ví không đủ Công Đức để cược.');
   setBalance(sql,id,before-b.stake);
   gameChange({bank:{sql,id}},-b.stake,'BET',0,null,'naval:bet:'+key);
   const after=read(sql,id);
   return {id,restricted:a.restricted-after.restricted,unknown:a.unknown-after.unknown};
  });
  store({stake:b.stake,seats});
  return {ok:true};
 }
 const winner=b.winner;
 check(action==='close'&&[null,0,1].includes(winner),'Kết quả không hợp lệ.');
 if(!pot){
  // A cancelled reservation may arrive before a delayed hold. Never reopen its key.
  check(winner===null,'Không tìm thấy tiền cược.');
  store({winner,net:[0,0]});
  return {net:[0,0]};
 }
 if(pot.net){
  check(pot.winner===winner,'Kết quả đã được chốt.');
  return {net:pot.net};
 }
 const {fee,prize}=quote(pot.stake);
 const refund=winner===null;
 const net=pot.seats.map((seat,i)=>{
  if(!refund&&i!==winner)return 0;
  const id=seat.id,before=balance(sql,id),amount=refund?pot.stake:prize;
  const income=amount-pot.stake;
  setBalance(sql,id,before+amount);
  // Restore the original stake's transfer restrictions. Never auto-repay from principal.
  const other=pot.seats[1-i];
  const returned={restricted:seat.restricted,unknown:seat.unknown+Math.min(income,other.unknown+other.restricted)};
  gameChange({bank:{sql,id}},amount,refund?'REFUND':'GAME',income,null,
   (refund?'naval:refund:':'naval:win:')+key,returned);
  return balance(sql,id)-before;
 });
 if(!refund){
  const f=fundOf(sql),before=f.cash;
  f.cash+=fee;
  f.fees+=fee;
  saveFund(sql,f);
  log(sql,'fund','FEE',now,fee,before,f.cash,{reference:'naval:fee:'+key});
 }
 store({...pot,winner,net});
 return {net};
}
export async function hub(profile,request,Profile){
 const {storage}=profile.ctx,sql=storage.sql;
 const {source,importData,path,body,method,actor}=await request.json();
 const now=Date.now();
 storage.transactionSync(()=>init(sql,profile.env?.localBank));
 if(profile.ctx.storage.setAlarm && !await storage.getAlarm())await storage.setAlarm(now+3600000);
 if(path==='naval-wager')return reply(storage.transactionSync(()=>navalWager(sql,body,now)));
 if(actor){
  check(actor.permissions.includes('view'),'Không đủ quyền xem.');
  return reply(storage.transactionSync(()=>path==='admin'?admin(sql,path,body,actor,now):once(sql,'admin:'+actor.name,body,path,()=>admin(sql,path,body,actor,now))));
 }
 if(importData){
  const id=storage.transactionSync(()=>importWallet(storage,source,importData,Profile,now));
  return reply({id});
 }
 const id=one(sql,'SELECT id FROM bank_users WHERE source=?',source)?.id;
 check(id,'Chưa đồng bộ ví.');
 if(path==='/bank/fishing'){
  const wallet={
   balance:owner=>balance(sql,owner),
   change(owner,delta,kind,ref){
    const before=balance(sql,owner);
    check(before+delta>=0,'Không đủ Công Đức.');
    scoped(storage,owner).sql.exec('INSERT INTO merit_transactions(transaction_id,delta) VALUES(?,?)',ref,delta);
    setBalance(sql,owner,before+delta);
    gameChange({bank:{sql,id:owner}},delta,kind,Math.max(0,delta),null,ref);
    return balance(sql,owner)-before;
   }
  };
  return reply(fishingTransaction(storage,id,body,Date.now(),wallet,profile.fishingPresence??=new Map()));
 }
 if(path.startsWith('/bank/')){
  const action=path.slice(6);
  const run=()=>perform(sql,id,action,body,now);
  return reply(storage.transactionSync(()=>method==='GET'||action.endsWith('/preview')?run():once(sql,id,body,action,run)));
 }
 const scopedProfile=new Profile({storage:scoped(storage,id)});
 scopedProfile.bank={sql,id};
 return scopedProfile.fetch(new Request('https://merit.internal'+path,{method,...(method==='POST'?{body}: {})}));
}
export async function tickBank(storage){
 await storage.setAlarm(Date.now()+3600000);
 const sql=storage.sql,now=Date.now();
 for(const {id} of sql.exec('SELECT id FROM bank_users').toArray()){
  storage.transactionSync(()=>{
   const f=fundOf(sql),a=read(sql,id);
   accrue(sql,a,f,now);save(sql,a,f);
  });
 }
}
export function dispatch(env,data){
 return env.MERIT.get(env.MERIT.idFromName(HUB)).fetch(new Request('https://merit.internal/hub',{method:'POST',body:JSON.stringify(data)}));
}
export async function routeProfile(profile,request,legacy){
 const path=new URL(request.url).pathname;
 if(!profile.env?.MERIT)return legacy();
 const {storage}=profile.ctx,sql=storage.sql,env=profile.env;
 const locked=async()=>{
  const source=profile.ctx.id.toString();
  const marker=one(sql,'SELECT state FROM bank_route WHERE id=1');
  if(!marker&&!path.startsWith('/bank/')){
   if(env.MEBI_BANK_ENABLED!=='1'||!one(sql,'SELECT debt FROM merit_debt WHERE id=1').debt)return legacy();
  }
  if(marker?.state!=='active'){
   const importData=snapshot(sql);
   sql.exec("INSERT OR REPLACE INTO bank_route VALUES(1,'pending')");
   const imported=await dispatch(env,{source,importData});
   if(!imported.ok)return imported;
   sql.exec("UPDATE bank_route SET state='active' WHERE id=1");
  }
  const body=path.startsWith('/bank/')?await request.json():request.method==='POST'?await request.text():null;
  return dispatch(env,{source,path,body,method:path.startsWith('/bank/')?request.headers.get('X-Bank-Method'):request.method});
 };
 return profile.ctx.blockConcurrencyWhile(locked);
}
