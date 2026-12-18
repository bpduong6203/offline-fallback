export const DAY=86400000;
export const policy={
 version:1,capital:1000000,reserve:200000,ceiling:800000,term:7,grace:7,burn:80,
 scoring:false,tiers:[[0,0,'Rất thấp'],[200,1000,'Thấp'],[400,3000,'Trung bình'],[600,5000,'Tốt'],[750,8000,'Rất tốt'],[900,10000,'Xuất sắc']],
 early:30,onTime:20,monthly:60,clean:10,week:5,late:10,defaultPenalty:50,
 minSend:10,maxSend:5000,daily:20000,fee:2,transfers:false
};
export const dateVN=ms=>new Date(ms+7*3600000).toISOString().slice(0,10);
export const check=(ok,message)=>{if(!ok)throw new BankError(message)};
export class BankError extends Error{}
export const sum=(items,key)=>items.reduce((s,item)=>s+item[key],0);
export function customer(id,now){
 return {id,name:'',score:500,cleanFrom:now,auto:0,loan:null,restricted:0,unknown:0,sent:0,day:'',events:[],paidMonth:'',earned:0,revision:0};
}
export function points(a,value,reason,at,ref){
 const old=a.score;
 a.score=Math.max(0,Math.min(1000,old+value));
 if(old!==a.score)a.events.push({ref,at,reason,delta:a.score-old,score:a.score});
}
export function totals(a){
 const parts=a.loan?.parts||[],principal=sum(parts,'principal'),interest=sum(parts,'interest');
 return {principal,interest,debt:principal+interest};
}
export function status(a,now){
 const l=a.loan;
 if(!l)return a.paid?'PAID_OFF':'NO_LOAN';
 if(l.legacy)return 'REVIEW';
 if(now>l.due+l.policy.grace*DAY)return 'DEFAULTED';
 if(now>=l.due)return 'OVERDUE';
 return l.due-now<=DAY?'DUE_SOON':'ACTIVE';
}
export function advance(a,now,emit=(...args)=>{},current=policy){
 const l=a.loan,p=l?.policy||current;
 const cleanUntil=l?.legacy?a.cleanFrom:l?Math.min(now,l.due):now;
 while(a.cleanFrom+30*DAY<=cleanUntil){
  a.cleanFrom+=30*DAY;
  points(a,p.clean,'30 ngày không quá hạn',a.cleanFrom,'clean:'+a.cleanFrom);
 }
 if(!l||l.legacy)return;
 for(;;){
  const part=l.parts.filter(x=>x.principal && x.charged<x.original && x.next<=now).sort((x,y)=>x.next-y.next)[0];
  if(!part)break;
  const tenths=part.principal+part.fraction;
  const amount=Math.min(Math.floor(tenths/10),part.original-part.charged);
  part.fraction=tenths%10;
  part.charged+=amount;
  part.interest+=amount;
  emit('INTEREST',amount,part.next,{ref:part.id+':'+(++part.period),principal:part.principal});
  part.next+=DAY;
 }
 const days=Math.floor((now-l.due)/DAY);
 while(l.lateDays<days && a.score>0){
  l.lateDays++;
  points(a,-p.late,'Quá hạn 24 giờ',l.due+l.lateDays*DAY,l.id+':late:'+l.lateDays);
 }
 l.lateDays=Math.max(days,l.lateDays);
 if(status(a,now)==='DEFAULTED'&&!l.defaulted){
  l.defaulted=true;
  points(a,-p.defaultPenalty,'Nợ quá hạn kéo dài',l.due+p.grace*DAY+1,l.id+':default');
 }
}
export function overview(a,f,balance,now){
 const t=totals(a),p=a.loan?.policy||f.policy;
 const [,cap,rank]=p.tiers.filter(([floor])=>a.score>=floor).at(-1);
 const limit=Math.min(10000,p.scoring?cap:10000);
 const remaining=Math.max(0,limit-t.principal);
 const state=status(a,now),allowed=['ACTIVE','DUE_SOON','NO_LOAN','PAID_OFF'].includes(state);
 const available=Math.min(remaining,f.cash-f.policy.reserve,f.policy.ceiling-f.outstanding-(f.pending||0));
 return {...t,id:a.id,name:a.name,score:a.score,rank,limit,remaining,state,balance,auto:a.auto,
  transferable:Math.max(0,balance-a.restricted-a.unknown),wagerable:balance,
  maxLoan:allowed&&f.open?Math.max(0,Math.floor(available/100)*100):0,
  maxPay:Math.min(balance,t.debt),contract:a.loan?.id,due:a.loan?.due,parts:a.loan?.parts||[],
  revision:a.revision,version:f.policy.version,scoring:p.scoring,transfers:f.policy.transfers,open:f.open};
}
export function lend(a,f,amount,now,id,legacy=false){
 if(!legacy)check(Number.isSafeInteger(amount)&&amount>=100&&amount%100===0&&amount<=overview(a,f,0,now).maxLoan,'Khoản vay vượt giới hạn hoặc quỹ chưa sẵn sàng.');
 if(!a.loan)a.loan={id,legacy,policy:structuredClone(f.policy),due:legacy?null:now+f.policy.term*DAY,parts:[],lateDays:0,collected:0,burned:0};
 const interest=legacy?Math.ceil(amount*4/10):0;
 a.loan.parts.push({id,at:now,next:legacy?null:now+DAY,original:amount,principal:amount,interest,charged:interest,fraction:0,period:0});
 if(!legacy){f.cash-=amount;a.restricted+=amount;}
 f.outstanding+=amount;
}
export function pay(a,f,amount,balance,now,waive=false){
 const l=a.loan;
 check(l&&Number.isSafeInteger(amount)&&amount>0&&amount<=totals(a).debt&&(waive||amount<=balance),'Số tiền trả không hợp lệ.');
 let rest=amount,interest=0;
 const allocations=[];
 for(const key of ['interest','principal'])for(const part of l.parts){
  const value=Math.min(rest,part[key]);
  if(!value)continue;
  part[key]-=value;rest-=value;
  if(key==='interest')interest+=value;
  allocations.push({part:part.id,key,value});
 }
 const principal=amount-interest,p=l.policy;
 f.outstanding-=principal;
 let burned=0;
 if(!waive){
  l.collected+=interest;
  burned=Math.floor(l.collected*p.burn/100)-l.burned;
  l.burned+=burned;f.burned+=burned;f.collected+=interest;f.cash+=amount-burned;
  a.restricted=Math.max(0,a.restricted-principal);
  a.restricted=Math.min(a.restricted,balance-amount);
  a.unknown=Math.min(a.unknown,balance-amount-a.restricted);
 }
 let closed=null;
 if(!totals(a).debt){
  // While overdue, advance() caps clean-day credit at the due date.
  // Restart the clean period once when the overdue contract closes.
  if(!l.legacy&&now>=l.due)a.cleanFrom=now;
  if(!waive&&!l.legacy&&now<=l.due&&!l.waived){
   const month=dateVN(now).slice(0,7);
   if(a.paidMonth!==month){a.paidMonth=month;a.earned=0;}
   const bonus=Math.max(0,Math.min(p.monthly-a.earned,now<l.due?p.early:p.onTime));
   a.earned+=bonus;
   points(a,bonus,'Tất toán đúng hoặc trước hạn',now,l.id+':paid');
  }
  a.auto=0;a.paid=true;a.loan=null;closed=l;
 }
 if(waive)l.waived=true;
 return {principal,interest,burned,allocations,closed};
}
export function transferQuote(a,f,balance,amount,to,now){
 const p=f.policy;
 check(p.transfers,'Chuyển khoản chưa được bật.');
 check(to&&to.id!==a.id,'Người nhận không hợp lệ.');
 check(Number.isSafeInteger(amount)&&amount>=p.minSend&&amount<=p.maxSend,'Ngoài hạn mức giao dịch.');
 const fee=Math.max(1,Math.ceil(amount*p.fee/100)),total=amount+fee;
 check(total<=balance-a.restricted-a.unknown,'Không đủ Công Đức được phép chuyển.');
 check((a.day===dateVN(now)?a.sent:0)+amount<=p.daily,'Vượt hạn mức ngày.');
 return {fee,total,to:to.id,name:to.name};
}
export function preview(kind,a,f,balance,amount,now,to){
 const before=overview(a,f,balance,now);
 const copy=structuredClone(a),fund=structuredClone(f);
 let details;
 if(kind==='loans'){
  lend(copy,fund,amount,now,'preview');
  const parts=copy.loan.parts;
  const projections=[1,3,7].map(days=>{advance(copy,now+days*DAY);return totals(copy).debt});
  details={projections,due:copy.loan.due,next:now+DAY,cap:before.debt+amount*2+before.parts.reduce((n,x)=>n+x.original-x.charged,0),after:balance+amount};
 }else if(kind==='repayments'){
  const {interest,principal}=pay(copy,fund,amount,balance,now);
  details={interest,principal,after:balance-amount,remaining:totals(copy).debt};
 }else details={...transferQuote(a,f,balance,amount,to,now)};
 return {amount,details,quote:JSON.stringify([kind,a.id,a.revision,balance,before.debt,before.version,amount,details])};
}
