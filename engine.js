// One deterministic, local game. The interface reads view() and submits orders to act().
(function (root) {
  'use strict';
  const resources = ['energy','food','water','materials'];
  const names = {energy:'Energy',food:'Food',water:'Water',materials:'Materials',morale:'Morale'};
  const districts = [
    {name:'Power Station',give:'energy',size:5,take:'materials',voice:'Turbine blades wear out faster in this cold. We can spare power for parts.'},
    {name:'Foundry',give:'materials',size:4,take:'water',voice:'The cooling tanks are low. Send water and we’ll release some steel.'},
    {name:'Greenhouse',give:'food',size:6,take:'energy',voice:'The grow lamps draw power all night. We can trade you the first harvest.'},
    {name:'Reservoir',give:'water',size:6,take:'food',voice:'Our pump crews have been on double shifts. They need a hot meal.'},
    {name:'Infirmary',give:'morale',size:22,take:'food',voice:'Our medics can visit your shelter. Feed them and we’ll send a team.'}
  ];
  const events = [
    {title:'Deep freeze',text:'Frost has reached the dormitories. Heating costs 1 extra energy tonight.',heat:1},
    {title:'Burst pipe',text:'A cracked intake costs 2 extra water tonight.',water:2},
    {title:'Double shift',text:'Night crews need 1 extra food. Salvage brings in 2 more materials.',food:1,scrap:2},
    {title:'Poor light',text:'Dust coats the grow lamps. Each harvest yields 2 less food.',crop:-2},
    {title:'Ice melt',text:'The return pipe thawed. Each recycling run yields 2 extra water.',recycle:2},
    {title:'Grid overload',text:'Two districts lost power. The furnace needs 1 extra energy tonight.',demand:1},
    {title:'Supply cache',text:'The lift crew found spare filters. You received 2 materials this morning.',gift:2}
  ];
  const start = {title:'First frost',text:'Five nights until the thaw. Keep the furnace running and save 2 energy for the vault.'};
  const temps = [20,32,45,58,70];
  const clamp = (n,low,high)=>Math.max(low,Math.min(n,high));
  const copy = x=>JSON.parse(JSON.stringify(x));
  function draw(s,n) {
    let a=s.rng=(s.rng+0x6D2B79F5)>>>0;
    a=Math.imul(a^(a>>>15),a|1);
    a^=a+Math.imul(a^(a>>>7),a|61);
    return ((a^(a>>>14))>>>0)%n;
  }
  const vault=5;
  const districtsAll=[...districts,{name:'Seed Vault',give:'sprout'}];
  const delegates=['Ivo','Nika','Lin','Samir','Ada','Noor'];
  const citizen=(s,i)=>i===vault?s:s.governors[i];
  const alive=g=>g.people>0&&g.morale>0;
  const human=(s,i)=>i===vault||i<s.players-1;
  const districtName=i=>districtsAll[i].name;
  function create(seed,players=1) {
    if(!Number.isInteger(players)||players<1||players>6)throw Error('Choose 1–6 players');
    const s={version:2,players,active:vault,seed:seed>>>0,rng:seed>>>0,day:1,stock:{energy:12,food:10,water:10,materials:6},
      people:30,morale:80,integrity:3,repaired:false,insulated:false,pledge:true,history:[],ended:null,report:null,
      governors:[],weather:[start],log:[],news:[]};
    const pool=events.slice();
    while(s.weather.length<5) s.weather.push(pool.splice(draw(s,pool.length),1)[0]);
    for(let i=0;i<5;i++){
      s.governors.push({stock:{energy:5+draw(s,4),water:2+draw(s,4),food:2+draw(s,4),materials:1+draw(s,4)},
        style:draw(s,4),trust:0,people:24+draw(s,7),morale:55+draw(s,26),insulated:false,pledge:true});
      if(human(s,i))Object.assign(s.governors[i],{stock:{...s.stock},morale:80,people:30});
    }
    morning(s);
    return s;
  }
  function announce(s,title,body){
    const row={day:s.day,title,body};
    s.news.unshift(row);s.log.unshift(row);
  }
  function needs(s,g){
    const cost=expense(s,g);
    return ['food','water','energy'].find(k=>g.stock[k]<cost[k])||
      (g.stress?'materials':g.stock.energy<=3?'energy':null);
  }
  // Each supplier can spend one surplus lot to cover another governor's urgent need.
  function barter(s){
    const used=new Set();
    s.governors.forEach((g,i)=>{
      if(human(s,i)||!alive(g)||used.has(i))return;
      const k=needs(s,g);
      if(!k||k==='materials')return;
      const j=districts.findIndex(d=>d.give===k);
      const h=s.governors[j];
      if(!h||i===j||human(s,j)||used.has(j)||!alive(h)||h.stock[k]<6)return;
      const pay=['materials','water','food'].find(r=>r!==k&&g.stock[r]>(expense(s,g)[r]||0));
      if(!pay)return;
      h.stock[k]-=2;g.stock[k]+=2;g.stock[pay]--;h.stock[pay]++;
      used.add(i);used.add(j);
      announce(s,'Freight exchange',districtName(j)+' sent '+k+' to '+districtName(i)+' for '+pay+'.');
    });
  }
  function morning(s){
    s.active=vault;s.orders={};s.turns=[vault];
    const ev=s.weather[s.day-1];
    announce(s,ev.title,ev.text);
    for(const g of [s,...s.governors]){
      g.actions=2;g.trade=null;g.contact=null;g.lost=0;g.response=null;
      if(ev.gift&&alive(g))g.stock.materials+=ev.gift;
    }
    const bots=[];
    s.governors.forEach((g,i)=>{
      const d=districts[i];
      g.stress=draw(s,5)===0;
      g.variation=draw(s,4);
      g.ask=clamp(1+draw(s,3)+(g.style===1?1:0)+(g.stress?1:0)-g.trust,1,4);
      if(!alive(g))return;
      if(human(s,i)){s.turns.push(i);g.stress=false;return}
      bots.push(i);
      // The first shift runs the district workshop. The second covers local shortages or insulation.
      const k=g.stock;
      k.energy+=2;k.food+=1;k.water+=1;k.materials+=1;
      if(d.give==='morale')g.morale=Math.min(100,g.morale+5);
      else k[d.give]+=d.size;
      if(!g.insulated&&k.materials>=4&&g.style!==1){k.materials-=4;g.insulated=true}
      else if(k.food<3&&k.water>2){k.water-=1;k.food+=3}
      else if(k.water<2&&k.energy>2){k.energy--;k.water+=3}
      else if(k.energy<4&&k.materials>=2){k.materials-=2;k.energy+=3}
    });
    // A rotating workshop outage targets a seat, never funnel every outage to the last bot.
    const hit=draw(s,5);
    if(bots.includes(hit)){
      const g=s.governors[hit];
      const k=districts[hit].give==='water'?'food':'water';
      g.stock[k]=0;g.stress=true;
      announce(s,'Distress call',districtName(hit)+' lost its '+k+' reserves during the shift.');
    }
    barter(s);
  }
  function work(s) {
    const e=s.weather[s.day-1];
    return [
      ...(s.integrity<3&&!s.repaired?[{id:'repair',name:'Repair furnace',icon:'fire',cost:{materials:3},gain:{},benefit:'+1 integrity'}]:[]),
      {id:'grow',name:'Grow food',icon:'food',cost:{water:2,energy:1},gain:{food:5+(e.crop||0)}},
      {id:'filter',name:'Recycle water',icon:'water',cost:{energy:1},gain:{water:5+(e.recycle||0)}},
      {id:'power',name:'Run dynamo',icon:'energy',cost:{materials:2},gain:{energy:4}},
      {id:'recover',name:'Salvage parts',icon:'materials',cost:{energy:1},gain:{materials:3+(e.scrap||0)}},
      {id:'insulate',name:'Insulate vault',icon:'shield',cost:{materials:4},gain:{},benefit:'−1 heat / night'},
      {id:'rest',name:'Serve hot meals',icon:'morale',cost:{food:1,water:1},gain:{morale:14}}
    ].map(a=>{
      let reason='';
      if(a.id==='insulate'&&s.insulated)reason='Installed';
      else if(a.id==='rest'&&s.morale===100)reason='Full morale';
      else if(!s.actions)reason='No shifts left';
      else for(const [k,n] of Object.entries(a.cost))if(s.stock[k]<n){reason='Need '+n+' '+k;break}
      if(a.gain.morale)a.gain.morale=Math.min(100-s.morale,a.gain.morale);
      return {...a,reason};
    });
  }
  function expense(s,g=s) {
    const e=s.weather[s.day-1];
    return {energy:1+(e.heat||0)-Number(g.insulated),food:3+(e.food||0),water:2+(e.water||0)};
  }
  function goal(s){return 9+s.day+(s.weather[s.day-1].demand||0)}
  // Governors respond to their own stocks and the last public result. No access to the player's bid or dispatch.
  function contribution(s,g) {
    if(!alive(g))return 0;
    const last=s.history.at(-1)?.status==='Strained';
    const base=1+Number(g.variation>0)+Number(g.variation===3&&s.day>=3);
    const policy=[Number(last),-Number(!last&&g.variation===1),Number(g.variation===0),Number(s.day>=4&&g.variation===2)][g.style];
    const available=Math.max(0,g.stock.energy-Math.max(expense(s,g).energy,g.style===1?3:1));
    return clamp(base+policy-Number(g.stress||g.morale<35)+Number(g.trust>0&&g.variation===1)+Number(g.response),0,Math.min(3,available));
  }
  function outlook(s) {
    let likely=0,others=0;
    s.governors.forEach((g,i)=>{
      if(!alive(g))return;
      if(human(s,i))others++;
      else likely+=contribution(s,g);
    });
    const label=likely<=7?'Low':likely<=9?'Fair':'Strong';
    const low={Low:0,Fair:8,Strong:10}[label];
    const high=Math.min({Low:7,Fair:9,Strong:15}[label],3*s.governors.filter((g,i)=>!human(s,i)&&alive(g)).length);
    return {outlook:others?'Open':label,range:[low,high+others*4]};
  }
  function size(s,i) {
    if(human(s,i)||!alive(s.governors[i]))return 0;
    const d=districts[i],g=citizen(s,s.active);
    return d.give==='morale'?Math.min(100-g.morale,d.size):Math.min(d.size,Math.max(0,s.governors[i].stock[d.give]-2));
  }
  function receive(s,k,n){if(k==='morale')s.morale=Math.min(100,s.morale+n);else s.stock[k]+=n}
  function describe(values){return Object.entries(values).map(([k,n])=>n+' '+k).join(', ')}
  function doWork(s,id) {
    const a=work(s).find(x=>x.id===id);
    if(!a||a.reason)throw Error(a?.reason||'Unknown job');
    for(const [k,n] of Object.entries(a.cost))s.stock[k]-=n;
    for(const [k,n] of Object.entries(a.gain))receive(s,k,n);
    if(id==='insulate')s.insulated=true;
    if(id==='repair'){s.integrity++;s.repaired=true}
    s.actions--;
    s.log.unshift({day:s.day,title:a.name,body:'Spent '+describe(a.cost)+'. '+(id==='repair'?'Furnace repaired. No more repair kits.':a.benefit?'Heating reduced by 1 every night.':'Received '+describe(a.gain)+'.')});
  }
  function trade(s,i,bid) {
    const a=citizen(s,s.active);
    if(a.trade||!Number.isInteger(i)||!districts[i])throw Error('Trade unavailable');
    const d=districts[i],g=s.governors[i],n=size(s,i);
    if(!n||!Number.isInteger(bid)||bid<1||bid>4||a.stock[d.take]<bid)throw Error('Invalid bid');
    const accepted=bid>=g.ask;
    if(accepted){
      a.stock[d.take]-=bid;g.stock[d.take]+=bid;
      if(d.give!=='morale')g.stock[d.give]-=n;
      receive(a,d.give,n);
      g.trust=1;
    }
    const body=accepted?'Sent '+bid+' '+d.take+' for '+n+' '+d.give+'.':'They declined '+bid+' '+d.take+'. You kept your supplies.';
    a.trade={i,accepted,body};
    s.log.unshift({day:s.day,owner:s.active,title:d.name+' · '+(accepted?'Accepted':'Refused'),body});
  }
  // The buyer remains active while the second player reviews the two lots on a neutral screen.
  function propose(s,i,give,take){
    const a=citizen(s,s.active);
    if(!Number.isInteger(i)||i<0||i>5||i===s.active||!human(s,i)||!alive(citizen(s,i))||
      a.trade||give===take||!resources.includes(give)||!resources.includes(take)||a.stock[give]<2)throw Error('Invalid swap');
    s.pending={from:s.active,to:i,give,take};
  }
  function canSign(s){
    const {to,take}=s.pending;
    const locked=s.orders[to];
    const held=take==='energy'&&locked?locked.amount+Number(locked.pledge):0;
    return citizen(s,to).stock[take]>=2+held;
  }
  function sign(s,yes){
    if(typeof yes!=='boolean'||(yes&&!canSign(s)))throw Error('Cannot release reserved supplies');
    const {from,to,give,take}=s.pending;
    const a=citizen(s,from),b=citizen(s,to);
    if(yes){
      a.stock[give]-=2;b.stock[give]+=2;
      b.stock[take]-=2;a.stock[take]+=2;
    }
    const body=yes?districtName(from)+' traded 2 '+give+' for 2 '+take+' from '+districtName(to)+'.':districtName(to)+' declined the swap. No supplies moved.';
    a.trade={i:to,accepted:yes,direct:true,body};
    for(const owner of [from,to])s.log.unshift({day:s.day,owner,title:'Player exchange',body});
    s.pending=null;
  }
  function contact(s,i,kind,k) {
    const a=citizen(s,s.active),g=citizen(s,i);
    if(!Number.isInteger(i)||!g||a.contact||i===s.active||!alive(g))throw Error('Channel unavailable');
    let body;
    if(kind==='give'&&resources.includes(k)&&a.stock[k]>=2){
      a.stock[k]-=2;g.stock[k]+=2;
      if(!human(s,i)){g.trust=1;g.stress=false}
      g.morale=Math.min(100,g.morale+8);
      body=districtName(s.active)+' delivered 2 '+k+' to '+districtName(i)+'. Morale improved.';
    }else if(kind==='ask'&&!human(s,i)&&resources.includes(k)&&g.stock[k]>=(expense(s,g)[k]||0)+2){
      g.stock[k]-=2;a.stock[k]+=2;
      body=districtName(i)+' released 2 '+k+' to '+districtName(s.active)+'.';
    }else if(kind==='rally'&&!human(s,i)&&!g.response&&g.stock.materials>=1&&contribution(s,g)<3){
      const before=contribution(s,g);
      g.response=true;
      if(contribution(s,g)<=before)throw Error('No spare fuel');
      g.stock.materials--;
      body=districtName(i)+' boosted its fuel order. Shortages can still affect delivery.';
    }else throw Error('Order unavailable');
    a.contact=body;announce(s,'Council radio',body);
  }
  function settle(s,g,ok){
    const cost=expense(s,g),before=g.people,mood=g.morale,missing={};
    for(const [k,n] of Object.entries(cost)){
      if(g.stock[k]<n)missing[k]=n-g.stock[k];
      g.stock[k]=Math.max(0,g.stock[k]-n);
    }
    const gap=Object.values(missing).reduce((a,b)=>a+b,0);
    g.people=Math.max(0,g.people-(ok?0:3)-gap*2);
    g.morale=clamp(g.morale+(ok?3:-12)-gap*8,0,100);
    g.lost=before-g.people;
    return {cost,missing,lost:g.lost,mood:g.morale-mood};
  }
  function resolve(s,amount,pledge) {
    const actor=citizen(s,s.active);
    if(!Number.isInteger(amount)||amount<0||amount>Math.min(4,actor.stock.energy)||typeof pledge!=='boolean'||
      (pledge&&(!actor.pledge||amount>=Math.min(4,actor.stock.energy))))throw Error('Invalid dispatch');
    s.orders[s.active]={amount,pledge};
    const next=s.turns.find(i=>!s.orders[i]);
    if(next!==undefined){s.active=next;return}
    const need=goal(s);
    let total=0;
    for(let i=0;i<6;i++){
      const g=citizen(s,i),gift=s.orders[i]?.amount??contribution(s,g);
      total+=gift;g.stock.energy-=gift;
    }
    // Rotate pledge priority through the human seats. Only draw enough cells to fill the gap.
    for(let j=0;j<s.turns.length;j++){
      const i=s.turns[(j+s.day-1)%s.turns.length],order=s.orders[i];
      order.extra=Number(order.pledge&&total<need);
      const g=citizen(s,i);
      if(order.pledge)g.pledge=false;
      total+=order.extra;g.stock.energy-=order.extra;
    }
    s.active=vault;
    const ok=total>=need;
    if(!ok)s.integrity--;
    const status=!s.integrity?'Blackout':ok?'Steady':'Strained';
    const outcome=settle(s,s,ok);
    let othersLost=0;
    s.governors.forEach((g,i)=>{
      if(!alive(g))return;
      const result=settle(s,g,ok);
      othersLost+=result.lost;
      if(!alive(g))announce(s,'District offline',districtName(i)+' shut down. Its supplies and furnace support are gone.');
    });
    const mine=s.orders[vault];
    const impact=s.players>1?'The council lost '+(othersLost+outcome.lost)+' people across all districts.':ok
      ? (total-mine.amount-mine.extra>=need?'The other districts covered demand without your fuel.'
        : mine.extra?'Your pledged cell kept the furnace running.':'Your delivery prevented a furnace failure.')
      : total-mine.amount+4<need?'Even a full shipment could not have kept the heat on.'
        :'A larger shipment could have kept the heat on.';
    const report={day:s.day,need,...mine,...outcome,status,impact,othersLost};
    s.history.push(report);s.report=report;
    announce(s,'Furnace · '+status,impact+' '+(s.players===1?othersLost+' lost outside the vault.':''));
    for(const i of s.turns){
      const o=s.orders[i];
      s.log.unshift({day:s.day,owner:i,title:'Dispatch',body:'Sent '+(o.amount+o.extra)+' energy.'});
    }
    if(!s.integrity)s.ended='blackout';
    else if(!alive(s))s.ended='deserted';
    else if(s.day===5)s.ended=s.stock.energy<2?'sacrifice':s.people<20||s.morale<50||s.governors.some(g=>!alive(g))?'survivors':'dawn';
  }
  function act(state,order){
    const s=copy(state);
    if(s.ended)throw Error('Winter is over');
    if(s.pending){
      if(order.type!=='sign')throw Error('Waiting for trade approval');
      sign(s,order.approve);
    }else if(s.report){
      if(order.type!=='next')throw Error('Read the night report');
      s.report=null;s.day++;morning(s);
    }else if(order.type==='work'){
      const a=citizen(s,s.active),local={...s,...a};
      doWork(local,order.id);
      for(const field of ['actions','morale','insulated'])a[field]=local[field];
      s.repaired=local.repaired;s.integrity=local.integrity;
      s.log[0].owner=s.active;
    }else if(order.type==='trade')trade(s,order.district,order.bid);
    else if(order.type==='swap')propose(s,order.district,order.give,order.take);
    else if(order.type==='contact')contact(s,order.district,order.kind,order.resource);
    else if(order.type==='dispatch')resolve(s,order.amount,order.pledge);
    else throw Error('Unknown order');
    return s;
  }
  function seat(s,d,i){
    const g=citizen(s,i),online=alive(g),bot=!human(s,i),want=online?needs(s,g):null;
    const trouble=g.morale<40||g.people<16;
    const status=!online?'Offline':trouble?'Critical':want?'Needs '+want:'Stable';
    const canRally=online&&bot&&!g.response&&g.stock.materials>0&&contribution(s,{...g,response:true})>contribution(s,g);
    const spare=online&&bot?resources.filter(k=>g.stock[k]>=(expense(s,g)[k]||0)+2):[];
    return {...d,size:size(s,i),trusted:!!g.trust,delegate:delegates[i],online,bot,people:g.people,morale:g.morale,
      status,want,lost:g.lost,canRally,spare,insulated:g.insulated,locked:!!s.orders[i]};
  }
  function view(s){
    if(s.pending){
      const {from,to,give,take}=s.pending;
      return {day:s.day,players:s.players,pending:{from:districtName(from),to:districtName(to),give,take,canSign:canSign(s)}};
    }
    const {day,integrity,history,ended,players,active,news}=s;
    const a=citizen(s,active),shared=s.report&&players>1;
    const {actions,trade,stock,insulated,people,morale,pledge,contact}=a;
    const publicNight=({day,status,impact,othersLost,lost})=>({day,status,impact,othersLost,lost});
    const log=s.log.filter(row=>row.owner===undefined||(!shared&&row.owner===active));
    const council=districtsAll.map((d,i)=>seat(s,d,i));
    return copy({day,actions,trade:shared?null:trade,stock:shared?{}:stock,integrity,insulated,people,morale,
      players,active,news,council,contact:shared?null:contact,turn:s.turns.indexOf(active)+1,seatCount:s.turns.length,
      history:players>1?history.map(publicNight):history,report:shared?publicNight(s.report):s.report,ended,log,pledge,
      jobs:s.report?[]:work({...s,...a}),cost:expense(s,a),temperature:temps[day-1],need:goal(s),event:s.weather[day-1],
      ...(s.report?{outlook:null}:outlook(s)),districts:council.slice(0,5)});
  }
  root.Winter={create,act,view,names,resources, districtsAll,delegates,work,expense,goal,temps,forecast:[start,...events]};
})(globalThis);
