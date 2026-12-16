// Dry run against exported profile snapshots only. Never connects to a Worker.
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {localMerit} from './local-merit.mjs';
import {dispatch} from '../src/bank-store.js';

export async function reconcile(records){
 const env=localMerit(),seen=new Set(),rows=[];
 try{
  for(const {source,data} of records){
   if(typeof source!=='string'||!source||seen.has(source))throw Error('Thiếu hoặc trùng mã hồ sơ.');
   seen.add(source);
   for(let pass=0;pass<2;pass++){
    const result=await dispatch(env,{source,importData:data});
    if(!result.ok)throw Error('Không đối soát được hồ sơ thứ '+seen.size);
   }
   const response=await dispatch(env,{source,path:'/bank/overview',method:'GET',body:{}});
   const after=await response.json();
   const balance=data.merit_balance[0].balance,principal=data.merit_debt[0].debt;
   if(!response.ok||after.balance!==balance||after.principal!==principal||after.interest!==Math.ceil(principal*4/10)){
    throw Error('Sai số dư hoặc nợ ở hồ sơ thứ '+seen.size);
   }
   rows.push({index:seen.size,balance,principal,estimatedLegacyInterest:after.interest,
    needsReview:principal>0,entries:data.merit_transactions.length});
  }
  const r=await dispatch(env,{actor:{name:'dry-run',permissions:['view']},path:'admin',body:{}});
  const {fund,list}=await r.json();
  if(list.length!==seen.size||fund.cash!==fund.policy.capital||fund.outstanding!==rows.reduce((sum,r)=>sum+r.principal,0)){
   throw Error('Sai số lượng ví, quỹ hoặc tổng gốc.');
  }
  return {wallets:rows.length,cash:fund.cash,outstanding:fund.outstanding,rows};
 }finally{env.close();}
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const records=JSON.parse(await readFile(process.argv[2],'utf8'));
 process.stdout.write(JSON.stringify(await reconcile(records),null,2)+'\n');
}
