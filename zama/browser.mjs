// Loaded as the main game's room controller. Both solo and shared winters
// render the same city, controls, dispatch confirmation and night report.
window.RoomPlay=(()=>{
  const local=document.documentElement.dataset.furnace==='mock';
  const network=local?'Zama mock':'Zama · Sepolia';
  const param=new URLSearchParams(location.search).get('winter');
  let id=/^[1-9]\d{0,76}$/.test(param)?param:null;
  let client,projection,s,busy=false,polling=false,version='',lastRead=0,paused=false;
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
      const status=bot?'Bot':s.phase===4?i===0?'Host':'Joined':!g.morale||!g.people?'Offline':Number(g.sentOn)===s.night?'Locked':'Planning';
      return '<div><span>'+name+'</span><b>'+(i===s.seat?'You':bot?'':projection.short(g.governor))+'</b><small>'+status+'</small></div>';
    }).join('')+'</div>';
  }
  function waitingRoom(){
    $('welcome').innerHTML='<div class="intro waiting"><small>'+network+' · Winter '+id+'</small><h2>Winter council</h2>'+
      '<p>This lobby is public. Share the link before the host starts. Open seats become bots.</p>'+invitation()+roster()+
      (s.seat===0?action('beginWinter','Start winter '+icon('right')):s.seat<0?action('joinWinter',s.humans===6?'Room full':'Claim district','primary',s.humans===6):'<p>Waiting for the host to start…</p>')+
      action('menu','Main menu','secondary')+'</div>';
  }
  function pending(){
    return s.city.seats.findIndex((g,i)=>i!==s.seat&&g.pending&&Number(g.trade)===s.seat+1&&Number(g.sentOn)!==s.night);
  }
  function panel(){
    if(v.report)return '';
    if(s.phase===2)return heading(network+' · Night '+s.night,'Verify the night','All orders are sealed. Relay the signed heat and upkeep results to settle losses. Any governor can do this once.')+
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
    v=projection.cityView(s,data,completed>lastRead);
    if(reset||v.report){
      tab=v.report?'report':s.locked||s.phase===2?'furnace':'work';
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
        (s.phase===1&&Date.now()>=s.deadline*1000?action('timeoutWinter','Close missing seats'):'')+action('refreshWinter','Refresh','secondary'));return true;
    }
    if(['close','help','music','sound','log','cityReport'].includes(type))return false;
    if(type==='beginWinter')run(()=>client.begin(id));
    else if(type==='joinWinter')run(()=>client.join(id));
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
    // A user returning via a room link chooses when to connect their wallet.
    setInterval(()=>{
      if(busy||polling||paused||!s||s.phase===3||document.hidden||$('modal').open)return;
      polling=refresh().catch(failure).finally(()=>{polling=false});
    },local?1500:7000);
  }
  return {local,get blocked(){return s?.locked||s?.phase!==1||pending()>=0},get active(){return !!s},network,menu,intercept,boot,panel,reportButtons};
})();
