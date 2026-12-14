const assert=require('node:assert/strict');
const {ethers,fhevm}=require('hardhat');
require('../../engine.js');

describe('City controls and verified reports',function(){
  it('wins five nights using the visible jobs, reads private pledge receipts and tracks all six districts',async()=>{
    const [{cityView},{furnaceClient},signers,contract]=await Promise.all([
      import('../view.mjs'),import('../client.mjs'),ethers.getSigners(),ethers.deployContract('ConfidentialFurnace')
    ]);
    await contract.waitForDeployment();
    const clients=signers.slice(0,6).map(s=>furnaceClient(contract.connect(s),s,fhevm,ethers));
    const host=clients[0];
    const id=await host.open(true);
    for(const wallet of clients.slice(1))await wallet.join(id);
    await host.begin(id);
    const screen=async(wallet,report=false)=>{
      const s=await wallet.snapshot(id);
      return cityView(s,await wallet.privateStatus(s),report);
    };
    assert.equal((await screen(clients[1])).active,0);
    const shifts=[['power','insulate'],['filter','grow'],['recover','power'],['filter','grow'],['recover','power']];
    for(let n=1;n<=5;n++){
      for(const [i,wallet] of clients.entries()){
        for(const job of shifts[n-1]){
          const view=await screen(wallet);
          assert.equal(view.day,n);
          assert.equal(view.jobs.find(j=>j.id===job).reason,'');
          await wallet.order(await wallet.snapshot(id),{type:'work',id:job});
        }
        const amount=n===1?[1,1,1,2,2,2][i]:n===2?2:3;
        await wallet.order(await wallet.snapshot(id),{type:'dispatch',amount,pledge:n===1&&i<2});
      }
      await host.verifyRisk(await host.snapshot(id));
      if((await host.snapshot(id)).phase===6){
        for(const wallet of clients)await wallet.order(await wallet.snapshot(id),{type:'reinforce',amount:0});
      }
      await host.finalize(await host.snapshot(id));
      const view=await screen(host,true);
      assert.equal(view.report.day,n);
      assert.equal(view.report.status,'Steady');
      assert.equal(view.report.shortfall,0);
      assert.equal(view.history.length,n);
      assert.equal(view.council.length,6);
      assert.ok(view.council.every(d=>d.people===30&&!('stock' in d)));
      if(n===1){
        assert.equal(view.report.extra,1);
        assert.equal((await screen(clients[1],true)).report.extra,0);
        const first=(await host.snapshot(id)).mine;
        await assert.rejects(fhevm.publicDecrypt([first.shipment]));
        await assert.rejects(fhevm.publicDecrypt([first.drawn]));
        assert.equal(view.stock.energy,14);
      }
      if(n===5){
        assert.equal(view.ended,'dawn');
        assert.ok(view.stock.energy>=2);
      }
    }
  });
  it('recovers the initial band and private reinforcement from a fresh browser client',async()=>{
    const [{cityView},{furnaceClient},signers,contract]=await Promise.all([
      import('../view.mjs'),import('../client.mjs'),ethers.getSigners(),ethers.deployContract('ConfidentialFurnace')
    ]);
    await contract.waitForDeployment();
    const connect=i=>furnaceClient(contract.connect(signers[i]),signers[i],fhevm,ethers);
    const host=connect(0),id=await host.open(true);
    for(let i=1;i<6;i++)await connect(i).join(id);
    await host.begin(id);
    const screen=async(i,report=false)=>{
      const client=connect(i),state=await client.snapshot(id);
      return cityView(state,await client.privateStatus(state),report);
    };
    for(let i=0;i<6;i++){
      const wallet=connect(i);
      await wallet.order(await wallet.snapshot(id),{type:'dispatch',amount:i<2?2:1,pledge:i===0});
    }
    const before=await host.snapshot(id);
    assert.equal(before.phase,5);
    assert.equal((await screen(0)).risk,null);
    await host.verifyRisk(before);
    const alert=await screen(0);
    assert.equal(alert.risk,'At risk');
    assert.equal(alert.held,1);
    assert.equal(alert.canRespond,true);
    await assert.rejects(host.order(await host.snapshot(id),{type:'reinforce',amount:3}));
    for(let i=0;i<6;i++){
      const wallet=connect(i);
      await wallet.order(await wallet.snapshot(id),{type:'reinforce',amount:i===0?2:0});
      if(!i){
        const reload=await screen(0);
        assert.equal(reload.canRespond,false);
        assert.equal(reload.aid,2);
        assert.equal((await screen(1)).aid,null);
      }
    }
    await host.finalize(await host.snapshot(id));
    const {report,stock}=await screen(0,true);
    assert.equal(report.risk,'At risk');
    assert.equal(report.aid,2);
    assert.equal(report.extra,0);
    assert.equal(report.status,'Steady');
    assert.equal(stock.energy,7);
    assert.equal((await screen(0)).risk,null);
  });
  it('serves the wallet transport on the main menu and disables plaintext room orders',async()=>{
    const {makeServer}=await import('../../server.mjs');
    const previous=process.env.FURNACE_ADDRESS;
    delete process.env.FURNACE_ADDRESS;
    const server=makeServer();
    if(previous===undefined)delete process.env.FURNACE_ADDRESS;else process.env.FURNACE_ADDRESS=previous;
    const get=(url,method='GET')=>new Promise(resolve=>{
      server.emit('request',{url,method,headers:{'content-type':'application/json'}},{
        setHeader(){},writeHead(status){this.status=status},
        end(body){resolve({status:this.status,text:body.toString()})}
      });
    });
    try{
      const [index,entry,room,legacy,mock]=await Promise.all([get('/'),get('/online.js'),get('/room','POST'),get('/furnace'),get('/local-chain','POST')]);
      const config=JSON.parse((await get('/furnace.json')).text);
      const deployment=require('../sepolia.json');
      assert.equal(config.chainId,11155111);
      assert.equal(config.address,ethers.getAddress(deployment.address));
      assert.equal(config.runtimeHash,deployment.runtimeHash);
      const v1=require('../deployments/v1.json');
      if(config.address===v1.address)assert.deepEqual(config.abi,v1.abi);
      else assert.equal(config.runtimeHash,ethers.keccak256(require('../artifacts/contracts/ConfidentialFurnace.sol/ConfidentialFurnace.json').deployedBytecode));
      assert.match(index.text,/data-furnace="sepolia"/);
      assert.match(index.text,/data-assessment="true"/);
      assert.ok(config.abi.some(item=>item.name==='verifyRisk'));
      assert.ok(config.abi.some(item=>item.name==='reinforce'));
      const disclaimer='This project is not audited, endorsed or operated by Zama. Use at your own risk.';
      for(const path of ['../../README.md','../README.md','../../dist/The-Last-Civilization.html']){
        assert.ok(require('node:fs').readFileSync(require.resolve(path),'utf8').includes(disclaimer));
      }
      assert.ok(index.text.includes(disclaimer));
      assert.match(entry.text,/client\.order/);
      assert.deepEqual([room.status,legacy.status,mock.status],[404,404,404]);
    }finally{server.close()}
  });
});
