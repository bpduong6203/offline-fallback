import {Table} from './engine.js';
import {meritWallet} from '../xi-dach/merit-wallet.js';

function peer(socket) {
  return {id:socket.deserializeAttachment(),send(message){
    try{socket.send(JSON.stringify(message));}catch{/* socket closed */}
  }};
}

export class BauCuaRoom {
  constructor(ctx,env) {
    this.ctx=ctx;
    const {storage}=ctx;
    ctx.blockConcurrencyWhile(async()=>{
      this.table=new Table({
        wallet:meritWallet(env),state:await storage.get('current'),
        peers:()=>ctx.getWebSockets().map(peer),
        save:async state=>{
          const deadline=state.pending?Date.now()+2000:state.deadline;
          await Promise.all([
            storage.put('current',state),
            deadline ? storage.setAlarm(deadline) : storage.deleteAlarm()
          ]);
        }
      });
      // Keep the same open round ID across hibernation before the first bet.
      if(!this.table.state.deadline&&!this.table.state.pending)
        await storage.put('current',this.table.state);
    });
  }

  fetch(request) {
    const pair=new WebSocketPair();
    this.ctx.acceptWebSocket(pair[1]);
    pair[1].serializeAttachment(request.headers.get('X-Mebi-Merit-Id'));
    this.table.broadcast();
    return new Response(null,{status:101,webSocket:pair[0]});
  }

  async webSocketMessage(socket,data) {
    if(typeof data!=='string'||data.length>512)return socket.close(1008,'Invalid bet');
    let message;
    try{message=JSON.parse(data);}catch{return socket.close(1008,'Invalid JSON');}
    try{await this.table.bet(peer(socket),message);}
    catch{peer(socket).send({error:'Đang đồng bộ ví, vui lòng chờ.'});}
  }
  webSocketClose(socket){socket.close();this.table.broadcast();}
  webSocketError(socket){socket.close();this.table.broadcast();}
  async alarm() {
    await this.table.serial(async()=>{
      try{
        await this.table.advance();
        this.table.broadcast();
        // An earlier retry alarm may fire before the current phase expires.
        if(this.table.state.deadline)await this.ctx.storage.setAlarm(this.table.state.deadline);
      }catch{
        await this.ctx.storage.setAlarm(Date.now()+2000);
      }
    });
  }
}
