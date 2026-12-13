const assert = require('node:assert/strict');
const {ethers,fhevm} = require('hardhat');
const {FhevmType} = require('@fhevm/hardhat-plugin');

describe('ConfidentialFurnace', function(){
  let c,address,players;
  before(async()=>{
    players=await ethers.getSigners();
    c=await ethers.deployContract('ConfidentialFurnace');
    await c.waitForDeployment();
    address=await c.getAddress();
    await fhevm.assertCoprocessorInitialized(c,'ConfidentialFurnace');
  });
  async function open(n=6){
    await (await c.open(players.slice(1,n).map(x=>x.address))).wait();
    return c.count();
  }
  async function order(id,night,i,n,pledge=false,account=players[i]){
    const input=fhevm.createEncryptedInput(address,account.address);
    const {handles,inputProof}=await input.add8(n).addBool(pledge).encrypt();
    return (await c.connect(account).dispatch(id,night,i,handles[0],handles[1],inputProof)).wait();
  }
  async function reserve(id,i,signer=players[i]){
    const d=await c.district(id,i);
    return fhevm.userDecryptEuint(FhevmType.euint8,d.reserve,address,signer);
  }
  async function result(id){
    const s=await c.status(id);
    assert.equal(s.phase,2n);
    const decoded=await fhevm.publicDecrypt([s.outcome]);
    const steady=ethers.AbiCoder.defaultAbiCoder().decode(['bool'],decoded.abiEncodedClearValues)[0];
    return {steady,proof:decoded.decryptionProof,night:s.night};
  }
  async function settle(id){
    const {night,steady,proof}=await result(id);
    await (await c.finalize(id,night,steady,proof)).wait();
    return steady;
  }
  it('solo opens five bot seats, keeps reserve private and checks the public proof',async()=>{
    const id=await open(1);
    await order(id,1,0,255);
    assert.equal(await reserve(id,0),8n);
    await assert.rejects(reserve(id,0,players[1]));
    await assert.rejects(reserve(id,1,players[0]));
    const {steady,proof}=await result(id);
    await assert.rejects(c.finalize(id,1,!steady,proof));
    await (await c.connect(players[2]).finalize(id,1,steady,proof)).wait();
    assert.equal((await c.status(id)).night,2n);
    await assert.rejects(c.finalize(id,1,steady,proof));
  });
  it('closes the gap once in seat order, spends both offers, and rotates next night',async()=>{
    const id=await open();
    for(let i=5;i>=0;i--)await order(id,1,i,[1,1,1,2,2,2][i],i<2);
    assert.equal(await settle(id),true);
    assert.equal(await reserve(id,0),10n);
    assert.equal(await reserve(id,1),11n);
    assert.equal(await fhevm.userDecryptEbool((await c.district(id,1)).unused,address,players[1]),false);
    for(let i=0;i<6;i++)await order(id,2,i,[1,1,2,2,2,2][i],true);
    assert.equal(await settle(id),true);
    assert.equal(await reserve(id,1),10n);
    assert.equal(await reserve(id,2),8n);
    assert.equal(await reserve(id,3),8n);
  });
  it('requires the named wallet, one dispatch per night and a valid council',async()=>{
    await assert.rejects(c.open([players[0].address]));
    await assert.rejects(c.open([ethers.ZeroAddress]));
    const id=await open(2);
    await assert.rejects(c.dispatch(id,1,0,ethers.ZeroHash,ethers.ZeroHash,'0x'));
    await assert.rejects(order(id,1,0,1,false,players[1]));
    await assert.rejects(order(id,2,0,1));
    await order(id,1,0,1);
    await assert.rejects(order(id,1,0,1));
    await assert.rejects(c.closeAfterTimeout(id));
    await ethers.provider.send('evm_increaseTime',[901]);
    await (await c.closeAfterTimeout(id)).wait();
    await settle(id);
    assert.equal(await reserve(id,1),12n);
  });
  it('runs five nights, caps depleted reserves, and seals the final result',async()=>{
    const id=await open();
    for(let night=1;night<=5;night++){
      for(let i=0;i<6;i++)await order(id,night,i,4);
      assert.equal(await settle(id),night<=3);
    }
    const s=await c.status(id);
    assert.equal(s.phase,3n);
    assert.equal(s.integrity,1n);
    assert.equal(await reserve(id,0),0n);
    await assert.rejects(order(id,5,0,1));
  });
  it('rotates priority to seat one on night two and never publicly opens a reserve',async()=>{
    const id=await open();
    for(let i=0;i<6;i++)await order(id,1,i,2);
    await settle(id);
    for(let i=0;i<6;i++)await order(id,2,i,i<2?1:2,true);
    await settle(id);
    assert.equal(await reserve(id,0),9n);
    assert.equal(await reserve(id,1),8n);
    await assert.rejects(fhevm.publicDecrypt([(await c.district(id,0)).reserve]));
  });
  it('ends a winter immediately after its third furnace failure',async()=>{
    const id=await open();
    for(let night=1;night<=3;night++){
      for(let i=0;i<6;i++)await order(id,night,i,0);
      assert.equal(await settle(id),false);
    }
    assert.equal((await c.status(id)).phase,3n);
  });
});
