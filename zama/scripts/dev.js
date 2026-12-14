// Isolated throwaway chain for local playtesting. The mock sees clear orders.
// Never mount this handler in the public game server.
const {ethers,fhevm,network}=require('hardhat');
const {randomUUID}=require('node:crypto');

async function main(){
  if(network.name!=='hardhat')throw Error('Local Hardhat network required.');
  const [{makeServer},{furnaceClient},signers,contract]=await Promise.all([
    import('../../server.mjs'),import('../client.mjs'),ethers.getSigners(),ethers.deployContract('ConfidentialFurnace')
  ]);
  await contract.waitForDeployment();
  await fhevm.assertCoprocessorInitialized(contract,'ConfidentialFurnace');
  const accounts=new Map();
  async function command({token,action,id,night,phase,order,lobby}){
    if(action==='connect'){
      if(accounts.has(token))return token;
      const signer=signers[accounts.size];
      if(!signer)throw Error('Restart the test server for new accounts.');
      const key=randomUUID();
      accounts.set(key,furnaceClient(contract.connect(signer),signer,fhevm,ethers));
      return key;
    }
    const client=accounts.get(token);
    if(!client)throw Error('Local session ended. Reload to reconnect.');
    if(action==='open')return String(await client.open(!!lobby));
    if(action==='join'||action==='begin'){await client[action](id);return true}
    const s=await client.snapshot(id);
    if(action==='snapshot'){
      const city=s.city.toObject(true);
      const data=s.mine&&s.phase!==4?await client.privateStatus(s):null;
      return JSON.parse(JSON.stringify({...s,city,mine:city.seats[s.seat],data},(_,n)=>typeof n==='bigint'?Number(n):n));
    }
    if(s.night!==night)throw Error('This day has ended.');
    if(action==='timeout'&&s.phase!==phase)throw Error('The phase has changed.');
    if(action==='order')await client.order(s,order);
    else if(action==='verifyRisk'||action==='finalize'||action==='timeout')await client[action](s);
    else throw Error('Unknown local command.');
    return true;
  }
  let queue=Promise.resolve();
  const server=makeServer(async(req,reply)=>{
    if(req.method!=='POST'||req.headers.origin!==origin||req.headers['content-type']!=='application/json')return reply(403,{error:'Local browser only.'});
    try{
      let raw='';
      for await(const part of req){raw+=part;if(raw.length>2048)throw Error('Request too large.')}
      const q=JSON.parse(raw);
      const job=queue.then(()=>command(q));
      queue=job.catch(()=>{});
      reply(200,{value:await job});
    }catch(error){reply(400,{error:(error.shortMessage||error.message).slice(0,200)})}
  });
  const port=Number(process.env.PORT||4174),origin='http://127.0.0.1:'+port;
  await new Promise((resolve,reject)=>{
    server.once('error',reject);
    server.once('close',resolve);
    server.listen(port,'127.0.0.1',()=>console.log('Local Zama mock · '+origin));
  });
}
// The plugin initializes its in-memory coprocessor in the Hardhat test task.
it('serves the local playtest until stopped',function(){
  this.timeout(0);
  return main();
});
