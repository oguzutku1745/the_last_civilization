// Loaded as the main game's room controller. Both solo and shared winters
// render the same city, controls, dispatch confirmation and night report.
window.RoomPlay=(()=>{
  const local=document.documentElement.dataset.furnace==='mock';
  const network=local?'Local simulation':'Ethereum Sepolia';
  const param=new URLSearchParams(location.search).get('winter');
  let id=/^[1-9]\d{0,76}$/.test(param)?param:null;
  let client,projection,s,busy=false,polling=false,version='',lastRead=0,paused=false;
  let aid=0;
  const secondsLeft=()=>Math.max(0,s.deadline-Math.floor(Date.now()/1000));
  function clock(){
    const remaining=Math.min(300,secondsLeft());
    return Math.floor(remaining/60)+':'+two(remaining%60);
  }
  const invitation=()=>'<div class="invite"><input readonly aria-label="Room invite link" id="invite" value="'+location.origin+'/?winter='+id+'">'+action('copyWinter','Copy link','secondary')+'</div>';
  function menu(){
    return (id?action('loadWinter','Open winter '+id+' '+icon('right')):'')+
      '<p class="seatinfo">'+(local?'Test accounts · simulated encryption':'Use a Sepolia wallet. Each order needs a transaction.')+'</p>'+
      action('start','Begin winter '+icon('right'),id?'secondary':'primary')+
      action('online','Create online room '+icon('council'),'secondary');
  }
  function roster(){
    return '<div class="roster">'+s.city.seats.map((g,i)=>{
      const name=Winter.districtsAll[(i+5)%6].name;
      const bot=i>=s.humans;
      const status=bot?'Bot':s.phase===4?i===0?'Host':'Joined':!g.morale||!g.people?'Offline':
        s.phase===6?Number(g.sentOn)!==s.night?'Absent':Number(g.respondedOn)===s.night?'Sealed':'Deciding':
        Number(g.sentOn)===s.night?'Locked':'Planning';
      return '<div><span>'+name+'</span><b>'+(i===s.seat?'You':bot?'':projection.short(g.governor))+'</b><small>'+status+'</small></div>';
    }).join('')+'</div>';
  }
  function waitingRoom(){
    $('welcome').innerHTML='<div class="intro waiting"><small>'+network+' · Winter '+id+'</small><h2>Winter council</h2>'+
      '<p>This lobby is public. Share the link before the host starts. Open seats become bots.</p>'+invitation()+roster()+
      (s.seat===0?action('beginWinter','Start winter '+icon('right')):s.seat<0?action('joinWinter',s.humans===6?'Room full':'Claim district','primary',s.humans===6):'<p>Waiting for the host to start…</p>')+
      action('menu','Main menu','secondary')+disclosure+'</div>';
  }
  function pending(){
    return s.city.seats.findIndex((g,i)=>i!==s.seat&&g.pending&&Number(g.trade)===s.seat+1&&Number(g.sentOn)!==s.night);
  }
  function band(){
    const cutoff=Math.ceil(v.need*7/10);
    const color=v.risk==='Stable'?'safe':v.risk==='Critical'?'danger':'energy';
    const range=v.risk==='Stable'?v.need+' or more':v.risk==='Critical'?'0–'+(cutoff-1):cutoff+'–'+(v.need-1);
    return '<div class="riskBand '+color+'" role="status">'+icon('fire',32)+
      '<div><small>Initial supply · '+range+' cells</small><h2>'+v.risk+'</h2></div>'+
      '<div><small>Target</small><strong>'+v.need+'</strong></div></div>';
  }
  function emergencyPanel(){
    const expired=!secondsLeft();
    const progress='<div class="row cap"><small>'+s.city.replies+' / '+s.submitted+' responses sealed</small>'+
      '<b id="aidClock">'+clock()+'</b></div>';
    const top=heading('Night '+two(v.day)+' · Emergency','Reserve call',
      'The first shipments fell short. This assessment stays fixed while governors decide.')+band()+progress;
    if(expired)return top+'<p>Time is up. Missing replies contribute zero emergency fuel. Pledges still apply.</p>'+
      foot(action('timeoutWinter','Close emergency')+action('refreshWinter','Refresh','secondary'));
    if(!v.canRespond)return top+'<p class="explain">'+(v.aid===null?'Only governors who dispatched can respond.':
      'Your sealed response · '+v.aid+' extra energy. Waiting for the other governors.')+'</p>'+
      foot(action('netRoom','View council','secondary')+action('refreshWinter','Refresh','secondary'));
    const available=v.stock.energy-v.held;
    const left=available-aid-v.cost.energy;
    const warning=left<0?'Heating may be short. People and morale are at risk.':
      v.active===5&&left<2?'The vault needs two cells on night five.':'Extra energy is spent even if others cover the gap.';
    return top+'<p>'+(v.risk==='Critical'&&v.council.some(g=>g.bot&&g.online)?'Each active bot may release one extra cell. ':'')+
      'Send up to two more or hold your reserves. Even a zero order is sealed.</p>'+
      '<div class="row cap"><small>Emergency shipment</small><span>'+unit('energy',available)+' available</span></div>'+
      '<div class="amount">'+[0,1,2].map(n=>action('aid:'+n,n===0?'Hold':unit('energy',n),n===aid?'selected':'',n>available)).join('')+'</div>'+
      '<div class="projection"><div class="row"><span>After heating</span><b>'+Math.max(0,left)+(v.held?'–'+Math.max(0,left+1):'')+' energy</b></div>'+
      (v.held?'<p>One pledged cell is reserved until all responses arrive.</p>':'')+
      '<p class="'+(left<0||left<2&&v.active===5?'danger':'')+'">'+warning+'</p></div>'+
      foot(action('reinforce',aid?'Seal '+aid+' extra '+icon('right'):'Hold reserves · send 0'));
  }
  function panel(){
    if(v.report)return '';
    if(s.phase===5)return heading(network+' · Night '+s.night,'Assess the furnace',
      'Initial orders are sealed. Verify the signed assessment to find out if the city needs emergency fuel.')+
      '<div class="results">'+[['Critical','Under 70%'],['At risk','70% to under 100%'],['Stable','Demand met']].map(([label,level])=>
        '<div class="row"><span>'+label+'</span><b>'+level+'</b></div>').join('')+'</div>'+
      '<p class="explain">Any governor can verify once. Individual shipments and the total stay encrypted.</p>'+
      foot(action('assess','Verify risk '+icon('right'))+action('refreshWinter','Refresh','secondary'));
    if(s.phase===6)return emergencyPanel();
    if(s.phase===2)return heading(network+' · Night '+s.night,'Verify the night',
      v.risk==='Stable'?'Demand was met on the first dispatch. No emergency fuel was needed.':
      v.risk?'Emergency decisions are closed. Verify the final result to see if the furnace held.':
      'All orders are sealed. Relay the signed heat and upkeep results to settle losses.')+(v.risk?band():'')+
      '<p class="explain">The total, individual orders and remaining stocks stay private. If the result is still processing, retry in a moment.</p>'+
      foot(action('verifyWinter','Verify night '+icon('right'))+action('refreshWinter','Refresh','secondary'));
    if(s.locked)return heading('Winter '+id+' · '+s.submitted+' / '+s.city.required+' locked',s.mine.people&&s.mine.morale?'Dispatch sealed':'District offline','Waiting for the remaining districts. Missing players may be skipped after '+new Date(s.deadline*1000).toLocaleTimeString()+'.')+
      roster()+foot((Date.now()>=s.deadline*1000?action('timeoutWinter','Close missing seats'):'')+action('refreshWinter','Refresh','secondary'));
    const i=pending();
    if(i<0)return '';
    const g=s.city.seats[i],give=resources[g.give],take=resources[g.take];
    return heading('Incoming trade',v.council[(i+5)%6].name,'They offer 2 '+give+' for 2 '+take+'. Both districts need enough supplies when the trade settles.')+
      foot(action('acceptSwap:'+i,'Accept exchange','primary',v.stock[take]<2)+action('declineSwap:'+i,'Decline','secondary'));
  }
  function reportButtons(){
    return foot(action('log','Winter log','secondary')+(v.ended?action('menu','Main menu '+icon('right')):action('next','Start day '+s.night+' '+icon('right'))));
  }
  async function refresh(force=false){
    const next=await client.snapshot(id);
    const stamp=JSON.stringify(next.city,(_,x)=>typeof x==='bigint'?String(x):x);
    if(!force&&stamp===version){
      if(s.locked&&s.phase===1&&!v.report&&Date.now()>=s.deadline*1000&&!document.querySelector('[data-cmd=timeoutWinter]'))render();
      return;
    }
    if(next.phase!==4&&next.seat<0)throw Error('This winter has started. Reopen with the wallet that claimed your seat.');
    const data=next.phase===4?null:await client.privateStatus(next);
    if(paused)return;
    const reset=!s||s.phase!==next.phase||s.night!==next.night||s.locked!==next.locked;
    s=next;version=stamp;
    if(s.phase===4)return waitingRoom();
    if(reset)$('modal').close();
    document.body.classList.remove('lobby');$('welcome').hidden=true;
    const completed=s.phase===3?s.night:s.night-1;
    v=projection.cityView(s,data,completed>lastRead&&s.phase===1&&!s.locked);
    if(reset||v.report){
      tab=v.report?'report':s.locked||s.phase!==1?'furnace':'work';
      aid=0;
      undo=null;district=-1;pledge=false;send=0;
      window.scrollTo(0,0);
    }
    send=Math.min(send,v.stock.energy);
    if(send>=Math.min(4,v.stock.energy)||!v.pledge)pledge=false;
    render();
  }
  function failure(e){
    modal(client&&id?'Order update':'Connect to the city', '<p id="chainError"></p>'+
      (client&&id?'<p>Check the latest city state before resubmitting.</p>':'')+
      (client&&id?action('refreshWinter','Refresh city'):'')+action('close','Close','secondary'));
    $('chainError').textContent=(e.shortMessage||e.message||'Network unavailable').slice(0,220);
  }
  async function run(fn){
    if(busy)return;
    busy=true;
    $('modal').close();
    notice(local?'Settling on the local test chain…':'Waiting for the wallet or network…');
    clearTimeout(noticeTimer);
    try{
      if(polling)await polling;
      await fn();
      await refresh(true);
      $('notice').classList.remove('visible');
    }catch(e){$('notice').classList.remove('visible');failure(e)}
    finally{busy=false}
  }
  async function start(type){
    paused=false;
    WinterMusic.start();
    if(!client){
      const [transport,viewModule]=await Promise.all([import('/connect.mjs'),import('/view.mjs')]);
      projection=viewModule;
      client=await transport.connect();
    }
    if(type!=='loadWinter')id=String(await client.open(type==='online'));
    history.replaceState(null,'','?winter='+id);
    version='';s=null;lastRead=0;
  }
  function intercept(type,arg){
    if(busy)return true;
    if(['start','online','loadWinter'].includes(type)){run(()=>start(type));return true}
    if(type==='menu'){
      paused=true;s=null;version='';
      $('modal').close();document.body.classList.add('lobby');$('welcome').hidden=false;
      welcome();window.scrollTo(0,0);return true;
    }
    if(type==='copyWinter'){
      navigator.clipboard?.writeText(location.origin+'/?winter='+id).then(()=>notice('Winter link copied.')).catch(()=>$('invite').select());
      $('invite').select();return true;
    }
    if(type==='refreshWinter'){run(async()=>{});return true}
    if(!s)return false;
    if(type==='netRoom'){
      modal('Winter '+id,invitation()+roster()+'<p>'+network+' · Reopen this link to resume your seat.</p>'+
        ([1,6].includes(s.phase)&&!secondsLeft()?action('timeoutWinter','Close missing seats'):'')+action('refreshWinter','Refresh','secondary'));return true;
    }
    if(['close','help','music','sound','log','cityReport'].includes(type))return false;
    if(type==='beginWinter')run(()=>client.begin(id));
    else if(type==='joinWinter')run(()=>client.join(id));
    else if(type==='assess'){
      const current=s;
      run(()=>client.verifyRisk(current));
    }
    else if(type==='aid'||type==='reinforce'){
      if(!v.canRespond||v.report||!secondsLeft())return true;
      if(type==='aid'){
        aid=Number(arg);
        render();
      }else{
        const current=s,amount=aid;
        run(()=>client.order(current,{type:'reinforce',amount}));
      }
    }
    else if(type==='verifyWinter'){
      const current=s;
      run(()=>client.finalize(current));
    }
    else if(type==='timeoutWinter'){
      const current=s;
      run(()=>client.timeout(current));
    }
    else if(type==='next'){
      lastRead=v.report.day;tab='work';district=-1;
      run(async()=>{});
    }else if(type==='acceptSwap'||type==='declineSwap'){
      const from=Number(arg),current=s;
      run(()=>client.order(current,{type:'sign',district:(from+5)%6,approve:type==='acceptSwap'}));
    }else{
      if(s.phase!==1||s.locked||v.report||pending()>=0)return true;
      let order;
      switch(type){
        case 'job':order={type:'work',id:arg};break;
        case 'give':case 'ask':case 'rally':order={type:'contact',district,kind:type,resource:selectedResource};break;
        case 'submit':order={type:'trade',district,bid};break;
        case 'swap':order={type:'swap',district,give:swapGive,take:swapTake};break;
        case 'commit':order={type:'dispatch',amount:send,pledge};break;
        default:return false;
      }
      const current=s;
      run(()=>client.order(current,order));
    }
    return true;
  }
  function boot(){
    setInterval(()=>{
      if(s?.phase!==6||v.report||document.hidden||busy)return;
      if($('aidClock'))$('aidClock').textContent=clock();
      if(!secondsLeft()&&!$('station').querySelector('[data-cmd=timeoutWinter]'))render();
    },1000);
    setInterval(()=>{
      if(busy||polling||paused||!s||s.phase===3||document.hidden||$('modal').open)return;
      polling=refresh().catch(failure).finally(()=>{polling=false});
    },local?1500:7000);
  }
  return {local,assessment:local||document.documentElement.dataset.assessment==='true',get blocked(){return s?.locked||s?.phase!==1||pending()>=0},get active(){return !!s},network,menu,intercept,boot,panel,reportButtons};
})();
