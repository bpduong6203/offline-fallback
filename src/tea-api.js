import {getMeritIdentity} from './mebi-merit-api.js';
import {requireGameLogin} from './auth.js';
function failure(status,error,headers={}){
 return Response.json({error},{status,headers:{...headers,'Cache-Control':'no-store'}});
}
export async function handleTeaRequest(request,env){
 try{return await serveTea(request,env);}
 catch{return failure(503,'Không thể kết nối với tiệm trà. Vui lòng thử lại sau.');}
}
async function serveTea(request,env){
 if(!['GET','POST'].includes(request.method))return failure(405,'Phương thức không được hỗ trợ.',{Allow:'GET, POST'});
 if(!(await requireGameLogin(request,env)))return failure(401,'Vui lòng đăng nhập lại để chơi Mebi Trà.');
 if(!env?.MERIT)return failure(503,'Ví công đức chưa sẵn sàng.');
 const url=new URL(request.url),origin=request.headers.get('Origin');
 if(origin&&origin!==url.origin)return failure(403,'Nguồn yêu cầu không hợp lệ.');
 let raw;if(request.method==='POST'){if(!request.headers.get('Content-Type')?.startsWith('application/json'))return failure(415,'Định dạng dữ liệu không hợp lệ.');raw=await request.text();if(raw.length>4096)return failure(413,'Dữ liệu gửi lên quá lớn.');}
 const identity=await getMeritIdentity(request,env);
 const response=await env.MERIT.get(env.MERIT.idFromName(identity.id)).fetch(new Request('https://merit.internal/tea',{method:request.method,...(raw===undefined?{}:{body:raw,headers:{'Content-Type':'application/json'}})}));
 if(!response.ok && !response.headers.get('Content-Type')?.includes('application/json'))
   return failure(response.status,'Không thể xử lý yêu cầu. Vui lòng thử lại.');
 const headers=new Headers(response.headers);headers.set('Cache-Control','no-store');if(identity.cookie)headers.append('Set-Cookie',identity.cookie);
 return new Response(response.body,{status:response.status,headers});
}
