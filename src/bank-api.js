import {getMeritIdentity} from './mebi-merit-api.js';
import {dispatch,failure} from './bank-store.js';
import {bankPage} from './bank-page.js';

const methods={
 overview:'GET',transactions:'GET','credit-score':'GET',recipients:'GET',name:'PUT','auto-repayment':'PUT',
 admin:'GET','admin/policy':'PUT','admin/waive':'POST','admin/fund':'POST'
};
for(const kind of ['loans','repayments','transfers']){
 methods[kind]='POST';methods[kind+'/preview']='POST';
}
const headers={'Cache-Control':'no-store'};
const error=(status,message)=>Response.json({error:message},{status,headers});
async function authenticate(env,request){
 const key=request.headers.get('Authorization')||'';
 if(!key.startsWith('Bearer ')||key.length<31)return;
 const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key.slice(7)));
 const hex=Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('');
 return JSON.parse(env.MEBI_BANK_ADMINS||'[]').find(x=>x.hash===hex);
}
export async function bankApi(request,env){
 const url=new URL(request.url),path=url.pathname.replace(/\/$/,'');
 if(['/mebi-bank','/mebi-bank/admin'].includes(path)){
  return new Response(request.method==='HEAD'?null:bankPage,{headers:{...headers,'Content-Type':'text/html;charset=utf-8',
   'Content-Security-Policy':"default-src 'self'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src 'self' data: blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"}});
 }
 const action=path.slice('/api/bank/'.length);
 if(!Object.hasOwn(methods,action)||request.method!==methods[action])return error(405,'Thao tác không được hỗ trợ.');
 if(request.headers.has('Origin')&&request.headers.get('Origin')!==url.origin)return error(403,'Nguồn yêu cầu không hợp lệ.');
 if(!env?.MERIT)return error(503,'Ví chưa sẵn sàng.');
 if(env.MEBI_BANK_ENABLED!=='1')return error(503,'Ngân hàng đang đối soát dữ liệu. Vui lòng quay lại sau.');
 try{
  let body=Object.fromEntries(url.searchParams);
  if(request.method!=='GET'){
   if(!request.headers.get('Content-Type')?.startsWith('application/json'))return error(415,'Cần dữ liệu JSON.');
   const text=await request.text();
   if(text.length>4096)return error(413,'Dữ liệu quá lớn.');
   try{body=JSON.parse(text);}catch{return error(400,'Dữ liệu không hợp lệ.');}
   if(!body||typeof body!=='object'||Array.isArray(body))return error(400,'Dữ liệu không hợp lệ.');
  }
  if(action.startsWith('admin')){
   const actor=await authenticate(env,request);
   if(!actor)return error(403,'Không có quyền quản trị.');
   return dispatch(env,{path:action,body,actor:{name:actor.name,permissions:actor.permissions}});
  }
  const {id,cookie}=await getMeritIdentity(request,env);
  if(cookie&&action!=='overview')return error(409,'Vui lòng tải lại tổng quan để xác định ví.');
  if(action.startsWith('transfers')&&!env.HOME_SESSION_SECRET&&!env.localBank)return error(403,'Chưa cấu hình chữ ký ví.');
  const response=await env.MERIT.get(env.MERIT.idFromName(id)).fetch(new Request('https://merit.internal/bank/'+action,{
   method:request.method==='GET'?'POST':request.method,body:JSON.stringify(body),
   headers:{'X-Bank-Method':request.method}
  }));
  const out=new Headers(response.headers);
  if(cookie)out.set('Set-Cookie',cookie);
  return new Response(response.body,{status:response.status,headers:out});
 }catch(e){return failure(e);}
}
