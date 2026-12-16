export function createTeaRequest(onLoginRequired, fetcher=fetch){
 let redirecting=false;
 return async function request(body){
  const options={credentials:'same-origin'};
  if(body) Object.assign(options,{method:'POST',headers:{'Content-Type':'application/json'},body});
  for(let attempt=1;!redirecting;attempt++){
   let response;
   try{response=await fetcher('/api/tea-shop',options);}
   catch{
    if(body && attempt<3)continue;
    throw Error('Không thể kết nối với tiệm trà. Vui lòng kiểm tra mạng và thử lại.');
   }
   if(redirecting)return null;
   if(response.status===401){
    redirecting=true;
    onLoginRequired();
    return null;
   }
   const data=await response.json().catch(()=>null);
   if(!data || (response.ok ? !data.state : typeof data.error!=='string')){
    if(body && attempt<3)continue;
    throw Error('Không đọc được dữ liệu tiệm trà. Vui lòng tải lại trang.');
   }
   return {ok:response.ok,data};
  }
  return null;
 };
}
