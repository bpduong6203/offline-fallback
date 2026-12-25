import volley from './src/page/games/volley.generated.js';
import { volleyPages, volleyRequest, VOLLEY_SOCKET } from './src/volley-room.js';
export { VolleyRoom } from './src/volley-room.js';
import {bankApi} from './src/bank-api.js';
import {handleDaily} from './src/daily-login.js';
import {dailyClient} from './src/daily-client.js';
import {handleChat,withSharedChat} from './src/shared-chat.js';
import teaShop from './src/page/games/tea-shop.generated.js';
import {handleTeaRequest} from './src/tea-api.js';
import {SHARED_CHAT_CLIENT} from './src/shared-chat-client.js';
export {SharedChatRoom} from './src/shared-chat-room.js';
import snakeHtml from './src/page/games/mebi-snake.generated.js';
import {routeSnake} from './src/snake-router.js';
export {SnakeArena,SnakeMatchmaker} from './src/snake-room.js';
// Cloudflare Worker: khi server local / Tunnel tắt -> hiện trang chờ có mini game (Flappy Bug, Bi-a, Caro, Ma sói).
import { renderOffline } from './src/page/render.js';
import { handleGameSocket } from './src/game-socket.js';
import { serveImage } from './src/image-assets.js';
import miniMotorways from './src/page/games/Mini_Motorways.html';
import bombArena from './src/page/games/bomb-arena.generated.js';
import stickmanFight from './src/page/games/stickman-fight.generated.js';
import tienLen from './src/page/games/tien-len.generated.js';
import uno from './src/page/games/uno.generated.js';
export {BauCuaRoom} from './bau-cua/room.js';
import bauCua from './src/page/games/bau-cua.generated.js';
import xiDach from './src/page/games/xi-dach.generated.js';
import navalHtml from './src/page/games/mebi-battleship.generated.js';
import fishingHtml from './src/page/games/mebi-fishing.generated.js';
import {fishingApi} from './mebi-fishing/api.js';
import {navalApi} from './mebi-battleship/server.js';
export {MebiBattleShipRoom} from './mebi-battleship/server.js';
export { XiDachRoom } from './src/xi-dach-room.js';
import { handleAssetRequest } from './src/asset-handler.js';
import { handleAuthRequest, requireGameLogin, requiresGameLogin } from './src/auth.js';
import monopoly from './src/page/games/mebi-monopoly.generated.js';
import chibiRush from './src/page/games/chibi-rush.html';
import partyCats from './src/page/games/party-cats.html';
import towerCity from './src/page/games/tower-city.html';
import coCaNgua from './src/page/games/co-ca-ngua.html';
import chuaMebi from './src/page/games/chua-mebi.html';
import mebiFarm from './src/page/games/mebifarm.html';
import aiLaTrieuPhu from './src/page/games/ai-la-trieu-phu.html';
import vuotNguc from './src/page/games/vuot-nguc.html';
import canNang from './src/page/games/can-nang.html';
import khienHom from './src/page/games/khien-hom.html';
export { MonopolyRoom } from './src/monopoly-room.generated.js';
export { ChibiRushRoom } from './src/chibi-rush-room.js';
export { PartyCatsRoom } from './src/party-cats-room.js';
export { CoCaNguaRoom } from './src/co-ca-ngua/room.js';
export { ChuaMebiRoom } from './src/mebi-temple-room.js';
export { MebiMeritProfile } from './src/mebi-merit-room.js';

// Durable Object phải được export từ file entry
export { PoolRoom } from './src/pool-room.js';
export { WolfRoom } from './src/wolf/room.js';
export { BombRoom } from './src/bomb-room.js';
export { StickmanRoom } from './src/stickman-room.js';
export { TienLenRoom } from './src/tienlen-room.js';
export { UnoRoom } from './src/uno-room.js';

const OFFLINE_STATUS = new Set([502, 503, 504, 521, 522, 523, 524, 530]);
import {MERIT_CLIENT_SCRIPT,handleMeritRequest,getMeritIdentity} from './src/mebi-merit-api.js';

const app = {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if(url.pathname.startsWith('/api/bank/')||/^\/mebi-bank(?:\/admin)?\/?$/.test(url.pathname))return bankApi(request,env);
    if(url.pathname.startsWith('/api/daily-login/'))return handleDaily(request,env);
    if(url.pathname==='/daily-login.js')return new Response(dailyClient,{headers:{'Content-Type':'application/javascript; charset=utf-8','Cache-Control':'no-store'}});
    if(url.pathname==='/api/tea-shop')return handleTeaRequest(request,env);
    if(url.pathname==='/shared-chat.js')return new Response(request.method==='HEAD'?null:SHARED_CHAT_CLIENT,{headers:{'Content-Type':'application/javascript; charset=utf-8','Cache-Control':'no-store'}});
    if(url.pathname==='/api/chat')return handleChat(request,env);
    const snakeResponse=await routeSnake(request,env,snakeHtml);if(snakeResponse)return snakeResponse;
    if (url.pathname.startsWith('/api/auth/')) return handleAuthRequest(request, env);
    if (['/api/merit', '/api/merit/reward', '/api/merit/fortune', '/api/merit/claim'].includes(url.pathname)) return handleMeritRequest(request, env);
    if (requiresGameLogin(url) && !(await requireGameLogin(request, env))) {
      if ((request.headers.get('Upgrade') || '').toLowerCase() !== 'websocket' && ['GET', 'HEAD'].includes(request.method)) {
        return Response.redirect(new URL('/', url), 302);
      }
      return new Response('Login required', { status: 401, headers: { 'Cache-Control': 'no-store' } });
    }
    if(url.pathname==='/__game/mebi-battleship/api')return navalApi(request,env);
    if(url.pathname==='/__game/mebi-fishing/api')return fishingApi(request,env);
    if(['/mebi-fishing','/mebi-fishing/','/__game/mebi-fishing'].includes(url.pathname)){
      if(!['GET','HEAD'].includes(request.method))return new Response(null,{status:405});
      return new Response(request.method==='HEAD'?null:fishingHtml,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}});
    }
    if(['/mebi-battleship','/mebi-battleship/','/__game/mebi-battleship'].includes(url.pathname)){
      if(!['GET','HEAD'].includes(request.method))return new Response(null,{status:405});
      return new Response(request.method==='HEAD'?null:navalHtml,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}});
    }
    if (['/goc-tra-nho','/goc-tra-nho/','/__game/goc-tra-nho'].includes(url.pathname)) {
      if(!['GET','HEAD'].includes(request.method))return new Response('Method Not Allowed',{status:405,headers:{Allow:'GET, HEAD'}});
      return new Response(request.method==='HEAD'?null:teaShop,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}});
    }
    if (url.pathname === '/__game/bau-cua/ws') {
      if(request.headers.get('Upgrade')?.toLowerCase()!=='websocket')return new Response(null,{status:426});
      const origin=request.headers.get('Origin');
      if(origin && origin!==url.origin)return new Response(null,{status:403});
      if(!env?.BAUCUA || !env.MERIT)return new Response(null,{status:503});
      const identity=await getMeritIdentity(request,env);
      if(identity.cookie)return new Response(null,{status:401});
      const headers=new Headers(request.headers);
      headers.set('X-Mebi-Merit-Id',identity.id);
      return env.BAUCUA.get(env.BAUCUA.idFromName('shared')).fetch(new Request(request,{headers}));
    }
    if (['/bau-cua','/bau-cua/','/__game/bau-cua'].includes(url.pathname)) {
      if (!['GET','HEAD'].includes(request.method)) return new Response(null,{status:405});
      return new Response(request.method==='HEAD'?null:bauCua,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}});
    }
    if (['/xi-dach', '/xi-dach/', '/__game/xi-dach'].includes(url.pathname)) {
      if (!['GET','HEAD'].includes(request.method)) return new Response('Method Not Allowed', {status:405,headers:{Allow:'GET, HEAD'}});
      return new Response(request.method==='HEAD'?null:xiDach,{headers:{'Content-Type':'text/html; charset=UTF-8','Cache-Control':'no-store'}});
    }
    if(url.pathname==='/__game/xi-dach/match'){
      if(request.method!=='POST')return new Response('Method Not Allowed',{status:405});
      if(!env?.MERIT)return new Response('Merit service unavailable',{status:503});
      if(request.headers.get('Origin')&&request.headers.get('Origin')!==url.origin)return new Response('Forbidden',{status:403});
      const identity=await getMeritIdentity(request,env);
      let profile;try{profile=await request.json();}catch{return new Response('Invalid JSON',{status:400});}
      const response=await env.XIDACH.get(env.XIDACH.idFromName('merit:matchmaker')).fetch(new Request(request.url,{method:'POST',body:JSON.stringify({name:profile?.name,avatar:profile?.avatar,meritId:identity.id})}));
      const headers=new Headers(response.headers);if(identity.cookie)headers.append('Set-Cookie',identity.cookie);headers.set('Cache-Control','no-store');
      return new Response(response.body,{status:response.status,headers});
    }
    if (url.pathname === '/__game/xi-dach/ws') {
      if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') return new Response('Cần WebSocket',{status:426});
      const origin=request.headers.get('Origin');
      if(origin){try{if(new URL(origin).origin!==url.origin)return new Response('Forbidden',{status:403});}catch{return new Response('Forbidden',{status:403});}}
      const room=url.searchParams.get('room');
      if(!/^[A-HJ-NP-Z2-9]{6}$/.test(room||''))return new Response('Mã phòng không hợp lệ',{status:400});
      if(!env?.MERIT)return new Response('Merit service unavailable',{status:503});
      const identity=await getMeritIdentity(request,env);
      if(identity.cookie)return new Response('Load merit balance first',{status:401});
      const headers=new Headers(request.headers);headers.set('X-Mebi-Merit-Id',identity.id);
      return env.XIDACH.get(env.XIDACH.idFromName('merit:'+room)).fetch(new Request(request,{headers}));
    }
    if (url.pathname === '/__assets' || url.pathname.startsWith('/__assets/')) {
      const resp = await serveImage(request, env, ctx);
      if (resp.status === 400 && typeof handleAssetRequest === 'function') {
        const assetResp = await handleAssetRequest(request, env);
        if (assetResp.status !== 404 && assetResp.status !== 403) {
          return assetResp;
        }
      }
      return resp;
    }
    if (url.pathname === '/merit.js') {
      return new Response(MERIT_CLIENT_SCRIPT, { headers: { 'Content-Type': 'application/javascript; charset=UTF-8', 'Cache-Control': 'no-store' } });
    }
    if (['/ty-phu','/ty-phu/','/__game/mebi-monopoly'].includes(url.pathname)) {
      if (!['GET','HEAD'].includes(request.method)) return new Response('Method Not Allowed', {status:405});
      return new Response(request.method==='HEAD'?null:monopoly,{headers:{'Content-Type':'text/html; charset=UTF-8','Cache-Control':'no-store'}});
    }
    if (volleyPages.includes(url.pathname)) {
      if (!['GET', 'HEAD'].includes(request.method)) return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } });
      return new Response(request.method === 'HEAD' ? null : volley, {
        headers: { 'Content-Type': 'text/html; charset=UTF-8', 'Cache-Control': 'no-store' }
      });
    }
    if (url.pathname === VOLLEY_SOCKET) {
      if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') return new Response('Cần WebSocket', { status: 426 });
      const options = volleyRequest(url, request.headers.get('Origin'));
      if (options.status) return new Response(null, { status: options.status });
      if (!env.VOLLEY) return new Response('Online chưa được cấu hình', { status: 501 });
      return env.VOLLEY.get(env.VOLLEY.idFromName(options.code)).fetch(request);
    }
    if (['/chibi-rush', '/chibi-rush/', '/__game/chibi-rush'].includes(url.pathname)) {
      if (!['GET', 'HEAD'].includes(request.method)) return new Response('Method Not Allowed', { status: 405, headers: { Allow: 'GET, HEAD' } });
      return new Response(request.method === 'HEAD' ? null : chibiRush, { headers: { 'Content-Type': 'text/html; charset=UTF-8', 'Cache-Control': 'no-store' } });
    }
    if (['/party-cats', '/party-cats/', '/__game/party-cats'].includes(url.pathname)) {
      if (!['GET', 'HEAD'].includes(request.method)) return new Response('Method Not Allowed', { status: 405, headers: { Allow: 'GET, HEAD' } });
      return new Response(request.method === 'HEAD' ? null : partyCats, { headers: { 'Content-Type': 'text/html; charset=UTF-8', 'Cache-Control': 'no-store' } });
    }
    if (url.pathname === '/__game/party-cats/ws') {
      if ((request.headers.get('Upgrade') || '').toLowerCase() !== 'websocket') return new Response('Cần WebSocket', { status: 426 });
      const origin = request.headers.get('Origin');
      if (origin) {
        try { if (new URL(origin).host !== url.host) return new Response('Forbidden', { status: 403 }); }
        catch { return new Response('Forbidden', { status: 403 }); }
      }
      const room = (url.searchParams.get('room') || 'main').toLowerCase().slice(0, 24);
      if (!room) return new Response('Mã phòng không hợp lệ', { status: 400 });
      return env.PARTYCATS.get(env.PARTYCATS.idFromName(room)).fetch(request);
    }
    if (['/co-ca-ngua', '/co-ca-ngua/'].includes(url.pathname)) {
      if (!['GET', 'HEAD'].includes(request.method)) return new Response('Method Not Allowed', { status: 405, headers: { Allow: 'GET, HEAD' } });
      return new Response(request.method === 'HEAD' ? null : coCaNgua, { headers: { 'Content-Type': 'text/html; charset=UTF-8', 'Cache-Control': 'no-store' } });
    }
    if (url.pathname === '/__game/co-ca-ngua/ws') {
      if ((request.headers.get('Upgrade') || '').toLowerCase() !== 'websocket') return new Response('Cần WebSocket', { status: 426 });
      const origin = request.headers.get('Origin');
      if (origin) {
        try { if (new URL(origin).host !== url.host) return new Response('Forbidden', { status: 403 }); }
        catch { return new Response('Forbidden', { status: 403 }); }
      }
      const room = (url.searchParams.get('room') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
      if (!room) return new Response('Mã phòng không hợp lệ', { status: 400 });
      return env.COCA.get(env.COCA.idFromName(room)).fetch(request);
    }
    if (['/chua-mebi', '/chua-mebi/'].includes(url.pathname)) {
      if (!['GET', 'HEAD'].includes(request.method)) return new Response('Method Not Allowed', { status: 405, headers: { Allow: 'GET, HEAD' } });
      return new Response(request.method === 'HEAD' ? null : chuaMebi, { headers: { 'Content-Type': 'text/html; charset=UTF-8', 'Cache-Control': 'no-store' } });
    }
    if (['/mebifarm', '/mebifarm/'].includes(url.pathname)) {
      if (!['GET', 'HEAD'].includes(request.method)) return new Response('Method Not Allowed', { status: 405, headers: { Allow: 'GET, HEAD' } });
      return new Response(request.method === 'HEAD' ? null : mebiFarm, { headers: { 'Content-Type': 'text/html; charset=UTF-8', 'Cache-Control': 'no-store' } });
    }
    if (['/vuot-nguc', '/vuot-nguc/'].includes(url.pathname)) {
      if (!['GET', 'HEAD'].includes(request.method)) return new Response('Method Not Allowed', { status: 405, headers: { Allow: 'GET, HEAD' } });
      return new Response(request.method === 'HEAD' ? null : vuotNguc, { headers: { 'Content-Type': 'text/html; charset=UTF-8', 'Cache-Control': 'no-store' } });
    }
    if (['/can-nang', '/can-nang/'].includes(url.pathname)) {
      if (!['GET', 'HEAD'].includes(request.method)) return new Response('Method Not Allowed', { status: 405, headers: { Allow: 'GET, HEAD' } });
      return new Response(request.method === 'HEAD' ? null : canNang, { headers: { 'Content-Type': 'text/html; charset=UTF-8', 'Cache-Control': 'no-store' } });
    }
    if (['/khien-hom', '/khien-hom/'].includes(url.pathname)) {
      if (!['GET', 'HEAD'].includes(request.method)) return new Response('Method Not Allowed', { status: 405, headers: { Allow: 'GET, HEAD' } });
      return new Response(request.method === 'HEAD' ? null : khienHom, { headers: { 'Content-Type': 'text/html; charset=UTF-8', 'Cache-Control': 'no-store' } });
    }
    if (url.pathname === '/__game/chua-mebi/ws') {
      if ((request.headers.get('Upgrade') || '').toLowerCase() !== 'websocket') return new Response('Cần WebSocket', { status: 426 });
      const origin = request.headers.get('Origin');
      if (origin) {
        try { if (new URL(origin).host !== url.host) return new Response('Forbidden', { status: 403 }); }
        catch { return new Response('Forbidden', { status: 403 }); }
      }
      const shard = Math.max(1, Math.min(8, parseInt(url.searchParams.get('r'), 10) || 1));
      return env.TEMPLE.get(env.TEMPLE.idFromName('temple' + shard)).fetch(request);
    }
    const decodedPath = decodeURIComponent(url.pathname).toLowerCase();
    if (['/ai-la-trieu-phu', '/ai-la-trieu-phu/', '/__game/ai-la-trieu-phu', '/ai la trieu phu', '/ai-la-trieu-phu.html', '/trieu-phu', '/trieu-phu/'].includes(decodedPath)) {
      if (!['GET', 'HEAD'].includes(request.method)) return new Response('Method Not Allowed', { status: 405, headers: { Allow: 'GET, HEAD' } });
      return new Response(request.method === 'HEAD' ? null : aiLaTrieuPhu, { headers: { 'Content-Type': 'text/html; charset=UTF-8', 'Cache-Control': 'no-store' } });
    }
    if (['/tower-city', '/tower-city/', '/__game/tower-city', '/tower city', '/tower city.html', '/tower-city.html'].includes(decodedPath)) {
      if (!['GET', 'HEAD'].includes(request.method)) return new Response('Method Not Allowed', { status: 405, headers: { Allow: 'GET, HEAD' } });
      return new Response(request.method === 'HEAD' ? null : towerCity, { headers: { 'Content-Type': 'text/html; charset=UTF-8', 'Cache-Control': 'no-store' } });
    }
    if (url.pathname === '/__game/chibi-rush/ws') {
      const origin = request.headers.get('Origin');
      if (origin) {
        try { if (new URL(origin).host !== url.host) return new Response('Forbidden', { status: 403 }); }
        catch { return new Response('Forbidden', { status: 403 }); }
      }
      const code = (url.searchParams.get('room') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
      if (!code) return new Response('room?', { status: 400 });
      return env.CHIBIRUSH.get(env.CHIBIRUSH.idFromName(code)).fetch(request);
    }
    if (url.pathname.startsWith('/api/monopoly/')) {
      const origin=request.headers.get('Origin');
      if(origin){try{if(new URL(origin).host!==url.host)return new Response('Forbidden',{status:403});}catch{return new Response('Forbidden',{status:403});}}
      const match=url.pathname.match(/^\/api\/monopoly\/([A-HJ-NP-Z2-9]{6})\/(create|join|resume|socket)$/);
      if(!match)return Response.json({error:'Mã phòng không hợp lệ'},{status:400});
      if(Number(request.headers.get('Content-Length'))>8192)return new Response('Payload too large',{status:413});
      if(['create','join','resume'].includes(match[2])){
        const limiter=env.MONOPOLY.get(env.MONOPOLY.idFromName('rate-limit'));
        const result=await limiter.fetch(new Request('https://internal/internal/monopoly-limit',{method:'POST',body:JSON.stringify({ip:request.headers.get('CF-Connecting-IP')||'unknown',op:match[2]})}));
        if(result.status===429)return Response.json({error:'Thao tác quá nhanh, thử lại sau một phút'},{status:429});
      }
      return env.MONOPOLY.get(env.MONOPOLY.idFromName(match[1])).fetch(request);
    }
    if (['/tien-len', '/tien-len/', '/__game/tien-len'].includes(url.pathname)) {
      if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('Method Not Allowed', { status: 405, headers: { Allow: 'GET, HEAD' } });
      return new Response(request.method === 'HEAD' ? null : tienLen, { headers: { 'Content-Type': 'text/html; charset=UTF-8', 'Cache-Control': 'no-store' } });
    }
    if (['/uno', '/uno/', '/__game/uno'].includes(url.pathname)) {
      if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('Method Not Allowed', { status: 405, headers: { Allow: 'GET, HEAD' } });
      return new Response(request.method === 'HEAD' ? null : uno, { headers: { 'Content-Type': 'text/html; charset=UTF-8', 'Cache-Control': 'no-store' } });
    }
    if (['/stickman-fight', '/stickman-fight/', '/__game/stickman-fight'].includes(url.pathname)) {
      if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('Method Not Allowed', { status: 405, headers: { Allow: 'GET, HEAD' } });
      return new Response(request.method === 'HEAD' ? null : stickmanFight, { headers: { 'Content-Type': 'text/html; charset=UTF-8', 'Cache-Control': 'no-store' } });
    }
    if (url.pathname === '/__game/bomb-arena') {
      if (request.method !== 'GET' && request.method !== 'HEAD') {
        return new Response('Method Not Allowed', { status: 405, headers: { Allow: 'GET, HEAD' } });
      }
      return new Response(request.method === 'HEAD' ? null : bombArena, {
        headers: { 'Content-Type': 'text/html; charset=UTF-8', 'Cache-Control': 'no-store' }
      });
    }
    if (url.pathname === '/__game/mini-motorways') {
      return new Response(miniMotorways, {
        headers: {
          'Content-Type': 'text/html; charset=UTF-8',
          'Cache-Control': 'no-store'
        }
      });
    }
    // Kênh WebSocket cho game online: Worker tự xử lý, không phụ thuộc server local
    if (url.pathname === '/__game/ws') return handleGameSocket(request, env, url);
    try {
      const response = await fetch(request);
      if (OFFLINE_STATUS.has(response.status)) {
        return withSharedChat(renderOffline(request));
      }
      return response;
    } catch (error) {
      return withSharedChat(renderOffline(request));
    }
  }
};

export default {
  async fetch(request,env,ctx){
    const response=await app.fetch(request,env,ctx);
    const path=new URL(request.url).pathname.replace(/\/$/,'');
    const repoPage=path.startsWith('/__game/')||['/volley','/volley/','/goc-tra-nho','/snake','/bau-cua','/xi-dach','/ty-phu','/chibi-rush','/party-cats','/co-ca-ngua','/chua-mebi','/mebifarm','/vuot-nguc','/can-nang','/khien-hom','/tower-city','/tower city','/tower city.html','/tower-city.html','/tien-len','/uno','/stickman-fight','/ai-la-trieu-phu','/ai la trieu phu','/ai-la-trieu-phu.html','/trieu-phu'].includes(decodeURIComponent(path).toLowerCase());
    return request.method==='GET'&&(repoPage||path==='/mebi-battleship'||path==='/mebi-fishing')&&response.ok?withSharedChat(response):response;
  }
};
