import {Table} from '../bau-cua/engine.js';
import {readFileSync} from 'node:fs';
import {localMerit} from './local-merit.mjs';
import {DatabaseSync} from 'node:sqlite';
import {Harbor,navalApi} from '../mebi-battleship/server.js';
import {buildBattleShip} from './build-battleship.mjs';
import {buildFishing} from './build-fishing.mjs';
import {fishingApi} from '../mebi-fishing/api.js';
import {bankApi} from '../src/bank-api.js';
import {handleTeaRequest} from '../src/tea-api.js';
import {MERIT_CLIENT_SCRIPT,handleMeritRequest,getMeritIdentity} from '../src/mebi-merit-api.js';
import {meritWallet} from '../xi-dach/merit-wallet.js';
import {WebSocketServer} from 'ws';
import {autoJoin,roomCode} from '../src/xi-dach-room.js';
import {XiDachService} from '../xi-dach/service.js';
import {buildBauCua} from './build-baucua.mjs';
import {buildXiDach} from './build-xidach.mjs';
export function localXiDach(){
  const merit=localMerit(),wallet=meritWallet(merit);
  const db=new DatabaseSync(':memory:');
  const harbor=new Harbor({
    sql:{exec(query,...args){const rows=db.prepare(query).all(...args);return {toArray:()=>rows};}},
    transactionSync(fn){db.exec('BEGIN');try{const result=fn();db.exec('COMMIT');return result;}catch(e){db.exec('ROLLBACK');throw e;}}
  },merit);
  const navalTimer=setInterval(()=>harbor.serial(()=>harbor.flush()).catch(console.error),500);
  const admins=process.env.MEBI_BANK_ADMINS??readFileSync(new URL('../wrangler.toml',import.meta.url),'utf8')
    .match(/^MEBI_BANK_ADMINS\s*=\s*'([^']+)'/m)?.[1];
  Object.assign(merit,{MEBI_BANK_ENABLED:'1',localBank:true,MEBI_BANK_ADMINS:admins});
  const rooms=new Map(),wss=new WebSocketServer({noServer:true,maxPayload:2048});
  const audience=new Set();
  const table=new Table({wallet,save:async()=>{},peers:()=>[...audience]});
  const bauTimer=setInterval(()=>{
    const s=table.state;
    if(s.pending || (s.deadline && s.deadline<=Date.now()))table.tick().catch(console.error);
  },200);
  let matchIndex=0,matchQueue=Promise.resolve();
  const timer=setInterval(()=>{for(const service of rooms.values())service.tick().catch(console.error);},100);
  return {
    async http(req,res){const path=req.url?.split('?')[0];
      if(path==='/__game/mebi-fishing/api'||path==='/__game/mebi-battleship/api'){
        let body='';for await(const chunk of req)body+=chunk;
        const api=path==='/__game/mebi-fishing/api'?fishingApi:navalApi;
        const result=await api(new Request('http://'+req.headers.host+req.url,{method:req.method,headers:req.headers,...(req.method==='POST'?{body}:{})}),merit,harbor);
        res.writeHead(result.status,Object.fromEntries(result.headers));res.end(await result.text());return true;
      }
      if(/^\/(?:__game\/)?mebi-(battleship|fishing)\/?$/.test(path)){
        const html=await (path.includes('fishing')?buildFishing():buildBattleShip());
        res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});res.end(html);return true;
      }
      if(path.startsWith('/api/bank/')||/^\/mebi-bank(?:\/admin)?\/?$/.test(path)){
        let body='';for await(const chunk of req)body+=chunk;
        const result=await bankApi(new Request('http://'+req.headers.host+req.url,{
          method:req.method,headers:req.headers,...(body?{body}:{})
        }),merit);
        res.writeHead(result.status,Object.fromEntries(result.headers));
        res.end(await result.text());return true;
      }
      if(path==='/api/tea-shop'){let body='';for await(const chunk of req)body+=chunk;const result=await handleTeaRequest(new Request('http://'+req.headers.host+req.url,{method:req.method,headers:req.headers,...(req.method==='POST'?{body}:{})}),merit);res.writeHead(result.status,Object.fromEntries(result.headers));res.end(await result.text());return true;}
      if(path==='/merit.js'){res.writeHead(200,{'Content-Type':'application/javascript'});res.end(MERIT_CLIENT_SCRIPT);return true;}
      if(['/bau-cua','/bau-cua/','/__game/bau-cua'].includes(path)){
        if(!['GET','HEAD'].includes(req.method)){res.writeHead(405);res.end();return true;}
        res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});
        res.end(req.method==='HEAD'?null:await buildBauCua());
        return true;
      }
      if(path==='/api/merit'||path==='/api/merit/reward'||path==='/api/merit/claim'){let body='';for await(const chunk of req)body+=chunk;const result=await handleMeritRequest(new Request('http://'+req.headers.host+req.url,{method:req.method,headers:req.headers,...(req.method==='POST'?{body}:{})}),merit);res.writeHead(result.status,Object.fromEntries(result.headers));res.end(await result.text());return true;}
if(path==='/__game/xi-dach/match'){
      if(req.method!=='POST'){res.writeHead(405);res.end();return true;}
      let body='';for await(const chunk of req)body+=chunk;
      const identity=await getMeritIdentity(new Request('http://'+req.headers.host+req.url,{headers:req.headers}),merit);
      const profile={...JSON.parse(body),meritId:identity.id};if(identity.cookie)res.setHeader('Set-Cookie',identity.cookie);
      const job=matchQueue.then(async()=>{for(;;){const code=roomCode(matchIndex);let service=rooms.get(code);if(!service){service=new XiDachService(code,{wallet});rooms.set(code,service);}const result=await service.serial(()=>autoJoin(service,profile));if(result.status===409){matchIndex++;continue;}res.writeHead(result.status,{'Content-Type':'application/json'});res.end(await result.text());break;}});matchQueue=job.catch(()=>{});await job;return true;}
if(!['/xi-dach','/xi-dach/','/__game/xi-dach'].includes(path))return false;if(!['GET','HEAD'].includes(req.method)){res.writeHead(405,{Allow:'GET, HEAD'});res.end();return true;}try{const html=await buildXiDach();res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});res.end(req.method==='HEAD'?null:html);}catch(e){console.error(e);res.writeHead(500);res.end('Build failed');}return true;},
    upgrade(req,socket,head){const url=new URL(req.url,'http://'+req.headers.host);if(!['/__game/xi-dach/ws','/__game/bau-cua/ws'].includes(url.pathname))return false;const reject=()=>socket.end('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n');if(req.headers.origin){try{if(new URL(req.headers.origin).host!==req.headers.host){reject();return true;}}catch{reject();return true;}}
      if(url.pathname==='/__game/bau-cua/ws'){
        getMeritIdentity(new Request(url,{headers:req.headers}),merit).then(identity=>{
          if(identity.cookie)return reject();
          wss.handleUpgrade(req,socket,head,ws=>{
            const peer={id:identity.id,send:m=>{if(ws.readyState===1)ws.send(JSON.stringify(m));}};
            audience.add(peer);
            table.broadcast();
            ws.on('message',(data,binary)=>{
              if(binary||data.length>512)return ws.close(1008);
              let bet;
              try{bet=JSON.parse(data.toString());}catch{return ws.close(1008);}
              table.bet(peer,bet).catch(console.error);
            });
            const leave=()=>{audience.delete(peer);table.broadcast();};
            ws.on('close',leave);
            ws.on('error',leave);
          });
        }).catch(reject);
        return true;
      }
      const room=url.searchParams.get('room');if(!/^[A-HJ-NP-Z2-9]{6}$/.test(room||'')){reject();return true;}
      let service=rooms.get(room);if(!service){service=new XiDachService(room,{wallet});rooms.set(room,service);}if(service.peers.size>=24){reject();return true;}
      getMeritIdentity(new Request(url,{headers:req.headers}),merit).then(identity=>wss.handleUpgrade(req,socket,head,ws=>{const peer=service.connect(message=>{if(ws.readyState===1)ws.send(JSON.stringify(message));},()=>ws.close(1008),identity.id);const handshake=setTimeout(()=>{if(!peer.id)ws.close(1008);},10000);ws.on('message',(data,binary)=>{if(binary)return;let message;try{message=JSON.parse(data.toString());}catch{return;}service.receive(peer,message).catch(console.error);});ws.on('close',()=>{clearTimeout(handshake);service.disconnect(peer);});ws.on('error',()=>service.disconnect(peer));})).catch(()=>reject());return true;},
    async dispose(){clearInterval(navalTimer);clearInterval(bauTimer);await table.queue;await harbor.queue;db.close();await Promise.all([...rooms.values()].map(service=>service.queue));merit.close();},
    close(){clearInterval(timer);for(const ws of wss.clients)ws.terminate();wss.close();}
  };
}
