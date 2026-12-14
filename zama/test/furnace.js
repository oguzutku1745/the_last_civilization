const assert = require('node:assert/strict');
const {ethers,fhevm} = require('hardhat');
const {FhevmType} = require('@fhevm/hardhat-plugin');

describe('ConfidentialFurnace city', function(){
  let c,address,players;
  before(async()=>{
    players=await ethers.getSigners();
    c=await ethers.deployContract('ConfidentialFurnace');
    await c.waitForDeployment();
    address=await c.getAddress();
    await fhevm.assertCoprocessorInitialized(c,'ConfidentialFurnace');
  });
  async function open(n=6){
    await (await c.open(n>1)).wait();
    const id=await c.count();
    if(n>1){
      for(let i=1;i<n;i++)await c.connect(players[i]).join(id);
      await c.begin(id);
    }
    return id;
  }
  async function order(id,night,i,n,pledge=false,account=players[i]){
    const input=fhevm.createEncryptedInput(address,account.address);
    const {handles,inputProof}=await input.add8(n).addBool(pledge).encrypt();
    const receipt=await (await c.connect(account).dispatch(id,night,i,handles[0],handles[1],inputProof)).wait();
    // Includes both the solo bot loop and the six-wallet rotating pledge path.
    const {globalHCU,maxHCUDepth}=fhevm.computeTransactionHCU(receipt);
    if(process.env.SHOW_COST && globalHCU>10000000)console.log(receipt.gasUsed,globalHCU,maxHCUDepth);
    assert.ok(globalHCU<=20_000_000&&maxHCUDepth<=5_000_000);
    assert.ok(receipt.gasUsed<16_777_216n);
    return receipt;
  }
  async function stock(id,i,k=0,signer=players[i]){
    const d=(await c.city(id)).seats[i];
    return fhevm.userDecryptEuint(FhevmType.euint8,d.stock[k],address,signer);
  }
  async function result(id){
    const s=await c.city(id);
    assert.equal(s.phase,2n);
    const decoded=await fhevm.publicDecrypt([...new Set(s.results)]);
    const clear=decoded.abiEncodedClearValues;
    const steady=ethers.AbiCoder.defaultAbiCoder().decode(['bool'],clear)[0];
    return {steady,proof:decoded.decryptionProof,night:s.night,clear};
  }
  async function settle(id){
    const {night,steady,proof,clear}=await result(id);
    await (await c.finalize(id,night,clear,proof)).wait();
    return steady;
  }
  it('solo opens five bot seats, keeps stock private and verifies the public proof',async()=>{
    const id=await open(1);
    await order(id,1,0,255);
    assert.equal(await stock(id,0),7n);
    await assert.rejects(stock(id,0,0,players[1]));
    await assert.rejects(stock(id,1,0,players[0]));
    const {steady,proof,clear}=await result(id);
    const fake=ethers.AbiCoder.defaultAbiCoder().encode(['bool'],[!steady])+clear.slice(66);
    await assert.rejects(c.finalize(id,1,fake,proof));
    await (await c.connect(players[2]).finalize(id,1,clear,proof)).wait();
    assert.equal((await c.city(id)).night,2n);
    await assert.rejects(c.finalize(id,1,clear,proof));
  });
  it('closes the gap once in rotating order and consumes both pledges',async()=>{
    const id=await open();
    for(let i=5;i>=0;i--)await order(id,1,i,[1,1,1,2,2,2][i],i<2);
    assert.equal(await settle(id),true);
    assert.equal(await stock(id,0),9n);
    assert.equal(await stock(id,1),10n);
    const s=await c.city(id);
    assert.equal(await fhevm.userDecryptEbool(s.seats[1].unused,address,players[1]),false);
    await assert.rejects(fhevm.publicDecrypt([s.seats[0].stock[0]]));
  });
  it('rotates first pledge on night two, taking weather into account',async()=>{
    const id=await open();
    for(let i=0;i<6;i++)await order(id,1,i,2);
    await settle(id);
    const weather=Number((await c.city(id)).weather);
    for(let i=0;i<6;i++)await order(id,2,i,i===0||i===1&&weather!==6?1:2,true);
    assert.equal(await settle(id),true);
    assert.equal(await stock(id,0),BigInt(weather===1?6:7));
    assert.equal(await stock(id,1),BigInt(weather===1||weather===6?5:6));
  });
  it('requires membership, correct day, proof and single dispatch, then skips missing seats',async()=>{
    const id=await open(2);
    await assert.rejects(c.join(id));
    await assert.rejects(c.dispatch(id,1,0,ethers.ZeroHash,ethers.ZeroHash,'0x'));
    await assert.rejects(order(id,1,0,1,false,players[1]));
    await assert.rejects(order(id,2,0,1));
    await order(id,1,0,1);
    await assert.rejects(order(id,1,0,1));
    await assert.rejects(c.work(id,1,0,1));
    await assert.rejects(c.closeAfterTimeout(id,1));
    await ethers.provider.send('evm_increaseTime',[901]);
    await c.closeAfterTimeout(id,1);
    await settle(id);
    assert.equal(await stock(id,1),11n);
  });
  it('pays for one city repair before applying the next failure',async()=>{
    const id=await open();
    for(let night=1;night<=4;night++){
      if(night===2){
        await c.work(id,night,0,6);
        await assert.rejects(c.connect(players[1]).work(id,night,1,6));
      }
      if(night===3)await assert.rejects(c.work(id,night,0,6));
      for(let i=0;i<6;i++)await order(id,night,i,0);
      assert.equal(await settle(id),false);
      assert.equal((await c.city(id)).integrity,BigInt(night===1?2:4-night));
    }
    assert.equal((await c.city(id)).ending,1n);
  });
  it('runs five nights, caps depleted stocks and tests seeds after heating',async()=>{
    const id=await open();
    for(let night=1;night<=5;night++){
      if(night===1){await c.work(id,1,0,0);await c.work(id,1,0,1)}
      if(night===2)await c.work(id,2,0,4);
      if(night===3)for(let i=1;i<=3;i++)await c.connect(players[i]).work(id,night,i,2);
      for(let i=0;i<6;i++)await order(id,night,i,4);
      await settle(id);
    }
    const s=await c.city(id);
    assert.equal(s.phase,3n);
    assert.equal(s.ending,3n);
    assert.equal(await stock(id,0),0n);
    await assert.rejects(order(id,5,0,1));
  });
});
