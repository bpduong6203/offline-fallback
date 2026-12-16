import {gameChange} from './bank-store.js';
import {requireGameLogin} from './auth.js';
import {getMeritIdentity} from './mebi-merit-api.js';

export const config={amounts:[10,10,10,20,20,20,40],bonus:100,version:1,offset:7*3600000};
const dayMs=86400000;
const dateOf=ms=>new Date(ms+config.offset).toISOString().slice(0,10);
const errors={
 UNAUTHORIZED:'Vui lòng đăng nhập để nhận thưởng.',
 ALREADY_CLAIMED:'Bạn đã nhận thưởng hôm nay rồi!',
 REWARD_NOT_AVAILABLE:'Phần thưởng chưa được mở khóa.',
 REWARD_EXPIRED:'Phần thưởng đã hết hạn.',
 INTERNAL_ERROR:'Chưa thể nhận thưởng lúc này. Vui lòng thử lại sau.'
};
const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
const fail=(code,status=409)=>json({code,error:errors[code]},status);

// One account object owns the calendar. A date can only ever target one wallet.
export function calendar(storage,action,wallet,now=Date.now()){
 const sql=storage.sql, date=dateOf(now), length=config.amounts.length;
 return storage.transactionSync(()=>{
  sql.exec(`CREATE TABLE IF NOT EXISTS daily_calendar (
    date TEXT PRIMARY KEY, cycle TEXT NOT NULL, day INTEGER NOT NULL, streak INTEGER NOT NULL,
    amount INTEGER NOT NULL, bonus INTEGER NOT NULL, version INTEGER NOT NULL,
    created INTEGER NOT NULL, wallet TEXT, UNIQUE(cycle, day))`);
  const last=sql.exec('SELECT * FROM daily_calendar ORDER BY date DESC LIMIT 1').toArray()[0];
  if(action==='check-in' && last?.date!==date){
   const consecutive=last?.date===dateOf(now-dayMs);
   const day=consecutive && last.day<length?last.day+1:1;
   sql.exec('INSERT INTO daily_calendar VALUES (?,?,?,?,?,?,?,?,NULL)',date,day===1?crypto.randomUUID():last.cycle,
    day,consecutive?last.streak+1:1,config.amounts[day-1],day===length?config.bonus:0,config.version,now);
  }
  if(action==='claim'){
   if(last?.date!==date)return fail(last?'REWARD_EXPIRED':'REWARD_NOT_AVAILABLE');
   sql.exec('UPDATE daily_calendar SET wallet=? WHERE date=? AND wallet IS NULL',wallet,date);
  }
  const stats=sql.exec('SELECT COUNT(*) totalLoginDays, MAX(streak) longestStreak, COUNT(CASE WHEN day=? THEN 1 END) totalCompletedCycles FROM daily_calendar',length).toArray()[0];
  const rows=sql.exec('SELECT * FROM daily_calendar WHERE cycle=(SELECT cycle FROM daily_calendar WHERE date=?) ORDER BY day',date).toArray();
  return json({rows,stats,businessDate:date,serverTime:new Date(now),nextResetAt:new Date(Date.parse(date)+dayMs-config.offset)});
 });
}

// The receipt is the authoritative CLAIMED flag, committed with both ledger entries.
export function dailyWallet(profile,{account,row,credit},now=Date.now()){
 const {sql}=profile.ctx.storage;
 return profile.ctx.storage.transactionSync(()=>{
  sql.exec(`CREATE TABLE IF NOT EXISTS daily_receipts (
   account TEXT, date TEXT, cycle TEXT, day INTEGER, balanceBefore INTEGER, balanceAfter INTEGER,
   claimedAt TEXT, PRIMARY KEY(account,date), UNIQUE(account,cycle,day))`);
  const key='daily-login:'+account+':'+row.date;
  const receipt=sql.exec('SELECT claimedAt FROM daily_receipts WHERE account=? AND date=?',account,row.date).toArray()[0];
  if(receipt || !credit)return json({claimed:!!receipt});
  if(row.date!==dateOf(now))return fail('REWARD_EXPIRED');
  const balanceBefore=profile.balanceData().balance;
  const balanceAfter=balanceBefore+row.amount+row.bonus;
  if(!Number.isSafeInteger(balanceAfter))throw Error('Invalid balance');
  sql.exec('UPDATE merit_balance SET balance=? WHERE id=1',balanceAfter);
  for(const [type,amount] of [['DAILY_LOGIN_REWARD',row.amount],['DAILY_LOGIN_STREAK_BONUS',row.bonus]]){
   if(amount)sql.exec('INSERT INTO merit_transactions(transaction_id,delta) VALUES (?,?)',key+':'+type,amount);
  }
  sql.exec('INSERT INTO daily_receipts VALUES (?,?,?,?,?,?,?)',account,row.date,row.cycle,row.day,balanceBefore,balanceAfter,new Date(now).toISOString());
  gameChange(profile,row.amount+row.bonus,'DAILY',row.amount+row.bonus,row.bonus?row.cycle:null);
  return json({success:true,claimed:true,balanceBefore,balanceAfter:profile.balanceData().balance});
 });
}

export async function handleDaily(request,env){
 const url=new URL(request.url),action=url.pathname.slice('/api/daily-login/'.length);
 if(!['check-in','status','claim'].includes(action))return json({error:'Không tìm thấy.'},404);
 if(request.method!==(action==='status'?'GET':'POST'))return json({error:'Sai phương thức.'},405);
 const origin=request.headers.get('Origin');
 if(origin && origin!==url.origin)return fail('UNAUTHORIZED',403);
 try{
  if(!env.HOME_SESSION_SECRET || !env.HOME_LOGIN_USERNAME || !await requireGameLogin(request,env))return fail('UNAUTHORIZED',401);
  const {id,cookie}=await getMeritIdentity(request,env);
  if(cookie && action==='claim')return fail('REWARD_NOT_AVAILABLE');
  const calendarId=env.MERIT.idFromName('daily:'+env.HOME_LOGIN_USERNAME);
  const account=calendarId.toString();
  const send=(object,path,body)=>env.MERIT.get(object).fetch(new Request('https://merit.internal/'+path,{method:'POST',body:JSON.stringify(body)}));
  const result=await send(calendarId,'calendar',{action,wallet:id});
  if(!result.ok)return result;
  const {rows,stats,...time}=await result.json(),today=rows.at(-1);
  if(action==='check-in' && today.bonus && !cookie && env.MEBI_BANK_ENABLED==='1'){
   const week=await send(env.MERIT.idFromName(id),'daily-week',{cycle:today.cycle});
   if(!week.ok)return week;
  }
  if(action==='check-in' && request.headers.has('X-Daily-Background'))return json({...time,currentCycleDay:today.day});
  const wallet=(row,credit=false)=>send(env.MERIT.idFromName(row.wallet),'daily-wallet',{account,row,credit});
  async function hasReceipt(row){
   if(!row.wallet)return false;
   const response=await wallet(row);
   if(!response.ok)throw Error('Receipt unavailable');
   return (await response.json()).claimed;
  }
  if(action==='claim'){
   if(today.wallet!==id){
    if(await hasReceipt(today))return fail('ALREADY_CLAIMED');
    return json({error:'Hãy thử lại trên thiết bị đã yêu cầu nhận quà.'},409);
   }
   const response=await wallet(today,true);
   if(!response.ok)return response;
   const receipt=await response.json();
   if(!receipt.success)return fail('ALREADY_CLAIMED');
   return json({...receipt,cycleDay:today.day,currentStreak:today.streak,dailyReward:today.amount,streakBonus:today.bonus,
    totalReward:today.amount+today.bonus,cycleCompleted:!!today.bonus,claimedToday:true,
    message:today.bonus?'Hoàn thành chuỗi điểm danh 7 ngày!':'Đã nhận thưởng hôm nay!'});
  }
  const rewards=await Promise.all(config.amounts.map(async(amount,i)=>{
   const row=rows[i];
   let status='LOCKED';
   if(row){
    const claimed=await hasReceipt(row);
    status=claimed?'CLAIMED':row===today?'AVAILABLE':'MISSED';
   }
   return {day:i+1,amount:row?.amount??amount,status};
  }));
  const claimedToday=!!today && rewards[today.day-1].status==='CLAIMED';
  const canClaim=!!today && !claimedToday;
  let balance=0;
  if(!cookie){
   const profile=env.MERIT.get(env.MERIT.idFromName(id));
   const response=await profile.fetch(new Request('https://merit.internal/balance'));
   if(!response.ok)return fail('INTERNAL_ERROR',503);
   balance=(await response.json()).balance;
  }
  const response=json({balance,...time,...stats,userId:account,currentCycleDay:today?.day||0,currentStreak:today?.streak||0,
   longestStreak:stats.longestStreak||0,interrupted:today?.streak===1 && stats.totalLoginDays>1,
   canClaim,claimedToday,todayReward:today?.amount||0,streakBonus:today?.bonus||config.bonus,
   bonusUnlocked:!!today?.bonus,bonusClaimed:!!today?.bonus && claimedToday,
   totalClaimable:canClaim?today.amount+today.bonus:0,cycleTotalReward:rewards.reduce((sum,r)=>sum+r.amount,config.bonus),rewards});
  if(cookie && action==='check-in' && !request.headers.has('X-Daily-Background'))response.headers.set('Set-Cookie',cookie);
  return response;
 }catch{return fail('INTERNAL_ERROR',503);}
}
