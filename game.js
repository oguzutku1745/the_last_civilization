'use strict';
const {create, act, view, names, resources}=Winter;
const online=window.RoomPlay;
const onchain=!!document.documentElement.dataset.furnace;
const $=id=>document.getElementById(id);
const paths={
  music:'M9 17V5l12-3v13M9 9l12-3M9 17a3.5 2.8 0 1 1-7 0 3.5 2.8 0 1 1 7 0Zm12-2a3.5 2.8 0 1 1-7 0 3.5 2.8 0 1 1 7 0Z',
  council:'M3 19v-2q0-3 4-3m14 5v-2q0-3-4-3M7 21v-2q0-5 5-5t5 5v2M12 5a3 3 0 1 1 0 6 3 3 0 1 1 0-6ZM5 8a2 2 0 1 1 0 4 2 2 0 1 1 0-4Zm14 0a2 2 0 1 1 0 4 2 2 0 1 1 0-4Z',
  energy:'M14 2 4 14h7l-1 8 10-12h-7z',
  food:'M4 21 18 7m-6 6c-6 1-7-3-7-7 4 0 7 3 7 7Zm-4 4c-4 0-6-2-6-6m14-2c-4 0-6-3-6-7 4 0 6 3 6 7Zm-1 1q-1-8 7-8 0 7-7 8Zm-3 3q2 6 9 2-2-5-9-2Zm-4 4q2 6 9 2',
  water:'M12 2C10 6 5 10 5 15a7 7 0 0 0 14 0c0-5-5-9-7-13ZM8.5 15q0 2.5 2.5 3.5',
  materials:'m2 8 10-5 10 5-10 5zM2 12l10 5 10-5M2 16l10 5 10-5',
  morale:'M12 21C9 18 2 14 2 8.5 2 3 9 1 12 7c3-6 10-4 10 1.5C22 14 15 18 12 21Z',
  people:'M11 8a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0ZM2 20v-1a5.5 5.5 0 0 1 11 0v1Zm13-15a3.5 3.5 0 0 1 0 7m1 2a5 5 0 0 1 6 5v1h-5',
  shield:'m12 2 8 3v6q0 7-8 11-8-4-8-11V5Zm-4 9 3 3 5-5',
  sprout:'M12 22v-6Q12 6 22 6q0 9-10 9M12 12Q12 3 2 3q0 9 10 9',
  clinic:'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z',
  fire:'M12 2c1 6-7 7-7 13a7 7 0 1 0 14 0Q19 11 17 9l-2 3q2-6-3-10Zm0 20q-6-2 0-8 6 6 0 8Z',
  next:'m9 6 6 6-6 6',right:'M3 12h17m-7-7 7 7-7 7',back:'M21 12H4m7-7-7 7 7 7',
  snow:'M12 2v20M3.3 7l17.4 10m0-10L3.3 17M9 4l3 3 3-3M9 20l3-3 3 3M4 10l4-1-1-4m10 0-1 4 4 1M4 14l4 1-1 4m10 0-1-4 4-1',
  log:'M5 3h14v18H5zM3 7h3m-3 5h3m-3 5h3M10 8h5m-5 4h5m-5 4h3',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM9 9a3 3 0 1 1 5 2.3q-2 1-2 3m0 3v.2',
  restart:'M4 11a8 8 0 1 1 2 7M4 5v6h6',close:'M5 5l14 14M19 5 5 19',
  radio:'M3 10v4m4-8v12m5-16v20m5-15v10m4-7v4',
  trade:'M3 7h17l-4-4M21 17H4l4 4',
  check:'m4 12 5 5L20 6',plus:'M4 12h16M12 4v16',minus:'M4 12h16',
  sound:'M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8m3-11q7 7 0 14',
  muted:'M3 9h4l5-5v16l-5-5H3zM16 9l6 6m-6 0 6-6',
  work:'M4 6h16v14H4zM9 6V3h6v3m-11 5q8 3 16 0M12 11v4',
  warning:'m12 3 10 18H2zM12 9v5m0 3v.1'
};
const icon=(k,sz=18)=>'<svg class="icon '+k+'" aria-hidden="true" width="'+sz+'" height="'+sz+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[k]+'"/></svg>';
const logo='<svg width="43" height="43" viewBox="0 0 44 44" fill="currentColor" aria-hidden="true"><path d="M22 1 2 37h6L22 12l14 25h6zM22 19 11 39h6l5-9 5 9h6z"/><path d="M20 38h4v4h-4z"/></svg>';
const two=x=>String(x).padStart(2,'0');
const unit=(k,n,prefix='')=>'<span class="unit" title="'+names[k]+'" aria-label="'+prefix+n+' '+k+'">'+icon(k,16)+prefix+n+(k==='morale'?'%':'')+'</span>';
const units=(values,sign='')=>Object.entries(values).filter(([,n])=>n).map(([k,n])=>unit(k,n,sign)).join('');
const tool=(key,title,i=key)=>'<button data-cmd="'+key+'" class="tool" aria-label="'+title+'" title="'+title+'">'+icon(i,20)+'</button>';
const action=(cmd,txt,cls='primary',disabled=false)=>'<button class="'+cls+'" data-cmd="'+cmd+'" '+(disabled?'disabled':'')+'>'+txt+'</button>';
const textList=obj=>Object.entries(obj).map(([k,n])=>n+' '+k).join(', ');
const key='last-civilization-winter-v2';
const seed=()=>crypto.getRandomValues(new Uint32Array(1))[0];
let saved=true,hasRun=false;
function read(){
  try{
    const s=JSON.parse(localStorage.getItem(key));
    if(s?.version===2&&s.day>=1&&s.day<=5){view(s);hasRun=true;return s}
  }catch{}
  return create(seed());
}
let state=onchain?null:read(),v=onchain?{}:view(state);
let tab=v.report?'report':'work',district=-1,bid=2,send=0,pledge=false,sound=false;
let noticeTimer,audio,undo=null,players=state?.players||1;
let selectedResource='food',swapGive='food',swapTake='energy';
const shared=()=>(v.verified||v.players>1)&&!!v.report;
const disclosure=$('disclosure').innerHTML;
const home=()=>document.body.classList.contains('lobby');
// The first menu interaction unlocks browser audio. A click on mute must remain silent.
document.addEventListener('pointerdown',e=>{
  if(home()&&!e.target.closest('[data-cmd="music"]'))WinterMusic.start();
},{once:true});
function welcome(){
  if(onchain&&!online?.menu){$('welcome').textContent='Game connection failed. Reload to try again.';return}
  $('welcome').innerHTML='<div class="intro">'+logo+'<small>Underground survival &nbsp; / &nbsp; '+(online?.network||'Local play')+'</small>'+
    '<h1>The last<br>Civilization</h1><p>Six districts. Five nights. One furnace.</p>'+
    (onchain?online.menu():(hasRun?action('continue','Continue · Day '+v.day+' / 5 '+icon('right')):'')+
    '<div class="row"><label for="seats">Human players</label><select id="seats">'+
    [1,2,3,4,5,6].map(n=>'<option value="'+n+'" '+(n===players?'selected':'')+'>'+n+(n===1?' · Solo':' · Pass & play')+'</option>').join('')+'</select></div>'+
    '<p class="seatinfo" id="seatinfo">'+seatInfo()+'</p>'+
    action('start',hasRun?'New winter':'Begin winter '+icon('right'),hasRun?'secondary':'primary')+
    (online?action('online','Create online room '+icon('council'),'secondary'):''))+
    '<div class="lobbyTools">'+action('music',icon('music')+' Music '+(WinterMusic.enabled?'on':'off'),'plain')+action('help',icon('help')+' How to play','plain')+'</div>'+disclosure+'</div>';
}
function seatInfo(){
  return players===1?'You lead the Seed Vault. Five governors act independently.':'Share this screen. Each player takes a private turn. '+(6-players)+' computer governors.';
}
function enter(resume){
  document.body.classList.remove('lobby');$('welcome').hidden=true;
  WinterMusic.start();
  if(!resume)newRun(false,players);
  hasRun=true;
  if(v.pending)return signScreen();
  render();
  if(v.players>1&&!v.report)handoff();
}
function signScreen(){
  const o=v.pending;
  document.body.classList.add('passing');
  modal('Pass to '+o.to,'<p>'+o.from+' has a trade proposal. Only the receiving player should review it.</p>'+action('inspect','Review offer'));
  $('modal').querySelector('[data-cmd="close"]').remove();
}
function handoff(){
  document.body.classList.add('passing');
  modal('Pass the controls','<h3>Player '+(v.active===5?1:v.active+2)+' · '+v.council[v.active].name+'</h3><p>Day '+v.day+' of 5. Only the next governor should view this turn.</p>'+action('ready','Take control '+icon('right')));
  $('modal').querySelector('[data-cmd="close"]').remove();
}
$('modal').addEventListener('cancel',e=>{if(document.body.classList.contains('passing'))e.preventDefault()});
function musicButton(){
  return '<button class="tool '+(WinterMusic.enabled?'activeMusic':'silent')+'" data-cmd="music" title="Background music · '+(WinterMusic.enabled?'On':'Off')+'" aria-label="Toggle background music" aria-pressed="'+WinterMusic.enabled+'">'+icon('music',19)+'</button>';
}
function save(){
  try{localStorage.setItem(key,JSON.stringify(state));saved=true}catch{saved=false}
}
function noise(long=false){
  if(!sound||!window.AudioContext)return;
  try{
    audio??=new AudioContext();
    if(audio.state==='suspended')audio.resume();
    const length=audio.sampleRate*(long?0.65:0.065);
    const b=audio.createBuffer(1,length,audio.sampleRate),x=b.getChannelData(0);
    for(let i=0;i<x.length;i++)x[i]=(Math.random()*2-1)*Math.exp(-6*i/length);
    const src=audio.createBufferSource(),f=audio.createBiquadFilter(),g=audio.createGain();
    src.buffer=b;f.type='lowpass';f.frequency.value=long?240:950;g.gain.value=long?0.65:0.25;
    src.connect(f).connect(g).connect(audio.destination);src.start();
  }catch{sound=false}
}
function notice(msg){
  clearTimeout(noticeTimer);
  $('notice').textContent=msg;
  $('notice').classList.add('visible');
  noticeTimer=setTimeout(()=>$('notice').classList.remove('visible'),2700);
}
function hud(){
  const stats={...v.stock,people:v.people,morale:v.morale};
  const overview=shared()?'<strong>City report · '+v.council.filter(d=>d.online).length+' districts online</strong>':'';
  $('hud').innerHTML='<button class="brand" data-cmd="menu" title="Main menu">'+logo+'<span class="wordmark"><span>THE LAST</span>CIVILIZATION</span></button><div class="stats">'+(overview||
    Object.entries(stats).map(([k,n])=>'<div class="stat '+(n<(v.cost[k]??0)?'short':'')+'">'+icon(k,24)+'<div><small>'+(names[k]||'People')+'</small><b>'+n+(k==='morale'?'%':'')+'</b></div></div>').join(''))+
    '</div><div class="tools">'+musicButton()+tool('sound',sound?'Mute effects':'Enable effects',sound?'sound':'muted')+tool('log','Winter log')+tool('help','How to play')+(online?.active?tool('netRoom','View room','people'):tool('restart','New winter'))+'</div>';
}
const zones=[[1,19,31,20],[1,43,32,23],[2,70,30,20],[70,19,29,20],[70,43,29,19],[65,69,34,21],[41,14,13,50]];
const locations=[[16,39],[16,66],[16,90],[84,39],[84,62],[84,90],[47.6,64]];
function rooms(){
  const items=[...v.council,{name:'Furnace',give:'fire'}];
  $('rooms').innerHTML=items.map((d,i)=>{
    const chosen=(tab==='work'&&i===v.active)||(['trade','council'].includes(tab)&&i===district);
    const cmd=i===6?'furnace':i===v.active?'work':'seat:'+i;
    const title=(i===v.active?'Manage ':'Inspect ')+d.name+(d.status?' · '+d.status:'');
    const signal=i===6?'':'<i class="signal '+tone(d)+'"></i>';
    const [x,y,w,h]=zones[i];
    return '<button tabindex="-1" aria-hidden="true" class="area" title="'+title+'" data-cmd="'+cmd+'" style="left:'+x+'%;top:'+y+'%;width:'+w+'%;height:'+h+'%"></button><button class="room '+(chosen?'chosen':'')+'" title="'+title+'" aria-label="'+title+'" data-cmd="'+cmd+'" style="left:'+locations[i][0]+'%;top:'+locations[i][1]+'%">'+icon(i===4?'clinic':d.give,15)+d.name+signal+icon('next',13)+'</button>';
  }).join('');
}
function world(){
  window.sceneState(v.history.at(-1)?.status,v.council.map(d=>!d.online));
  const cockpit=tab==='furnace'||tab==='report',dark=v.ended==='blackout';
  $('map').hidden=cockpit;$('cockpit').hidden=!cockpit;
  $('world').className=dark?'blackout':v.history.at(-1)?.status==='Strained'?'strain':'';
  $('weather').innerHTML='<div class="date"><span>DAY</span> '+two(v.day)+'<em>/ 05</em></div><div class="event"><b>'+v.event.title+'</b><p>'+v.event.text+'</p></div><div class="temp">'+icon('snow',22)+' −'+v.temperature+'°C</div>';
  if(cockpit){
    const src='design/shaft/'+(dark?'dark':'booth')+'.png';
    if($('cockpit').firstElementChild.getAttribute('src')!==src)$('cockpit').firstElementChild.src=src;
    $('readout').innerHTML='<div><small>'+ (v.verified&&v.report?'Private report':shared()?'Council report':'Station '+two(v.active+1)+' &nbsp; / &nbsp; '+v.council[v.active].name)+'</small><strong>'+(v.report?'Furnace '+v.report.status:v.emergency?'Emergency · '+v.risk:v.risk?'Initial · '+v.risk:'Dispatch console')+'</strong></div><div class="reserve" '+(shared()?'hidden':'')+'><small>Energy reserve &nbsp; '+v.stock.energy+'</small><div class="cells">'+Array.from({length:Math.min(24,v.stock.energy||0)},(_,i)=>{
      if(i>=4||v.report||online?.blocked)return '<i></i>';
      const n=send===i+1?i:i+1;
      return '<button class="'+(i<send?'sent':i===send&&pledge?'maybe':'')+'" data-cmd="send:'+n+'" aria-label="Set dispatch to '+n+'" title="Send '+n+'"></button>';
    }).join('')+'</div></div>'+(v.report||online?.blocked?'':action('dispatch',icon('right',28),'lever').replace('<button','<button title="Dispatch" aria-label="Review dispatch"'));
  }else rooms();
  const damage=v.report?0:resources.reduce((a,k)=>a+Math.max(0,(v.cost[k]||0)-v.stock[k]),0);
  $('brief').innerHTML='<div class="briefrow"><div><small>Furnace integrity</small><div class="health">'+[0,1,2].map(n=>'<i class="'+(n<v.integrity?'lit':'')+'"></i>').join('')+'<b>'+v.integrity+' / 3</b></div></div>'+
    '<div><small>'+(v.report?'City demand':'Needed tonight')+'</small><div class="inline">'+icon('fire',19)+'<b>'+v.need+'</b> energy</div></div>'+
    '<div><small>District upkeep</small><div class="inline">'+units(v.cost)+'</div></div></div>'+
    '<div class="ticker">'+icon('radio',18)+'<span>'+(v.report?v.report.impact||'Night '+v.day+' recorded.':v.emergency?'One emergency decision per governor. The initial reading stays fixed.':v.risk?'Initial supply · '+v.risk+'. Waiting for the final night proof.':damage?'Upkeep shortfall of '+damage+'. Restore supplies before dispatch.':tab==='furnace'?'Other districts keep their contributions private.':v.day===1&&v.actions===2&&!v.trade?'Select a district for its needs, aid and trade. Check Council for updates.':v.log[0].title+' — '+v.log[0].body)+'</span></div>';
}
function nav(){
  return '<nav aria-label="Daily decisions">'+[['work','Work'],['council','Council'],['trade','Trade'],['furnace','Furnace']].map(([k,label])=>'<button data-cmd="'+k+'" '+(tab===k?'aria-current="page"':'')+'>'+icon(k==='furnace'?'fire':k,17)+label+'</button>').join('')+'</nav>';
}
function heading(eyebrow,title,desc){
  return '<div class="heading"><small>'+eyebrow+'</small><h2>'+title+'</h2><p>'+desc+'</p></div>';
}
const foot=(html)=>'<div class="foot">'+html+'</div>';
function work(){
  const list=v.jobs.map(a=>{
    const installed=a.id==='insulate'&&v.insulated;
    const hint=a.name+' · costs '+textList(a.cost)+' · '+(a.benefit||'gain '+textList(a.gain));
    return '<button class="job" data-cmd="job:'+a.id+'" title="'+(a.reason||hint)+'" aria-label="'+hint+'" '+(a.reason?'disabled':'')+'><span class="jobname">'+icon(a.icon,20)+a.name+'</span><span class="cost">'+units(a.cost,'−')+'</span><span class="gain">'+(installed?'Installed':a.reason?.startsWith('Need')?a.reason:a.benefit||units(a.gain,'+'))+'</span></button>';
  }).join('');
  return heading('District '+two(v.active+1)+' &nbsp; / &nbsp; '+(v.players>1?'Player '+(v.active===5?1:v.active+2)+' of '+v.players:'Your station'),v.council[v.active].name,v.jobs[0].id==='repair'?'Furnace damage. Use one shift and 3 materials for a repair once per winter.':v.verified&&v.repairPending?'Repair ordered. The city will verify payment before applying tonight’s damage.':'Two shifts, one council action and one bid per day. Send energy before nightfall.')+
    '<div class="row cap"><small>Work orders</small><div class="shift">'+[1,2].map(n=>'<i class="'+(v.actions>=n?'lit':'')+'"></i>').join('')+v.actions+' / 2 shifts</div></div><div class="orders">'+list+'</div>'+
    '<div class="row hint"><span>'+(v.actions?'Each order uses one shift.':'Shifts complete for today.')+'</span>'+(undo?action('undo','Undo last','link'):'')+'</div>'+
    foot((v.contact?'':action('council','District council '+icon('council'),'secondary'))+action('furnace','Review furnace '+icon('right')));
}
function tone(d){return !d.online?'dead':d.status==='Critical'?'critical':d.want?'warn':'good'}
function council(){
  if(district<0){
    const living=v.council.filter(d=>d.online);
    const total=living.reduce((a,g)=>a+g.people,0);
    const news=v.news.find(n=>n.day===v.day&&n.title!==v.event.title);
    return heading(living.length+' / 6 online &nbsp; · &nbsp; '+total+' residents','District council',v.contact||'Select a district to trade or use your daily radio call. Each lost district stops contributing.')+
      '<div class="row cap"><small>District</small><small>People &nbsp; Morale</small></div>'+
      v.council.map((d,i)=>'<button class="delegate" data-cmd="'+(i===v.active?'work':'seat:'+i)+'">'+
        '<i class="signal '+tone(d)+'"></i><div>'+d.name+(i===v.active?' · You':'')+'<p class="'+tone(d)+'">'+d.status+' · '+(d.bot||online?.active?d.delegate:d.locked?'Turn locked':'P'+(i===5?1:i+2))+'</p></div>'+
        '<span>'+d.people+'</span><span>'+d.morale+'%</span>'+icon('next',13)+'</button>').join('')+
      '<div class="wire">'+icon('radio',16)+'<p>'+(news?news.body:'Quiet channels. All requests go through the district radio.')+'</p></div>'+
      foot(action('log','Read winter log '+icon('log'),'secondary'));
  }
  const d=v.council[district],k=selectedResource;
  const intro=!d.online?'This district has gone dark. It cannot trade or supply the furnace.':d.want?(v.verified?'We lost '+d.want+' this morning. Spare supplies could help.':'We need '+d.want+' before nightfall.'):v.verified?'Stock levels are private. Public morale updates after settlement.':'Our essentials are covered for now.';
  const mine=v.stock[k]||0;
  let panel=action('council',icon('back',15)+' All districts','link return')+
    heading((d.bot||online?.active?'Governor '+d.delegate:'Local player '+(district===5?1:district+2))+' &nbsp; / &nbsp; '+d.status,d.name,intro)+
    '<div class="row note"><span class="unit">'+icon('people')+d.people+' people</span><span class="unit">'+icon('morale')+d.morale+'% morale</span></div>';
  if(!d.online)return panel+foot(action('council','Back to council'));
  if(v.verified&&d.locked)return panel+foot(action('council','Dispatch sealed · Back to council'));
  if(v.contact)panel+='<p class="explain">'+v.contact+' Your radio reopens tomorrow.</p>';
  else panel+='<div class="row cap"><small>One call available</small><span>'+mine+' '+k+'</span></div>'+
    '<div class="amount types">'+resources.map(r=>action('resource:'+r,icon(r)+names[r],r===k?'selected':'')).join('')+'</div>'+
    '<div class="call">'+action('give','Send 2 '+k,'secondary',mine<2)+
    (d.bot?action('ask','Request 2','secondary',!d.spare.includes(k)):'')+'</div>'+
    '<p class="fine">Sending aid lifts morale by up to 8. '+(d.bot?'You can request supplies above their nightly needs.':'They can send aid on their turn.')+'</p>'+
    (d.bot?action('rally',d.canRally?'Rally · boost furnace supply':'No extra fuel available','secondary rally',!d.canRally):'');
  return panel+foot(!v.trade&&(!d.bot||d.size)?action('offer:'+district,'Trade with district '+icon('trade')):action('council','Back to council'));
}
const resourceButtons=(cmd,key)=>'<div class="amount types">'+resources.map(k=>action(cmd+':'+k,icon(k)+names[k],k===key?'selected':'')).join('')+'</div>';
function trading(){
  if(!v.council.some((d,i)=>i!==v.active&&d.online&&!(v.verified&&d.locked))&&!v.trade)return heading('Exchange','No available partners','No other districts remain online.')+foot(action('council','Open council'));
  if(v.trade){
    const d=v.council[v.trade.i];
    return heading('Daily exchange &nbsp; / &nbsp; Closed',v.trade.pending?'Swap proposed':v.trade.accepted?'Trade accepted':'Offer declined',v.trade.direct?v.trade.body:d.name+' · '+v.trade.body)+
     '<div class="note">'+(v.trade.pending?'Keep planning while they decide.':v.trade.direct?'Your next bid opens tomorrow.':v.trade.accepted?'The governor now trusts you. Future offers may cost less.':'Your supplies are intact. The exchange reopens tomorrow.')+'</div>'+
     foot(action('work','Return to work','secondary')+action('furnace','Review furnace '+icon('right')));
  }
  if(district<0){
    return heading('Exchange &nbsp; / &nbsp; 1 bid left','Trade floor','Choose a district. You get one offer each day, even if they turn it down.')+
      '<div class="row cap"><small>District</small><small>You receive</small></div>'+
      v.council.map((d,i)=>i===v.active||!d.online||v.verified&&d.locked?'':!d.bot?'<button class="dealer" data-cmd="offer:'+i+'">'+icon('people',21)+'<div>'+d.name+'<p>'+(online?.active?d.delegate:'Local player')+' · 2 for 2</p></div>Swap '+icon('next',17)+'</button>':'<button class="dealer" data-cmd="offer:'+i+'">'+icon(i===4?'clinic':d.give,21)+'<div>'+d.name+'<p>Pay in '+d.take+'</p></div><span class="gain">'+(d.size?unit(d.give,d.size,'+'):d.give==='morale'?'Full':'Sold out')+'</span>'+icon('next',17)+'</button>').join('')+
      foot(action('furnace','Review furnace '+icon('right')));
  }
  const peer=v.council[district];
  if(v.verified&&peer.locked)return heading('Exchange',peer.name,'This governor has sealed their dispatch.')+foot(action('trade','All districts'));
  if(!peer.bot)return action('trade',icon('back',15)+' All districts','link return')+
    heading('Direct trade',peer.name,'Offer two units for two in return. They must approve the swap. A refusal uses your daily bid.')+
    '<div class="row cap"><small>You send 2</small><span>'+v.stock[swapGive]+' in stock</span></div>'+resourceButtons('supply',swapGive)+
    '<div class="row cap"><small>You receive 2</small></div>'+resourceButtons('request',swapTake)+
    '<p class="explain">'+(swapGive===swapTake?'Choose two different resources.':v.stock[swapGive]<2?'Insufficient supplies.':'Supplies only move when both governors agree.')+'</p>'+
    foot(action('swap','Propose swap '+icon('trade'),'primary',swapGive===swapTake||v.stock[swapGive]<2));
  const d=v.districts[district],max=Math.min(v.stock[d.take],4);
  return action('trade',icon('back',15)+' All districts','link return')+heading(d.trusted?'Trusted partner':'Daily exchange',d.name,'“'+d.voice+'”')+
    '<div class="note"><small>You receive</small><h3>'+unit(d.give,d.size,'+')+' '+d.give+'</h3></div><div class="row cap"><small>Your offer · '+d.take+'</small><span>'+v.stock[d.take]+' in stock</span></div>'+
    '<div class="amount">'+[1,2,3,4].map(n=>action('bid:'+n,unit(d.take,n),n===bid?'selected':'',n>max)).join('')+'</div>'+
    '<p class="explain">'+(!d.size?(d.give==='morale'?'Your morale is already full.':'No supplies available.'):!max?'You have no '+d.take+' to offer.':v.verified?'Your bid must meet a hidden price of 1–4. A shortage or low bid leaves both stocks unchanged.':'Their minimum is hidden, between 1 and 4. Pay your offer if accepted. A refusal costs only your daily bid.')+'</p>'+
    foot(action('submit','Offer '+bid+' '+d.take+' '+icon('trade'),'primary',!d.size||bid>max));
}
function furnace(){
  const max=Math.min(4,v.stock.energy),canPledge=v.pledge&&send<max;
  const left=v.stock.energy-send-v.cost.energy;
  const risk=left-Number(pledge);
  const range=v.range;
  const riskText=v.assessment?'Sealed until assessment':(online?.active&&v.seatCount>1)||v.turn<v.seatCount?'Awaiting players':range[0]+send+Number(pledge)>=v.need?'Target covered':range[1]+send+Number(pledge)<v.need?'Short even at best':'At risk';
  const optional=pledge?Math.max(0,risk)+'–':'';
  return heading('Night '+two(v.day)+' &nbsp; / &nbsp; '+(v.verified?online.network:'Council'),'Fire the furnace',''+v.council.filter(d=>d.online).length+' active districts need '+v.need+' energy. A miss costs 1 integrity and each district loses 3 people and 12 morale.')+
    (v.assessment?'<div class="note"><small>Private dispatch</small><p>After everyone locks in, the furnace reports Critical, At risk or Stable. A shortage opens one emergency decision.</p></div>':
    '<div class="note"><div class="row"><small>Other districts</small><b>'+(v.outlook==='Open'?'Orders hidden':v.outlook+' supply')+'</b></div><p>'+(v.verified?'Possible supply':'Estimated contribution')+' &nbsp; '+range.join('–')+' energy</p></div>')+
    '<div class="row cap"><small>Send energy</small>'+unit('energy',v.stock.energy)+'</div>'+
    '<div class="amount">'+[0,1,2,3,4].map(n=>action('send:'+n,n,n===send?'selected':'',n>max)).join('')+'</div>'+
    '<label class="pledge"><input type="checkbox" id="pledge" '+(pledge?'checked':'')+' '+(canPledge?'':'disabled')+'><span>'+(v.pledge?'Pledge one extra if short':'Pledge already used')+'</span></label>'+
    '<p class="fine">'+(v.assessment?'One pledge per winter. Up to 4 initial cells including the pledge.':'One night per winter, even if unused. Maximum 4 cells in total.')+'</p>'+
    '<div class="projection"><div class="row"><span>City outlook</span><b class="'+(v.assessment?'':riskText==='Target covered'?'safe':'danger')+'">'+riskText+'</b></div><div class="row"><span>After heating</span><b>'+optional+Math.max(0,left)+' energy</b></div>'+
    '<p class="'+(risk<2?'danger':'')+'">'+(risk<0?'Heating may be short. Expect casualties.':v.active===5?'Keep 2 for the seeds by day 5.':'The Seed Vault needs 2 energy by day 5.')+'</p></div>'+
    foot((v.actions||!v.trade?'<p class="fine">Dispatch closes '+[v.actions?v.actions+' unused shift'+(v.actions>1?'s':''):'',!v.trade?'your daily trade':''].filter(Boolean).join(' and ')+'.</p>':'')+action('dispatch','Dispatch '+send+(pledge?' + pledge':'')+(online?.active?' & lock ':v.turn<v.seatCount?' & pass ':' & end day ')+icon('right')));
}
const endings={
  blackout:['Blackout','The third furnace failure silenced the lift. The city froze before the thaw.'],
  deserted:['Empty vault','Your district could no longer support its people. The last shift abandoned the vault.'],
  sacrifice:['The sacrifice','The city survived, but fewer than two cells remained to keep the seed bank alive.'],
  survivors:['The survivors','The seeds are safe. The district enters spring with a heavy toll.'],
  dawn:['A new dawn','The furnace held long enough. Your people carry the first seeds to the surface.']
};
function report(){
  const r=v.report,ending=endings[v.ended],ok=r.status==='Steady';
  const personal=[...(r.risk?[['Initial supply',r.risk]]:[]),
    ['Your shipment',String(r.amount)+(r.aid?' + '+r.aid+' emergency':'')+(r.extra?' + 1 pledged':'')],['Your energy',v.stock.energy],
    ['Upkeep deficit',r.shortfall||'None'],['Your losses',v.council[v.active].lost],
    ['Districts online',v.council.filter(d=>d.online).length+' / 6']];
  const lines=v.verified?personal:shared()?[['Furnace',r.status],['Districts online',v.council.filter(d=>d.online).length+' / 6'],...v.council.map(d=>[d.name,d.online?d.people+' people · '+d.morale+'%':'Offline'])]:[['Furnace',r.status],['Energy sent',r.amount+(r.extra?' + 1 pledged':'')],['Upkeep deficit',textList(r.missing)||'None'],['Vault losses',r.lost],['Other districts lost',r.othersLost+' people'],['Morale change',(r.mood>0?'+':'')+r.mood],['Energy remaining',v.stock.energy]];
  return heading('Night '+two(v.day)+' &nbsp; / &nbsp; '+(v.verified?online.local?'Mock · ':'Verified · ':'')+(ending?'Winter ended':'Dispatch report'),ending?ending[0]:ok?'Heat restored':'Furnace strained',ending?ending[1]:ok?'The districts met the city target. The lift keeps moving.':'Combined supplies fell short. One furnace segment failed.')+
    '<div class="results">'+lines.map(([k,n])=>'<div class="row"><span>'+k+'</span><b>'+n+'</b></div>').join('')+'</div>'+
    (v.players===1||v.verified?action('cityReport','View all six districts '+icon('council'),'link statusReport'):'')+
    (r.pledge&&!r.extra?'<p class="fine">The city didn’t need your extra cell.</p>':'')+
    (ending?'<p class="explain">Full victory needs all six districts online and 2 energy, 20 people and 50 morale in the vault.</p>':'')+
    (online?.active?online.reportButtons():foot((ending?'<div class="replay">'+action('log','Winter log','secondary')+action('replay','Replay winter','secondary')+'</div>':action('log','Winter log','secondary'))+action(ending?'again':'next',ending?'New winter '+icon('restart'):'Start day '+(v.day+1)+' '+icon('right'))));
}
function render(){
  const active=document.activeElement?.matches('button:focus-visible')?document.activeElement.dataset.cmd:null;
  hud();world();
  const waiting=online?.active&&online.panel();
  $('station').innerHTML=waiting?'<div class="panel">'+waiting+'</div>':(v.report?'':nav())+'<div class="panel">'+({work,trade:trading,council,furnace,report})[tab]()+'</div>';
  if(active)document.querySelector('button[data-cmd="'+active+'"]:not(.area):not(.cells button):not(:disabled)')?.focus({preventScroll:true});
  if(!saved)notice('Local storage unavailable. Keep this page open.');
}
function modal(title,content){
  $('modal').innerHTML='<div class="row"><h2 id="modal-title">'+title+'</h2>'+tool('close','Close')+'</div>'+content;
  $('modal').showModal();
}
function help(){
  modal('Survive five nights',`
    <p>In solo you run the Seed Vault. ${onchain?'Other players claim districts from the room link.':'In local play pass the screen after dispatch.'} Every district must stay online and the Seed Vault must finish with <b>2 energy, 20 people and 50 morale</b> to earn A New Dawn.</p>
    <h3>01 &nbsp; Work two shifts</h3>
    <p>Select any two jobs, including the same job twice. The stock at the top belongs to you. Each night usually takes 3 food, 2 water and 1 energy for heating. Insulation saves 1 energy every night. After a furnace miss, you can spend a shift and 3 materials to restore 1 integrity once per winter. Check the morning bulletin for changes.</p>
    <h3>02 &nbsp; Make a trade</h3>
    <p>The Council shows all districts. Use one radio action per day to send supplies, request spare stock or rally a governor. Use Trade to swap two units with another human by mutual consent. You can also bid at computer districts. Each governor has a minimum price of 1–4. You pay what you bid. A failed bid uses today's trading turn. Trading builds trust and can change what a district has left for the city.</p>
    <h3>03 &nbsp; Share the burden</h3>
    <p>Choose 0–4 energy for the furnace. ${onchain?'Orders stay encrypted.':'Your estimate covers the other five districts together.'} Once per winter, pledge an extra cell if needed. The pledge expires that night. Dispatch takes fuel before heating and ends the day.</p>
    ${(v.assessment??online?.assessment)?'<h3>04 &nbsp; Emergency fuel</h3><p>Verify the initial supply once. Stable means demand is met. At risk means at least 70% but below target. Critical means under 70%. In a shortage you have five minutes to privately send 0–2 additional cells. Critical districts can also get bot support. Emergency shipments are spent immediately. Conditional pledges are drawn last.</p>':''}
    <p>Meeting demand restores 3 morale. A miss costs 1 integrity, 3 people and 12 morale. Each missing unit of upkeep costs 2 more people and 8 morale. A district with zero residents or morale shuts down. Losing the vault or the last furnace segment ends the winter. Pledges are drawn only as needed in rotating player order.</p>
    <h3>Winter records</h3><p>${onchain?online.network+'. Each action settles onchain. After dispatch, one governor verifies the night. Reopen the link with your account to resume. Decisions are final.':'Local games save in this browser. Online rooms use a temporary server and plaintext orders.'} Music adapts bars 1–11 of J. S. Bach’s Prelude in C major, BWV 846 (Kroll edition, 1866).</p>
    ${disclosure}
    `+action('close','Got it '+icon('check')));
}
function go(nextTab){
  tab=nextTab;

}
function newRun(repeat=false,count=state.players){
  state=create(repeat?state.seed:seed(),count);v=view(state);undo=null;tab='work';district=-1;pledge=false;save();
  window.scrollTo(0,0);
}
function submit(order){
  state=act(state,order);v=view(state);save();
}
function command(cmd){
  $('notice').classList.remove('visible');
  const [type,arg]=cmd.split(':');
  noise(type==='commit');
  if(online?.intercept(type,arg))return;
  switch(type){
    case 'help':return help();
    case 'menu':players=v.players;document.body.classList.add('lobby');$('welcome').hidden=false;$('map').hidden=false;$('cockpit').hidden=true;welcome();window.scrollTo(0,0);return;
    case 'continue':return enter(true);
    case 'start':if(hasRun)return modal('New winter?','<p>Replace your current save with a new '+players+'-player winter?</p>'+action('begin','Begin winter')+action('close','Cancel','secondary'));return enter(false);
    case 'begin':$('modal').close();return enter(false);
    case 'ready':$('modal').close();document.body.classList.remove('passing');return;
    case 'music':WinterMusic.toggle();if(home())welcome();else hud();return;
    case 'cityReport':return modal('City census',v.council.map(d=>'<article><small class="'+tone(d)+'">'+d.status+'</small><h3>'+d.name+'</h3><p>'+d.people+' residents · '+d.morale+'% morale · '+d.lost+' lost tonight</p></article>').join(''));
    case 'log':return modal('Winter log',v.log.map(x=>'<article><small>Day '+two(x.day)+'</small><h3>'+x.title+'</h3><p>'+x.body+'</p></article>').join(''));
    case 'restart':return modal('Start a new winter?','<p>This replaces the current local game and its winter log.</p>'+action('again','Start new winter')+action('close','Keep playing','secondary'));
    case 'replay':if(v.ended){newRun(true);if(v.players>1)handoff()}break;
    case 'again':$('modal').close();newRun();if(v.players>1)handoff();break;
    case 'close':$('modal').close();return;
    case 'sound':sound=!sound;if(sound)noise();hud();return;
  }
  if(v.report){
    if(type==='next'&&!v.ended){submit({type:'next'});tab='work';district=-1;window.scrollTo(0,0);if(v.players>1)handoff()}
    render();return;
  }
  switch(type){
    case 'work':go('work');break;
    case 'council':district=-1;go('council');break;
    case 'seat':district=Number(arg);selectedResource=v.council[district].want||'food';go('council');break;
    case 'resource':selectedResource=arg;break;
    case 'give':case 'ask':case 'rally':
      submit({type:'contact',district,kind:type,resource:selectedResource});undo=null;notice(v.contact);break;
    case 'job':{
      const previous=state;
      submit({type:'work',id:arg});undo=previous;
      notice(v.log[0].body);break;
    }
    case 'undo':if(undo){state=undo;v=view(state);save();undo=null;notice('Shift restored.')}break;
    case 'trade':district=-1;go('trade');break;
    case 'offer':district=Number(arg);bid=Math.min(2,Math.max(1,v.stock[v.council[district].take]||1));go('trade');break;
    case 'supply':swapGive=arg;break;
    case 'request':swapTake=arg;break;
    case 'swap':submit({type:'swap',district,give:swapGive,take:swapTake});undo=null;return signScreen();
    case 'inspect':{
      const o=v.pending;
      $('modal').close();
      modal(o.to,'<p>'+o.from+' offers you <b>2 '+o.give+'</b> for <b>2 '+o.take+'</b>.</p>'+
        (o.canSign?'':'<p>You do not have enough uncommitted supplies.</p>')+
        action('approve','Accept exchange','primary',!o.canSign)+action('decline','Decline','secondary'));
      $('modal').querySelector('[data-cmd="close"]').remove();return;
    }
    case 'approve':case 'decline':$('modal').close();submit({type:'sign',approve:type==='approve'});tab='trade';handoff();break;
    case 'bid':bid=Number(arg);break;
    case 'submit':submit({type:'trade',district,bid});undo=null;break;
    case 'furnace':
      if(tab!=='furnace'){
        send=Math.min(v.stock.energy,Math.max(0,Math.min(4,v.players>1||v.verified?Math.ceil(v.need/v.council.filter(d=>d.online).length):v.need-v.range[0])));
        pledge=false;
      }
      go('furnace');break;
    case 'send':send=Number(arg);if(send>=Math.min(4,v.stock.energy))pledge=false;break;
    case 'dispatch':{
      const short={};
      const after={...v.stock,energy:v.stock.energy-send-Number(pledge)};
      for(const [k,n] of Object.entries(v.cost))if(n>after[k])short[k]=n-after[k];
      const skipped=[!v.contact?'one radio call':'',v.actions?v.actions+' shift'+(v.actions===1?'':'s'):'',v.trade?'':'one trade'].filter(Boolean).join(', ');
      return modal(v.assessment?'Seal initial order?':online?.active||v.turn<v.seatCount?'Lock your turn?':'End day '+v.day+'?', '<p>Send <b>'+send+' energy</b>'+(pledge?' and pledge one more if short':'')+' to the furnace. Tonight your district needs '+textList(v.cost)+'.</p>'+
        (skipped?'<p>You will forfeit '+skipped+'.</p>':'')+
        (Object.keys(short).length?'<p class="danger">Possible shortage of '+textList(short)+'. People and morale are at risk.</p>':'')+
        (v.active===5&&v.day===5&&after.energy-v.cost.energy<2?'<p class="danger">The seed bank may lose power.</p>':'')+
        (v.verified?online.local?'<p>Local test with simulated encryption. This action is final.</p>':'<p>Zama encrypts your order and pledge. A signed night result determines losses.</p>':'')+
        action('commit',v.verified&&!online.local?'Encrypt & dispatch '+icon('right'):'Confirm dispatch '+icon('right'))+action('close','Go back','secondary'));
    }
    case 'commit':$('modal').close();submit({type:'dispatch',amount:send,pledge});undo=null;district=-1;tab=v.report?'report':'work';window.scrollTo(0,0);if(!v.report)handoff();break;
  }
  render();
  if(innerWidth<=860&&['seat','council','offer','trade','furnace','work'].includes(type))$('station').scrollIntoView({block:'start'});
}
document.addEventListener('click',e=>{
  const b=e.target.closest('button[data-cmd]');
  if(b&&!b.disabled)command(b.dataset.cmd);
});
document.addEventListener('change',e=>{
  if(e.target.id==='seats'){players=Number(e.target.value);$('seatinfo').textContent=seatInfo()}
  if(e.target.id==='pledge'){$('notice').classList.remove('visible');pledge=e.target.checked;render();$('pledge')?.focus({preventScroll:true})}
});
welcome();
online?.boot();
