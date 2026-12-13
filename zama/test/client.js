const assert=require('node:assert/strict');
const {ethers,fhevm}=require('hardhat');

describe('Browser order path with the Zama mock adapter',function(){
  it('creates a two-wallet winter, encrypts orders, verifies the result and opens only the personal report',async()=>{
    const {furnaceClient}=await import('../client.mjs');
    const [host,guest,visitor]=await ethers.getSigners();
    const contract=await ethers.deployContract('ConfidentialFurnace');
    await contract.waitForDeployment();
    const [a,b,c]=[host,guest,visitor].map(s=>furnaceClient(contract.connect(s),s,fhevm,ethers));
    const id=await a.open([guest.address]);
    assert.deepEqual(await a.privateStatus(await a.snapshot(id)),{energy:12,pledge:true});
    await a.dispatch(await a.snapshot(id),3,true);
    await assert.rejects(a.privateStatus(await a.snapshot(id)));
    await assert.rejects(c.dispatch(await c.snapshot(id),1,false));
    await b.dispatch(await b.snapshot(id),4,false);
    const pending=await b.snapshot(id);
    assert.equal(pending.phase,2);
    // Four bots contribute at least four, so the 10-cell target is covered without the pledge.
    assert.equal((await b.finalize(pending)).steady,true);
    const day2=await a.snapshot(id);
    assert.equal(day2.night,2);
    assert.deepEqual(await a.privateStatus(day2),{energy:9,pledge:false});
    assert.deepEqual(await b.privateStatus(await b.snapshot(id)),{energy:8,pledge:true});
    await assert.rejects(c.privateStatus(await c.snapshot(id)));
  });
});
