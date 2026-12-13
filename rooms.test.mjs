import assert from 'node:assert/strict';
import test from 'node:test';
import {Room} from './rooms.mjs';
function table(n){
  const r=new Room('Host',0);
  for(let i=1;i<n;i++)r.join('Governor '+i,0);
  return r;
}
function send(r,i,order,now=0){
  const m=r.members[i];
  r.command(m,{order,round:r.round,serial:m.serial,day:r.game?.day,swap:r.swapId},now);
}
const begin={type:'begin'},lock={type:'dispatch',amount:2,pledge:false};
test('host starts the room, bots fill empty seats, no late joins or seat keys in views',()=>{
  const r=table(2);
  assert.throws(()=>send(r,1,begin));
  send(r,0,begin);
  assert.throws(()=>r.join('Third'));
  const player=r.snapshot(r.members[1],0);
  assert.equal(player.me,0);
  assert.equal(player.game.council.filter(c=>c.bot).length,4);
  assert.ok(!JSON.stringify(player).includes(r.members[0].token));
  assert.equal(player.game.governors,undefined);
  assert.equal(player.game.seed,undefined);
  assert.throws(()=>table(6).join('Another'));
});
test('independent views, no double submit, night resolves once and waits for everyone',()=>{
  const r=table(3);
  send(r,0,begin);
  send(r,2,{type:'work',id:'grow'});
  assert.equal(r.snapshot(r.members[2],0).game.stock.food,15);
  assert.equal(r.snapshot(r.members[1],0).game.stock.food,10);
  send(r,2,lock);
  assert.throws(()=>send(r,2,lock));
  send(r,0,lock);
  assert.equal(r.game.report,null);
  send(r,1,lock);
  assert.equal(r.game.history.length,1);
  send(r,0,{type:'next'});
  send(r,1,{type:'next'});
  assert.equal(r.game.day,1);
  send(r,2,{type:'next'});
  assert.equal(r.game.day,2);
});
test('trade reaches only counterparties and expires without moving goods',()=>{
  const r=table(3);
  send(r,0,begin);
  send(r,1,{type:'swap',district:5,give:'water',take:'food'});
  assert.equal(r.snapshot(r.members[0],0).offer.role,'receive');
  assert.equal(r.snapshot(r.members[2],0).offer.give,undefined);
  assert.throws(()=>send(r,2,{type:'sign',approve:true}));
  send(r,0,{type:'sign',approve:true});
  assert.equal(r.game.stock.water,12);
  send(r,2,{type:'swap',district:5,give:'water',take:'food'});
  r.tick(45001);
  assert.equal(r.game.stock.water,12);
  assert.equal(r.game.pending,null);
});
test('disconnected seat is covered, can rejoin with its key and can play tomorrow',()=>{
  const r=table(2);
  send(r,0,begin);
  send(r,0,lock);
  r.player(r.members[0].token,46000);
  r.tick(46000);
  assert.equal(r.game.history.length,1);
  assert.equal(r.player(r.members[1].token,48000),r.members[1]);
  send(r,0,{type:'next'},49000);
  send(r,1,{type:'next'},49000);
  send(r,1,lock,49000);
  assert.equal(r.game.day,2);
});
