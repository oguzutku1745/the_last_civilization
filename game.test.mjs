import test from 'node:test';
import assert from 'node:assert/strict';
import './engine.js';
const {create, act, view} = globalThis.Winter;
const work=(s,id)=>act(s,{type:'work',id});
const trade=(s,district,bid)=>act(s,{type:'trade',district,bid});
const send=(s,amount,pledge=false)=>act(s,{type:'dispatch',amount,pledge});
const next=s=>act(s,{type:'next'});

test('same winter reproduces orders and leaves prior snapshots intact',()=>{
  const s=create(71);
  const a=work(s,'grow');
  assert.equal(s.stock.food,10);
  assert.equal(a.stock.food,15);
  assert.deepEqual(next(send(a,2)),next(send(work(create(71),'grow'),2)));
  assert.equal(new Set(s.weather.map(e=>e.title)).size,5);
  for (const field of ['governors','rng','seed','weather'])assert.equal(field in view(a),false);
  const ui=view(s);
  ui.stock.energy=0;
  assert.equal(s.stock.energy,12);
});
test('shifts and resources are limited and insulation lasts',()=>{
  const s=work(create(2),'insulate');
  assert.throws(()=>work(s,'insulate'));
  assert.equal(view(s).cost.energy,0);
  const b=work(s,'power');
  assert.equal(b.stock.materials,0);
  assert.throws(()=>work(b,'salvage'));
  assert.throws(()=>work(b,'grow'));
  const tomorrow=next(send(b,1));
  assert.equal(tomorrow.actions,2);
  assert.equal(tomorrow.insulated,true);
  tomorrow.stock.materials=0;
  assert.throws(()=>work(tomorrow,'power'));
});
test('each district can trade, refused bids keep inventory and consume the turn',()=>{
  for (let i=0;i<5;i++){
    const s=create(6),d=view(s).districts[i];
    s.governors[i].ask=3;
    const rejected=trade(s,i,2);
    assert.deepEqual(rejected.stock,s.stock);
    assert.throws(()=>trade(rejected,i,4));
    const accepted=trade(s,i,4);
    assert.equal(accepted.stock[d.take],s.stock[d.take]-4);
    assert.equal(accepted.governors[i].stock[d.take],s.governors[i].stock[d.take]+4);
    assert.equal(accepted.trade.accepted,true);
    assert.equal(accepted.actions,2);
    assert.equal(accepted.governors[i].trust,1);
    if(i===4)assert.equal(accepted.morale,100);
    else assert.equal(accepted.stock[d.give],s.stock[d.give]+d.size);
    assert.equal(next(send(accepted,1)).trade,null);
  }
  for(const n of [0,-1,1.5,NaN,5])assert.throws(()=>trade(create(5),1,n));
});
test('the pledge fires only on a shortfall, with a four-cell cap and single use',()=>{
  const s=create(3);
  for(const g of s.governors)Object.assign(g,{variation:2,stress:false,style:0});
  assert.equal(send(s,0,true).report.extra,0);
  s.governors[0].stress=true;
  const r=send(s,0,true);
  assert.equal(r.report.extra,1);
  assert.equal(r.report.status,'Steady');
  assert.match(r.report.impact,/pledged/);
  assert.equal(r.stock.energy,10);
  assert.throws(()=>send(s,4,true));
  assert.throws(()=>send(next(r),0,true));
  assert.throws(()=>send(r,1));
  assert.throws(()=>work(r,'grow'));
  assert.throws(()=>next(s));
  assert.throws(()=>send(s,1.2));
  assert.throws(()=>send(s,-1));
});
test('ration shortfalls and zero integrity produce consequences',()=>{
  const s=create(4);
  s.stock.food=0;
  for (const g of s.governors)g.stock.energy=0;
  const a=send(s,0);
  assert.equal(a.people,21);
  assert.equal(a.morale,44);
  assert.equal(a.integrity,2);
  s.integrity=1;
  const b=send(s,0);
  assert.equal(b.ended,'blackout');
  assert.throws(()=>next(b));
});
test('500 full runs stay bounded, respect outlook and reach every ending',()=>{
  const endings=new Set();
  for(let i=0;i<500;i++){
    let s=create(i);
    while(!s.ended){
      if(i%4===0){
        for(let shift=0;shift<2;shift++){
          const k=s.stock;
          const id=k.food<3&&k.water>=2?'grow':k.water<3?'filter':k.energy<6&&k.materials>=2?'power':k.materials<2?'recover':k.energy<10?'power':!s.insulated&&k.materials>=4?'insulate':k.food<7?'grow':'filter';
          if(!view(s).jobs.find(j=>j.id===id).reason)s=work(s,id);
        }
      }
      if(i%4===1&&s.day<=3)s=work(s,'power');
      const v=view(s),[low,high]={Strong:[10,15],Fair:[8,9],Low:[0,7]}[v.outlook];
      const n=Math.min(v.stock.energy,i%4===0?Math.min(4,Math.max(0,v.need-low)):i%4===1?3:i%4===2?2:4);
      const old=s;
      s=send(s,n);
      const total=old.governors.reduce((sum,g,j)=>{
        if(!g.people||!g.morale)return sum;
        const heat=1+(v.event.heat||0)-Number(g.insulated);
        return sum+Math.max(0,g.stock.energy-s.governors[j].stock.energy-heat);
      },0);
      assert.ok(total>=low&&total<=high);
      assert.equal(s.report.status==='Steady',total+n>=v.need);
      assert.ok(Object.values(s.stock).every(n=>Number.isInteger(n)&&n>=0));
      assert.ok(s.morale>=0&&s.morale<=100&&s.people>=0);
      assert.ok(s.day<=5);
      if(!s.ended)s=next(s);
    }
    endings.add(s.ended);
  }
  assert.deepEqual([...endings].sort(),['blackout','dawn','deserted','sacrifice','survivors']);
});
test('one emergency repair spends a shift and materials and cannot be repeated',()=>{
  const s=create(71);
  assert.throws(()=>work(s,'repair'));
  s.integrity=1;
  const r=work(s,'repair');
  assert.equal(r.integrity,2);
  assert.equal(r.actions,1);
  assert.equal(r.stock.materials,3);
  assert.throws(()=>work(r,'repair'));
});
test('a council call transfers a real lot and never permits a second call',()=>{
  const s=create(51);
  const a=act(s,{type:'contact',district:1,kind:'give',resource:'water'});
  assert.equal(a.stock.water,s.stock.water-2);
  assert.equal(a.governors[1].stock.water,s.governors[1].stock.water+2);
  assert.throws(()=>act(a,{type:'contact',district:2,kind:'give',resource:'food'}));
  const b=act(s,{type:'contact',district:0,kind:'ask',resource:'energy'});
  assert.equal(b.stock.energy,s.stock.energy+2);
  assert.equal(b.governors[0].stock.energy,s.governors[0].stock.energy-2);
  assert.equal(view(a).council.length,6);
  assert.ok(view(a).council.every(d=>!('stock' in d)&&!('ask' in d)));
  const d=view(s).council.findIndex(d=>d.canRally);
  const c=act(s,{type:'contact',district:d,kind:'rally'});
  assert.equal(c.governors[d].stock.energy,send(c,0).governors[d].stock.energy+1+(s.governors[d].stock.energy-send(s,0).governors[d].stock.energy));
});
test('district life, production, mutual exchange and collapse',()=>{
  const g=create(92);
  g.governors[1].stock.water=0;
  g.governors[1].morale=1;
  g.governors[1].people=1;
  const r=send(g,0);
  assert.equal(view(r).council[1].online,false);
  const d=next(r);
  assert.equal(view(d).council[1].size,0);
  assert.throws(()=>trade(d,1,4));
  assert.throws(()=>act(d,{type:'contact',district:1,kind:'give',resource:'food'}));
  assert.equal(d.governors[1].people,0);
  assert.ok(Array.from({length:20},(_,i)=>create(i)).some(s=>s.news.some(n=>n.title==='Freight exchange')));
});
test('direct swaps require consent and respect the first player’s committed energy',()=>{
  let s=create(0,2);
  const offer={type:'swap',district:0,give:'water',take:'food'};
  const proposal=act(s,offer);
  assert.throws(()=>send(proposal,2));
  assert.equal(view(proposal).stock,undefined);
  const signed=act(proposal,{type:'sign',approve:true});
  assert.equal(signed.stock.water,8);
  assert.equal(signed.governors[0].stock.food,8);
  assert.throws(()=>act(signed,offer));
  s.stock.energy=4;
  const second=send(s,3,true);
  assert.equal(second.active,0);
  assert.throws(()=>act(second,{type:'contact',district:5,kind:'ask',resource:'energy'}));
  const pending=act(second,{...offer,district:5,take:'energy'});
  assert.equal(view(pending).pending.canSign,false);
  assert.throws(()=>act(pending,{type:'sign',approve:true}));
  assert.deepEqual(act(pending,{type:'sign',approve:false}).stock,s.stock);
});
test('up to six human seats, separate orders and a single public nightly outcome',()=>{
  for(let players=2;players<=6;players++){
    let s=create(16,players);
    for(let i=0;i<players;i++){
      const v=view(s);
      assert.equal(v.turn,i+1);
      assert.equal(v.actions,2);
      assert.equal(v.report,null);
      assert.equal(v.log.some(r=>r.owner!==undefined&&r.owner!==v.active),false);
      s=work(s,'insulate');
      assert.equal(view(s).stock.materials,2);
      s=send(s,2,true);
    }
    assert.ok(s.report);
    assert.deepEqual(view(s).stock,{});
    assert.equal(view(s).report.amount,undefined);
    assert.equal(next(s).active,5);
    assert.ok(s.governors.slice(0,players-1).every(g=>g.insulated&&!g.pledge));
  }
});
test('full cooperative winters preserve committed fuel and rotate pledge priority',()=>{
  let s=create(3,6);
  for(const n of [1,1,1,2,2,2])s=send(s,n,true);
  assert.equal(s.orders[5].extra,1);
  assert.equal(Object.values(s.orders).filter(x=>x.extra).length,1);
  s=next(s);
  for(const g of [s,...s.governors])g.pledge=true;
  const need=view(s).need;
  for(let n=0;n<6;n++)s=send(s,n===0?need-11:2,true);
  assert.equal(s.orders[0].extra,1);
  assert.equal(s.orders[5].extra,0);
  for(let n=2;n<=6;n++){
    let dawn=0;
    for(let i=0;i<60;i++){
      let round=create(i,n);
      while(!round.ended){
        const v=view(round);
        if(v.report){round=next(round);continue}
        for(let shift=0;shift<2;shift++){
          const local=view(round),stock=local.stock;
          const preferred=[stock.food<4?'grow':'',stock.water<3?'filter':'',stock.energy<7?'power':'',stock.materials<2?'recover':'','power','filter'];
          const job=preferred.find(id=>local.jobs.some(a=>a.id===id&&!a.reason));
          if(job)round=work(round,job);
        }
        const amount=Math.min(4,view(round).stock.energy,Math.ceil(v.need/6)+1);
        round=send(round,amount);
        for(const actor of [round,...round.governors])assert.ok(Object.values(actor.stock).every(x=>x>=0));
        assert.ok(round.history.length<=5);
      }
      if(round.ended==='dawn')dawn++;
    }
    assert.ok(dawn>0,'Expected at least one full win with '+n+' players');
  }
});
