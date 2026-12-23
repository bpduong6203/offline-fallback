export function settle(bets, dice) {
  const stake = bets.reduce((sum, bet) => sum + bet, 0);
  const payout = bets.reduce((sum, bet, face) => {
    const count = dice.filter(value => value === face).length;
    return sum + (count ? bet * (count + 1) : 0);
  }, 0);
  return {bets, dice, stake, payout, net: payout - stake};
}

function roll() {
  const byte = new Uint8Array(1);
  do crypto.getRandomValues(byte); while (byte[0] >= 252);
  return byte[0] % 6;
}

const empty = () => ({id:crypto.randomUUID(),phase:'bet',deadline:0,players:[]});
const sum = bets => bets.reduce((a,b)=>a+b,0);
const valid = bets => Array.isArray(bets) && bets.length===6 &&
  bets.every(n=>Number.isSafeInteger(n) && n>=0 && n%10===0 && n<=10000) &&
  sum(bets)>0 && sum(bets)<=10000;

export class Table {
  constructor({wallet,save,peers,state,now=Date.now}) {
    this.wallet=wallet;
    this.save=save;
    this.peers=peers;
    this.state=state??empty();
    this.now=now;
    this.queue=Promise.resolve();
  }

  serial(task) {
    const job=this.queue.then(task);
    this.queue=job.catch(()=>{});
    return job;
  }

  async commit(next) {
    await this.save(next);
    this.state=next;
  }

  broadcast() {
    const s=this.state, peers=this.peers();
    const totals=Array(6).fill(0);
    for(const p of s.players)p.bets.forEach((n,i)=>totals[i]+=n);
    const view={id:s.id,now:this.now(),deadline:s.deadline,phase:s.phase,totals,
      online:new Set(peers.map(p=>p.id)).size,count:s.players.length};
    if(s.phase==='result')view.dice=s.dice;
    const personal=new Map(s.players.map(p=>[p.user,p.bets]));
    for(const peer of peers){
      peer.send({...view,bets:personal.get(peer.id)??null});
    }
  }

  // A pending debit is durable before calling the wallet. Retries reuse its key.
  async reserve() {
    const {pending,id}=this.state;
    if(!pending)return;
    const {user,bets}=pending;
    const next={...this.state,pending:null};
    try {
      await this.wallet.change(user,-sum(bets),'baucua:bet:'+id+':0');
    } catch(error) {
      if(!error.insufficient)throw error;
      await this.commit(next);
      for(const p of this.peers())if(p.id===user)p.send({error:'Ví không đủ Công đức.'});
      return;
    }
    if(!next.deadline)next.deadline=this.now()+20000;
    next.players=[...next.players,pending];
    await this.commit(next);
  }

  async advance() {
    await this.reserve();
    const s=this.state;
    if(!s.deadline || this.now()<s.deadline)return;
    if(s.phase==='bet'){
      await this.commit({...s,phase:'shake',dice:[roll(),roll(),roll()],deadline:this.now()+1800});
    }else if(s.phase==='shake'){
      // Keep the same hidden dice until every wallet has acknowledged settlement.
      for(const {user,bets} of s.players){
        const {payout,stake}=settle(bets,s.dice);
        await this.wallet.change(user,payout,'baucua:settle:'+s.id+':'+stake);
      }
      await this.commit({...s,phase:'result',deadline:this.now()+7000});
    }else await this.commit(empty());
  }

  tick() {
    return this.serial(async()=>{
      await this.advance();
      this.broadcast();
    });
  }

  bet(peer,message) {
    return this.serial(async()=>{
      await this.advance();
      const s=this.state;
      if(s.phase!=='bet'||message?.id!==s.id || (s.deadline && this.now()>=s.deadline)){
        peer.send({error:'Đã đóng cược. Vui lòng chờ ván mới.'});
      }else if(!valid(message.bets)){
        peer.send({error:'Cược từ 10 đến 10.000 Công đức, theo bước 10.'});
      }else if(!s.players.some(p=>p.user===peer.id)){
        await this.commit({...s,pending:{user:peer.id,bets:message.bets}});
        await this.reserve();
      }
      this.broadcast();
    });
  }
}
