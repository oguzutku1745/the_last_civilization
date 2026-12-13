// The same order and proof path runs against a browser SDK instance or Hardhat's test adapter.
// No wallet key or plaintext order is sent to the game server.
export function furnaceClient(contract, signer, sdk, ethers) {
  async function snapshot(id) {
    const [status, account] = await Promise.all([contract.status(id), signer.getAddress()]);
    if (!status.phase) throw Error('Winter not found on this contract.');
    const seats = await Promise.all(Array.from({length:Number(status.humans)},(_,i)=>contract.district(id,i)));
    const seat = seats.findIndex(d=>d.governor.toLowerCase()===account.toLowerCase());
    const night = Number(status.night);
    return { id, seat, account, night, phase:Number(status.phase), integrity:Number(status.integrity),
      humans:seats.length, submitted:Number(status.submitted), deadline:Number(status.deadline),
      outcome:status.outcome, locked:seat>=0 && seats[seat].sentOn===status.night };
  }
  async function open(guests=[]) {
    const receipt=await (await contract.open(guests.map(addr=>ethers.getAddress(addr)))).wait();
    const event=receipt.logs.filter(log=>log.address.toLowerCase()===contract.target.toLowerCase())
      .map(log=>contract.interface.parseLog(log)).find(log=>log?.name==='Opened');
    if(!event)throw Error('Missing winter ID. Check the transaction receipt.');
    return event.args.id;
  }
  async function dispatch(s, amount, pledge) {
    if(s.phase!==1||s.seat<0||s.locked)throw Error('No open order for this wallet.');
    if(!Number.isInteger(amount)||amount<0||amount>4||typeof pledge!=='boolean'||(amount===4&&pledge))
      throw Error('Choose up to four cells including the pledge.');
    const input=sdk.createEncryptedInput(await contract.getAddress(),s.account);
    input.add8(amount);input.addBool(pledge);
    const {handles,inputProof}=await input.encrypt();
    return (await contract.dispatch(s.id,s.night,s.seat,handles[0],handles[1],inputProof)).wait();
  }
  async function finalize(s) {
    if(s.phase!==2)throw Error('No outstanding heat proof.');
    const {abiEncodedClearValues,decryptionProof}=await sdk.publicDecrypt([s.outcome]);
    const [steady]=ethers.AbiCoder.defaultAbiCoder().decode(['bool'],abiEncodedClearValues);
    const receipt=await (await contract.finalize(s.id,s.night,steady,decryptionProof)).wait();
    return {steady,receipt};
  }
  async function privateStatus(s) {
    if(s.seat<0||s.phase===1&&s.locked)throw Error('Private report available after all districts dispatch.');
    const address=await contract.getAddress();
    const {reserve,unused}=await contract.district(s.id,s.seat);
    const pair=sdk.generateKeypair();
    const start=Math.floor(Date.now()/1000)-30;
    const typed=sdk.createEIP712(pair.publicKey,[address],start,1);
    const signature=await signer.signTypedData(typed.domain,
      {UserDecryptRequestVerification:typed.types.UserDecryptRequestVerification},typed.message);
    const result=await sdk.userDecrypt([reserve,unused].map(handle=>({handle,contractAddress:address})),
      pair.privateKey,pair.publicKey,signature,[address],s.account,start,1);
    if(typeof result[reserve]!=='bigint'||typeof result[unused]!=='boolean')throw Error('Incomplete private report.');
    return {energy:Number(result[reserve]),pledge:result[unused]};
  }
  return {snapshot,open,dispatch,finalize,privateStatus,
    timeout:async s=>(await contract.closeAfterTimeout(s.id)).wait()};
}
