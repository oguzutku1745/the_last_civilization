import * as ethers from '/ethers.js';
import {furnaceClient} from '/client.mjs';

const $=id=>document.getElementById(id);
const {address,abi}=await (await fetch('/furnace.json')).json();
const explorer='https://sepolia.etherscan.io/';
$('contract').href=explorer+'address/'+address;
let client,s,amount=2,profile;
const button=(id,text,kind='secondary')=>'<button id="'+id+'" class="'+kind+'">'+text+'</button>';
const action=(id,fn)=>$(id).onclick=()=>run(fn);

async function run(fn){
  if($('controls').inert)return;
  $('controls').inert=true;
  $('message').textContent='Waiting for the wallet or network…';
  try{
    const message=await fn();
    $('message').textContent=message||'';
  }catch(error){
    $('message').textContent=(error.shortMessage||error.message||'Operation failed.').slice(0,210);
  }finally{$('controls').inert=false}
}
function receipt(tx){
  $('receipt').href=explorer+'tx/'+tx.hash;
  $('receipt').hidden=false;
}
function lobby(){
  s=null;profile=null;
  $('title').textContent='Open a winter';
  $('details').textContent='';
  $('controls').innerHTML='<p>Play solo with five automated districts, or reserve seats for up to five other Sepolia addresses. Share the winter link after creation.</p>'+
    '<label>Guest addresses, comma separated<input id="guests" placeholder="Leave empty for solo"></label>'+
    button('open','Create winter','primary')+
    '<label>Existing winter ID<input id="id" inputmode="numeric" placeholder="Winter number"></label>'+button('load','Find winter');
  action('open',async()=>{
    const guests=$('guests').value.split(',').map(a=>a.trim()).filter(Boolean);
    if(guests.length>5)throw Error('At most five guests.');
    const id=await client.open(guests);
    $('id').value=String(id);
    return load(id);
  });
  action('load',()=>load($('id').value));
  const id=new URLSearchParams(location.search).get('winter');
  if(id)$('id').value=id;
}
async function load(id){
  if(!/^[1-9][0-9]*$/.test(String(id)))throw Error('Enter a positive winter ID.');
  const latest=await client.snapshot(BigInt(id));
  if(!s||s.id!==latest.id||s.night!==latest.night||s.phase!==latest.phase||s.locked!==latest.locked){
    amount=2;profile=null;$('details').textContent='';
  }
  s=latest;
  history.replaceState(null,'','?winter='+s.id);
  display();
}
function display(){
  const mine=s.seat>=0;
  $('title').textContent=s.phase===3?(s.integrity?'Winter survived':'Blackout'):'Night '+s.night+' / 5';
  let controls='<small>Winter '+s.id+' · '+(mine?'Seat '+(s.seat+1):'Spectator')+'</small>'+
    '<div class="row"><b>Need '+(9+s.night)+' cells</b><b>Integrity '+s.integrity+' / 3</b></div>'+
    '<p>'+s.submitted+' of '+s.humans+' human orders locked · '+(6-s.humans)+' bots</p>';
  const accepting=s.phase===1&&mine&&!s.locked;
  const canRead=mine&&!(s.phase===1&&s.locked);
  if(canRead)controls+=button('private','Read my reserve & pledge');
  if(accepting){
    controls+='<div class="amount">'+[0,1,2,3,4].map(n=>button('n'+n,n,n===amount?'selected':'')).join('')+'</div>'+
      '<label><input id="four" type="checkbox"> Pledge one extra if short</label>'+
      '<p class="fine">One pledge per winter, spent even if unused. The contract caps orders at your balance.</p>'+
      button('send','Encrypt & dispatch','primary');
  }else if(s.phase===1)controls+='<p>Waiting for other wallets. Refresh to see new orders.</p>';
  if(s.phase===1)controls+=Date.now()>=s.deadline*1000?button('timeout','Close missing seats'):
    '<p class="fine">Missing seats can be skipped after '+new Date(s.deadline*1000).toLocaleTimeString()+'.</p>';
  if(s.phase===2)controls+='<p>The encrypted result is ready. Anyone can submit the signed proof. If decryption is still pending, retry shortly.</p>'+button('final','Verify night onchain','primary');
  if(s.phase===3)controls+='<p>Read your reserve to check the two-cell seed objective.</p>';
  controls+='<div class="replay">'+button('refresh','Refresh')+button('share','Copy link')+'</div>'+button('new','Other winters');
  $('controls').innerHTML=controls;
  action('new',()=>{history.replaceState(null,'','/furnace');lobby()});
  action('share',async()=>{await navigator.clipboard.writeText(location.href);return 'Winter link copied.'});
  action('refresh',()=>load(s.id));
  if(canRead)action('private',async()=>{
    profile=await client.privateStatus(s);
    $('details').textContent='Your reserve · '+profile.energy+' cells · Pledge '+(profile.pledge?'available':'spent');
    display();
  });
  if(accepting){
    const select=n=>{
      amount=n;
      for(let j=0;j<=4;j++)$('n'+j).classList.toggle('selected',n===j);
      $('four').disabled=n===4||!!profile&&(!profile.pledge||profile.energy<=n);
      if($('four').disabled)$('four').checked=false;
    };
    for(let n=0;n<=4;n++){
      $('n'+n).disabled=!!profile&&n>profile.energy;
      $('n'+n).onclick=()=>select(n);
    }
    select(Math.min(amount,profile?.energy??4));
    action('send',async()=>{
      receipt(await client.dispatch(s,amount,$('four').checked));
      await load(s.id);
      return 'Order recorded. Your contribution remains encrypted.';
    });
  }
  if($('timeout'))action('timeout',async()=>{receipt(await client.timeout(s));await load(s.id)});
  if(s.phase===2)action('final',async()=>{
    const {steady,receipt:tx}=await client.finalize(s);receipt(tx);
    await load(s.id);
    return steady?'Heat sustained. Proof verified.':'Furnace strained. Proof verified.';
  });
}
action('connect',async()=>{
  if(!window.ethereum)throw Error('Open this screen in a browser with an Ethereum wallet.');
  const provider=new ethers.BrowserProvider(window.ethereum);
  if((await provider.getNetwork()).chainId!==11155111n)throw Error('Switch your wallet to Ethereum Sepolia, then reconnect.');
  if(await provider.getCode(address)==='0x')throw Error('No contract at the configured Sepolia address.');
  const signer=await provider.getSigner();
  const addr=await signer.getAddress();
  const sdk=await import('/relayer.js');
  await sdk.initSDK({thread:0});
  const instance=await sdk.createInstance({...sdk.SepoliaConfig,network:window.ethereum});
  client=furnaceClient(new ethers.Contract(address,abi,signer),signer,instance,ethers);
  $('account').textContent=addr.slice(0,8)+'…'+addr.slice(-6);
  for(const event of ['chainChanged','accountsChanged'])window.ethereum.on?.(event,()=>location.reload());
  lobby();
  if($('id').value)await load($('id').value);
});
