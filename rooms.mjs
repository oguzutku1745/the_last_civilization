import {randomBytes,randomInt} from 'node:crypto';
import './engine.js';
const {create,view,act}=globalThis.Winter;
const seat=i=>i===0?5:i-1;
const index=i=>(i+1)%6;
const token=()=>randomBytes(24).toString('base64url');
const fresh=()=>randomInt(2**32);
const away=45000;
const requireRoom=(condition,message)=>{if(!condition)throw Error(message)};
function member(name,now){
  name=typeof name==='string'?name.trim():'';
  requireRoom(/^[\p{L}\p{M}\p{N} _.-]{1,18}$/u.test(name),'Use 1–18 letters, spaces or numbers.');
  return {name,token:token(),seen:now,ready:false,serial:0};
}
const seatNames=[...view(create(0)).council].map(d=>d.name);
export const roomNames=Array.from({length:6},(_,i)=>seatNames[seat(i)]);

export class Room {
  constructor(name,now=Date.now()){
    this.id=randomBytes(12).toString('hex');
    this.members=[member(name,now)];
    this.revision=1;this.updated=now;
    this.game=null;this.swapUntil=0;this.round=0;
  }
  join(name,now=Date.now()){
    requireRoom(!this.game,'This winter already started. Ask the host for a new room.');
    requireRoom(this.members.length<6,'All six seats are taken.');
    const m=member(name,now);
    requireRoom(!this.members.some(x=>x.name.toLowerCase()===m.name.toLowerCase()),'That name is taken. Pick another.');
    this.members.push(m);this.change(now);
    return m;
  }
  change(now){this.updated=now;this.revision++}
  player(key,now){
    const who=this.members.find(m=>m.token===key);
    requireRoom(who,'This browser has no seat here. Open the original invite to join.');
    who.seen=now;
    return who;
  }
  begin(now){
    this.game=create(fresh(),this.members.length);
    this.round++;
    for(const m of this.members)m.ready=false;
    this.change(now);
  }
  advance(now){
    if(!this.game.report||this.game.ended)return;
    const living=this.members.filter((m,j)=>{
      const g=j?this.game.governors[j-1]:this.game;
      return g.people&&g.morale;
    });
    if(!living.some(m=>m.ready)||!living.every(m=>m.ready||now-m.seen>=away))return;
    this.game=act(this.game,{type:'next'});
    for(const m of this.members)m.ready=false;
    this.change(now);
  }
  // Missing players keep their seats. Remaining shifts are used for necessities before dispatch.
  substitute(i){
    let s={...this.game,active:i};
    for(let n=0;n<2;n++){
      const v=view(s),k=v.stock;
      if(!v.actions)break;
      const jobs=[k.water<v.cost.water?'filter':'',k.food<v.cost.food?'grow':'',k.energy<5?'power':'',
        k.materials<2?'recover':'',!v.insulated?'insulate':'','power','filter'];
      const id=jobs.find(id=>v.jobs.some(job=>job.id===id&&!job.reason));
      if(!id)break;
      s=act(s,{type:'work',id});
    }
    const v=view(s),amount=Math.max(0,Math.min(v.stock.energy-v.cost.energy,4,Math.ceil(v.need/v.council.filter(c=>c.online).length)));
    this.game=act(s,{type:'dispatch',amount,pledge:false});
    const message={day:s.day,title:'Relief governor',body:seatNames[i]+' was away. A relief governor finished the shift.'};
    this.game.log.unshift(message);this.game.news.unshift(message);
  }
  tick(now=Date.now()){
    if(!this.members.length)return;
    if(!this.game){
      const host=this.members[0];
      if(now-host.seen>=away&&this.members.some(m=>now-m.seen<away)){
        this.members=this.members.filter(m=>now-m.seen<away);
        this.change(now);
      }
      return;
    }
    if(this.game.ended)return;
    if(this.game.pending&&now>=this.swapUntil){
      this.game=act(this.game,{type:'sign',approve:false});this.change(now);
    }
    if(this.game.report){this.advance(now);return}
    if(this.game.pending||!this.members.some(m=>now-m.seen<away))return;
    for(const i of this.game.turns){
      if(this.game.report)break;
      if(!this.game.orders[i]&&now-this.members[index(i)].seen>=away){
        this.substitute(i);this.change(now);
      }
    }
  }
  command(m,request,now=Date.now()){
    const n=this.members.indexOf(m),i=seat(n);
    requireRoom(n>=0,'Seat unavailable.');
    requireRoom(request.serial===m.serial&&request.round===this.round,'Your room changed. Please try again.');
    const o=request.order;
    requireRoom(o&&typeof o.type==='string','Missing order.');
    if(o.type==='begin'){
      requireRoom(n===0&&!this.game,'Only the host can start the winter.');
      this.members=this.members.filter(x=>now-x.seen<away);
      this.begin(now);
    }else if(o.type==='leave'&&!this.game){
      this.members.splice(n,1);
    }else{
      const s=this.game;
      requireRoom(s,'Wait for the host to start.');
      requireRoom(request.day===s.day,'A new day has started.');
      if(s.ended){
        requireRoom(o.type==='rematch'&&n===0,'Only the host can start another winter.');
        this.begin(now);
      }else if(s.pending){
        const {from,to}=s.pending;
        requireRoom((i===to&&o.type==='sign')||(i===from&&o.type==='cancel'),'Wait for the open trade.');
        requireRoom(request.swap===this.swapId,'That offer is closed.');
        this.game=act(s,{type:'sign',approve:o.type==='sign'?o.approve:false});
      }else if(s.report){
        requireRoom(o.type==='next','Review the results first.');
        m.ready=true;this.advance(now);
      }else{
        requireRoom(s.turns.includes(i)&&!s.orders[i],'Your district cannot issue more orders today.');
        requireRoom(['work','trade','swap','contact','dispatch'].includes(o.type),'Unavailable order.');
        // Apply to the latest shared state. The browser never supplies its own seat, totals or outcomes.
        if(o.type==='trade'||o.type==='contact'){
          const peer=view({...s,active:i}).council[o.district];
          requireRoom(peer&&o.district!==i,'Select another district.');
          if(o.type==='trade')requireRoom(o.quantity===peer.size,'The available trade quantity changed. Review it again.');
        }
        this.game=act({...s,active:i},o);
        if(this.game.pending){this.swapUntil=now+45000;this.swapId=token()}
      }
    }
    m.serial++;
    this.change(now);
  }
  snapshot(m,now=Date.now()){
    const n=this.members.indexOf(m),i=seat(n),s=this.game;
    const members=this.members.map((p,j)=>({
      name:p.name,seat:seat(j),district:roomNames[j],here:now-p.seen<away,
      ready:p.ready,locked:!!s?.orders[seat(j)],out:!!(s&&!s.turns.includes(seat(j)))
    }));
    const data={id:this.id,host:n===0,me:i,members,serial:m.serial,revision:this.revision,round:this.round};
    if(!s)return {...data,districts:roomNames};
    const game=view({...s,pending:null,active:i});
    game.council.forEach((g,j)=>{if(!g.bot)g.delegate=members[index(j)].name});
    data.game=game;
    data.locked=!!s.orders[i]||!s.turns.includes(i);
    if(s.pending){
      const {from,to}=s.pending;
      if(i===from||i===to){
        const offer=view(s).pending;
        data.offer={id:this.swapId,role:i===to?'receive':'send',from:offer.from,to:offer.to,give:offer.give,take:offer.take};
        if(i===to)data.offer.canSign=offer.canSign;
      }else data.offer={role:'wait'};
    }
    return data;
  }
}
