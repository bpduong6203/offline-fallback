import test from 'node:test';
import assert from 'node:assert/strict';
import {XiDachEngine} from '../xi-dach/engine.js';

test('three wins or cumulative winnings force exactly two paid losses',()=>{
  for(const bets of [[10,10,10],[600,-10,400],[300,300,400]]){
    const game=new XiDachEngine('test');
    const id=game.join({name:'Tester',create:true});
    const s=game.state,p=game.player(id);
    function play(amount){
      s.phase='SETTLEMENT';
      s.participants=[id];
      s.dealer=[{rank:10},{rank:8}];
      p.cards=[{rank:10},{rank:amount<0?7:9}];
      p.bet=Math.abs(amount);
      p.balance-=p.bet;
      s.fund-=p.bet;
      game.settle();
      return s.results[0];
    }
    for(const bet of bets)assert.equal(play(bet).delta,bet);
    assert.equal(p.lossesLeft,2);
    play(0);
    assert.equal(play(20).forcedLoss,true);
    assert.equal(play(30).delta,-30);
    assert.equal(play(10).delta,10);
  }
});
