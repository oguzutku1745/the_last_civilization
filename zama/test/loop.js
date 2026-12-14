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
      assert.equal(config.runtimeHash,ethers.keccak256(require('../artifacts/contracts/ConfidentialFurnace.sol/ConfidentialFurnace.json').deployedBytecode));
      assert.match(index.text,/data-furnace="sepolia"/);
      assert.match(entry.text,/client\.order/);
      assert.deepEqual([room.status,legacy.status,mock.status],[404,404,404]);
    }finally{server.close()}
  });
});
