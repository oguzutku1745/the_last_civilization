// Only loaded by the loopback Hardhat server. Tokens identify disposable test accounts.
export async function connect(){
  let token=sessionStorage.getItem('mockSeat');
  async function call(action,args={}){
    const res=await fetch('/local-chain',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({token,action,...args})});
    const {value,error}=await res.json();
    if(!res.ok)throw Error(error);
    return value;
  }
  token=await call('connect');
  sessionStorage.setItem('mockSeat',token);
  return {open:lobby=>call('open',{lobby}),join:id=>call('join',{id}),begin:id=>call('begin',{id}),
    snapshot:id=>call('snapshot',{id}),privateStatus:async s=>s.data,
    order:({id,night},order)=>call('order',{id,night,order}),
    verifyRisk:({id,night})=>call('verifyRisk',{id,night}),
    finalize:({id,night})=>call('finalize',{id,night}),timeout:({id,night,phase})=>call('timeout',{id,night,phase})};
}
