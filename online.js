// Served build only. A room link identifies the table, never an individual player.
window.RoomPlay=(()=>{
  if(!['http:','https:'].includes(location.protocol))return null;
  let room=null,key='',busy=false,loop,previous='',errorShown=false;
  const invitation=()=>new URLSearchParams(location.hash.slice(1)).get('room');
  const storage=id=>'winter-seat-'+id;
  function remember(id,value){
    try{if(value)localStorage.setItem(storage(id),value);else localStorage.removeItem(storage(id))}catch{}
  }
  async function request(payload){
    const res=await fetch('/room',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify(payload),signal:AbortSignal.timeout(10000)});
    if(res.status===405)throw Error('Use the multiplayer server to play online.');
    const data=await res.json();
    if(!res.ok){
      const err=Error(data.error||'Room unavailable.');
      err.expired=res.status===404||data.error?.includes('no seat');
      throw err;
    }
    return data;
  }
  function homePage(){location.replace(location.pathname+location.search);location.reload()}
  function intro(id){
    modal(id?'Join a room':'Create a room',
      '<form id="roomForm"><p>'+(id?'Join your friends in the underground city.':'Share the invite before starting. Bots will fill the remaining districts.')+'</p>'+
      '<label>Governor name<input id="nickname" autocomplete="nickname" maxlength="18" required placeholder="Your name"></label>'+
      '<p id="entryError" class="danger" role="alert"></p><button class="primary">'+(id?'Join room':'Create room')+'</button></form>');
    $('nickname').focus();
    $('roomForm').onsubmit=async e=>{
      e.preventDefault();
      if(busy)return;
      busy=true;
      const submitter=e.target.querySelector('button');submitter.disabled=true;
      WinterMusic.start();
      try{
        const data=await request({action:id?'join':'create',id,name:$('nickname').value});
        $('modal').close();connect(data);
      }catch(err){
        $('entryError').textContent=err.message;submitter.disabled=false;
      }finally{busy=false}
    };
  }
  function connect(data){
    const auth=data.key; delete data.key;
    key=auth||key;remember(data.id,key);
    history.replaceState(null,'','#room='+data.id);
    update(data,true);
    clearInterval(loop);loop=setInterval(sync,2000);
  }
  function roster(){
    return '<div class="roster">'+(room.districts||room.members.map(m=>m.district)).map((name,i)=>{
      const p=room.members[i];
      const status=!p?'Bot':!p.here?'Away':p.out?'Offline':!room.game?i===0?'Host':'Joined':room.game.report?(p.ready?'Ready':'Reading'):p.locked?'Locked':'Planning';
      return '<div><span>'+name+'</span><b>'+(p?p.name+(p.seat===room.me?' · You':''):'')+'</b><small>'+status+'</small></div>';
    }).join('')+'</div>';
  }
  function invitationBox(){
    return '<div class="invite"><input readonly aria-label="Room invite link" id="invite" value="'+location.origin+'/#room='+room.id+'">'+action('netCopy','Copy link','secondary')+'</div>';
  }
  function waitingRoom(){
    $('welcome').innerHTML='<div class="intro waiting"><small>Online &nbsp; / &nbsp; '+room.members.length+' humans · '+(6-room.members.length)+' bots</small>'+
      '<h2>Winter council</h2><p>Share this link before the host starts. Open seats become bots.</p>'+
      invitationBox()+roster()+
      (room.host?action('netBegin','Start winter '+icon('right')):'<p>Waiting for the host to start…</p>')+
      action('netLeave','Leave room','secondary')+'</div>';
  }
  function pending(){
    const o=room.offer;
    if(!o)return '';
    if(o.role==='wait')return heading('Trade channel','Negotiating','Two governors are settling a trade. Orders resume in at most 45 seconds.');
    if(o.role==='send')return heading('Trade channel','Waiting for '+o.to,'You offered 2 '+o.give+' for 2 '+o.take+'. Offers expire after 45 seconds.')+foot(action('netCancel','Withdraw offer'));
    return heading('Incoming trade',o.from,'They offer you 2 '+o.give+' in exchange for 2 '+o.take+'. You have up to 45 seconds.')+
      (!o.canSign?'<p class="danger">Insufficient uncommitted supplies.</p>':'')+
      foot(action('netYes','Accept exchange','primary',!o.canSign)+action('netNo','Decline','secondary'));
  }
  function panel(){
    if(room.offer)return pending();
    if(room.game.report||!room.locked)return '';
    const out=!room.game.council[room.me].online;
    return heading('Day '+room.game.day+' · Online',out?'District offline':'Dispatch locked',
      out?'Follow the remaining districts through the winter.':'Waiting for all active districts. A relief governor covers players who disconnect for 45 seconds.')+roster()+foot(action('log','Read winter log','secondary'));
  }
  function reportButtons(){
    const self=room.members.find(m=>m.seat===room.me);
    const ready=room.members.filter(m=>m.ready).length;
    return foot(action('netRoom','View room','secondary')+(v.ended?
      (room.host?action('netRematch','Start another winter'):'<p>The host can start another winter.</p>'):
      action('next',self.ready?'Ready · '+ready+' confirmed':'Ready for tomorrow','primary',self.ready||self.out)));
  }
  function update(data,force=false){
    const fingerprint=data.revision+'-'+data.members.map(m=>Number(m.here)).join('');
    if(previous===fingerprint&&!force)return;
    previous=fingerprint;
    const old=room;room=data;
    if(!data.game){waitingRoom();return}
    const changed=old?.game?.day!==data.game.day||old?.round!==data.round||!!old?.game?.report!==!!data.game.report;
    const incoming=data.offer?.role==='receive'&&!old?.offer;
    document.body.classList.remove('lobby');
    $('welcome').hidden=true;
    v=data.game;undo=null;
    if(changed||incoming||data.locked!==old?.locked){
      $('modal').close();
      tab=v.report?'report':'work';district=-1;pledge=false;send=0;
      window.scrollTo(0,0);
    }
    if(old?.offer&&!data.offer&&!data.locked&&!v.report){
      tab=v.trade?'trade':'work';district=-1;
      if(v.log.length)notice(v.log[0].body);
    }
    if(tab==='furnace'&&!v.report){
      send=Math.min(send,v.stock.energy);
      if(send>=Math.min(4,v.stock.energy))pledge=false;
    }
    render();
  }
  async function exchange(order){
    if(!room)return;
    if(busy){if(order)notice('Still syncing. Try that action again.');return}
    busy=true;
    try{
      const data=await request({action:order?'command':'sync',key,id:room.id,round:room.round,serial:room.serial,
        day:room.game?.day,swap:room.offer?.id,order});
      if(data.left){remember(room.id,null);homePage();return}
      if(errorShown){notice('Reconnected');errorShown=false}
      update(data);
      if(order?.type==='work'||order?.type==='contact')notice(v.log[0].body);
    }catch(err){
      if(err.expired){
        clearInterval(loop);remember(room.id,null);
        modal('Room unavailable','<p>This room is closed or your seat has expired.</p>'+action('netExit','Main menu'));
      }else if(order||!errorShown){notice(err.message+' · Syncing again…');errorShown=true}
    }finally{busy=false}
  }
  function sync(){return exchange(null)}
  async function copy(){
    const input=$('invite');input.select();
    try{await navigator.clipboard.writeText(input.value);notice('Invite link copied.')}
    catch{notice('Copy the selected link to share it.')}
  }
  function intercept(type,arg){
    if(type==='online'){intro(null);return true}
    if(!room)return false;
    const run=order=>{exchange(order);return true};
    switch(type){
      case 'netCopy':copy();return true;
      case 'netBegin':return run({type:'begin'});
      case 'netLeave':return run({type:'leave'});
      case 'netExit':homePage();return true;
      case 'netRematch':return run({type:'rematch'});
      case 'netYes':case 'netNo':return run({type:'sign',approve:type==='netYes'});
      case 'netCancel':return run({type:'cancel'});
      case 'netRoom':case 'menu':case 'restart':
        modal('Online council',roster()+'<p>Return with this same browser and link. A relief governor takes over after 45 seconds offline.</p>'+invitationBox()+action('netExit','Return to main menu','secondary'));return true;
      case 'next':return run({type:'next'});
      case 'commit':$('modal').close();return run({type:'dispatch',amount:send,pledge});
      case 'job':return run({type:'work',id:arg});
      case 'give':case 'ask':case 'rally':return run({type:'contact',district,kind:type,resource:selectedResource});
      case 'submit':return run({type:'trade',district,bid,quantity:v.districts[district].size});
      case 'swap':return run({type:'swap',district,give:swapGive,take:swapTake});
      case 'undo':case 'again':case 'replay':case 'start':case 'continue':return true;
    }
    return !!(room.locked||room.offer)&&!v.report&&!['close','log','music','sound','help'].includes(type);
  }
  async function boot(){
    const id=invitation();
    if(!id||!/^[a-f0-9]{24}$/.test(id))return;
    try{key=localStorage.getItem(storage(id))||''}catch{}
    if(!key)return intro(id);
    try{connect(await request({action:'sync',id,key}))}
    catch(err){if(err.expired)remember(id,null);intro(id);$('entryError').textContent=err.message}
  }
  return {boot,intercept,get active(){return !!room},panel,reportButtons};
})();
