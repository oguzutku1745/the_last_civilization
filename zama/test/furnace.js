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
  async function assess(id){
    const s=await c.city(id);
    assert.equal(s.phase,5n);
    const decoded=await fhevm.publicDecrypt([s.riskHandle]);
    const [risk]=ethers.AbiCoder.defaultAbiCoder().decode(['uint8'],decoded.abiEncodedClearValues);
    await c.verifyRisk(id,s.night,risk,decoded.decryptionProof);
    return risk;
  }
  async function reinforce(id,night,i,n,account=players[i]){
    const {handles,inputProof}=await fhevm.createEncryptedInput(address,account.address).add8(n).encrypt();
    return (await c.connect(account).reinforce(id,night,i,handles[0],inputProof)).wait();
  }
  async function finishOrders(id){
    if((await c.city(id)).phase===5n)await assess(id);
    const s=await c.city(id);
    if(s.phase===6n){
      for(let i=0;i<Number(s.humans);i++){
        const d=s.seats[i];
        if(d.sentOn===s.night&&d.respondedOn!==s.night)await reinforce(id,s.night,i,0);
      }
    }
  }
  async function result(id){
    await finishOrders(id);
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
    await finishOrders(id);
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
  it('reveals just the band at the 6/7/9/10 boundaries and only after all dispatches',async()=>{
    for(const [total,expected] of [[6,1n],[7,2n],[9,2n],[10,3n]]){
      const id=await open();
      for(let i=0;i<5;i++)await order(id,1,i,Math.min(2,Math.max(0,total-2*i)));
      const partial=await c.city(id);
      assert.equal(partial.riskHandle,ethers.ZeroHash);
      await assert.rejects(fhevm.publicDecrypt([partial.total]));
      await order(id,1,5,0);
      const locked=await c.city(id);
      await assert.rejects(fhevm.publicDecrypt([locked.total]));
      await assert.rejects(fhevm.publicDecrypt([locked.seats[0].shipment]));
      assert.equal(locked.risks[0],0n);
      await assert.rejects(c.finalize(id,1,'0x','0x'));
      const {decryptionProof}=await fhevm.publicDecrypt([locked.riskHandle]);
      await assert.rejects(c.verifyRisk(id,1,expected===1n?2:1,decryptionProof));
      await assert.rejects(c.verifyRisk(id,2,expected,decryptionProof));
      assert.equal(await assess(id),expected);
      await assert.rejects(c.verifyRisk(id,1,expected,decryptionProof));
      const assessed=await c.city(id);
      assert.equal(assessed.risks[0],expected);
      assert.equal(assessed.phase,expected===3n?2n:6n);
      if(expected===3n)await assert.rejects(reinforce(id,1,0,1));
      assert.equal(await settle(id),expected===3n);
    }
  });
  it('limits aid, holds the pledge until last and keeps one assessment even after recovery',async()=>{
    const id=await open();
    await assert.rejects(reinforce(id,1,0,2));
    for(let i=0;i<6;i++)await order(id,1,i,[1,1,1,1,1,2][i],i===0);
    assert.equal(await assess(id),2n);
    const start=await c.city(id);
    await assert.rejects(c.closeEmergency(id,1));
    await assert.rejects(c.reinforce(id,1,0,ethers.ZeroHash,'0x'));
    await assert.rejects(reinforce(id,1,0,1,players[1]));
    await assert.rejects(reinforce(id,2,0,1));
    await assert.rejects(c.work(id,1,0,0));
    await assert.rejects(order(id,1,0,4));
    await reinforce(id,1,0,255);
    await assert.rejects(reinforce(id,1,0,1));
    assert.equal(await stock(id,0),9n);
    const after=await c.city(id);
    assert.equal(after.riskHandle,start.riskHandle);
    assert.equal(after.risks[0],2n);
    assert.equal(after.replies,1n);
    await assert.rejects(fhevm.publicDecrypt([after.seats[0].reinforcement]));
    await assert.rejects(fhevm.publicDecrypt([after.total]));
    assert.equal(await settle(id),true);
    assert.equal(await stock(id,0),7n);
    assert.equal((await c.city(id)).replies,0n);
    assert.equal((await c.city(id)).riskHandle,ethers.ZeroHash);
    await assert.rejects(reinforce(id,1,1,0));
  });
  it('handles both timeouts without charging missing players for emergency fuel',async()=>{
    const id=await open();
    await order(id,1,0,2);
    await order(id,1,1,3);
    await ethers.provider.send('evm_increaseTime',[901]);
    await c.closeAfterTimeout(id,1);
    assert.equal(await assess(id),1n);
    await assert.rejects(reinforce(id,1,2,1));
    await reinforce(id,1,0,1);
    await ethers.provider.send('evm_increaseTime',[301]);
    await assert.rejects(reinforce(id,1,1,2));
    await c.connect(players[7]).closeEmergency(id,1);
    assert.equal(await settle(id),false);
    assert.equal(await stock(id,0),8n);
    assert.equal(await stock(id,1),8n);
    assert.equal(await stock(id,2),11n);
    await ethers.provider.send('evm_increaseTime',[901]);
    await c.closeAfterTimeout(id,2);
    await assess(id);
    assert.equal((await c.city(id)).phase,2n);
  });
  it('reserves the final cell for a pledge and scales the threshold on later nights',async()=>{
    const id=await open();
    for(let i=0;i<6;i++)await order(id,1,i,4);
    await settle(id);
    const demand=11+Number((await c.city(id)).weather===6n);
    const boundary=Math.ceil(0.7*demand);
    for(let i=0;i<6;i++)await order(id,2,i,Math.min(4,Math.max(0,boundary-4*i)));
    assert.equal(await assess(id),2n);
    await settle(id);
    const left=Number(await stock(id,0));
    assert.ok(left===1||left===2);
    for(let i=0;i<6;i++)await order(id,3,i,i===0?left-1:0,i===0);
    assert.equal(await assess(id),1n);
    await reinforce(id,3,0,2);
    assert.equal(await stock(id,0),1n);
    await settle(id);
    assert.equal(await stock(id,0),0n);
    const d=(await c.city(id)).seats[0];
    assert.equal(await fhevm.userDecryptEbool(d.drawn,address,players[0]),true);
    assert.equal(await fhevm.userDecryptEuint(FhevmType.euint8,d.reinforcement,address,players[0]),0n);
  });
});
