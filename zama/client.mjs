// The map uses the vault last, Solidity puts the host first.
export const mapSeat=seat=>(seat+5)%6;
const chainSeat=i=>(i+1)%6;
const resources=['energy','food','water','materials'];
const jobs=['grow','filter','power','recover','insulate','rest','repair'];
const calls=['give','ask','rally'];
const unique=handles=>[...new Set(handles)];
const confirmed=async tx=>(await tx).wait();

// The browser and the Hardhat adapter share the complete order and proof path.
export function furnaceClient(contract, signer, sdk, ethers) {
  let session,cache;
  async function snapshot(id) {
    const [city,account]=await Promise.all([contract.city(id),signer.getAddress()]);
    if(!city.phase)throw Error('Winter not found on this contract.');
    const seat=city.seats.findIndex(d=>d.governor.toLowerCase()===account.toLowerCase());
    const mine=city.seats[seat];
    return {id,city,seat,account,mine,night:Number(city.night),phase:Number(city.phase),
      humans:Number(city.humans),submitted:Number(city.submitted),deadline:Number(city.deadline),
      locked:!!mine&&(mine.sentOn===city.night||!mine.people||!mine.morale)};
  }
  async function open(lobby=false) {
    const receipt=await confirmed(contract.open(lobby));
    const event=receipt.logs.filter(log=>log.address.toLowerCase()===contract.target.toLowerCase())
      .map(log=>contract.interface.parseLog(log)).find(log=>log?.name==='Opened');
    if(!event)throw Error('Missing winter ID. Check the transaction receipt.');
    return event.args.id;
  }
  async function order(s,o) {
    if(o.type==='reinforce'){
      if(s.phase!==6||!s.mine||Number(s.mine.sentOn)!==s.night||Number(s.mine.respondedOn)===s.night)
        throw Error('No open emergency order for this wallet.');
      if(!Number.isInteger(o.amount)||o.amount<0||o.amount>2)throw Error('Choose zero to two extra cells.');
      const input=sdk.createEncryptedInput(await contract.getAddress(),s.account);
      input.add8(o.amount);
      const {handles,inputProof}=await input.encrypt();
      return confirmed(contract.reinforce(s.id,s.night,s.seat,handles[0],inputProof));
    }
    if(s.phase!==1||s.seat<0||s.locked)throw Error('No open order for this wallet.');
    const args=[s.id,s.night,s.seat],peer=chainSeat(o.district);
    switch(o.type){
      case 'work':return confirmed(contract.work(...args,jobs.indexOf(o.id)));
      case 'contact':return confirmed(contract.contact(...args,peer,calls.indexOf(o.kind),resources.indexOf(o.resource||'energy')));
      case 'swap':return confirmed(contract.propose(...args,peer,resources.indexOf(o.give),resources.indexOf(o.take)));
      case 'sign':return confirmed(contract.respond(...args,peer,o.approve));
      case 'trade':case 'dispatch':break;
      default:throw Error('Unknown district order.');
    }
    const input=sdk.createEncryptedInput(await contract.getAddress(),s.account);
    if(o.type==='trade'){
      if(!Number.isInteger(o.bid)||o.bid<1||o.bid>4)throw Error('Offer one to four supplies.');
      input.add8(o.bid);
      const {handles,inputProof}=await input.encrypt();
      return confirmed(contract.trade(...args,peer,handles[0],inputProof));
    }
    if(!Number.isInteger(o.amount)||o.amount<0||o.amount>4||typeof o.pledge!=='boolean'||(o.amount===4&&o.pledge))
      throw Error('Choose up to four cells including the pledge.');
    input.add8(o.amount);input.addBool(o.pledge);
    const {handles,inputProof}=await input.encrypt();
    return confirmed(contract.dispatch(...args,handles[0],handles[1],inputProof));
  }
  async function verifyRisk(s) {
    if(s.phase!==5)throw Error('No pending furnace assessment.');
    const {abiEncodedClearValues,decryptionProof}=await sdk.publicDecrypt([s.city.riskHandle]);
    const [band]=ethers.AbiCoder.defaultAbiCoder().decode(['uint8'],abiEncodedClearValues);
    return confirmed(contract.verifyRisk(s.id,s.night,band,decryptionProof));
  }
  async function finalize(s) {
    if(s.phase!==2)throw Error('No outstanding heat proof.');
    const {abiEncodedClearValues,decryptionProof}=await sdk.publicDecrypt(unique(s.city.results));
    return confirmed(contract.finalize(s.id,s.night,abiEncodedClearValues,decryptionProof));
  }
  // Reuse a single wallet authorization in memory. Never save a key, signature or private inventory.
  async function privateStatus(s) {
    if(!s.mine||s.phase===4)throw Error('No district assigned to this wallet.');
    const d=s.mine;
    const fields={...Object.fromEntries([...resources,'morale'].map((k,i)=>[k,d.stock[i]])),
      pledge:d.unused,insulated:d.insulated};
    if(d.sentOn&&(Number(d.sentOn)<s.night||s.phase===3||s.phase===6)){
      fields.shipment=d.shipment;
      fields.offered=d.offered;
      if(Number(d.sentOn)<s.night||s.phase===3)fields.drawn=d.drawn;
      if(d.respondedOn===d.sentOn)fields.reinforcement=d.reinforcement;
    }
    if(d.trade&&!d.pending)fields.accepted=d.accepted;
    if(d.contact)fields.delivered=d.delivered;
    const key=JSON.stringify([s.account,fields]);
    if(cache?.key===key)return cache.values;
    const address=await contract.getAddress();
    const start=Math.floor(Date.now()/1000)-30;
    if(!session||session.account!==s.account||start-session.start>3600){
      const pair=sdk.generateKeypair();
      const typed=sdk.createEIP712(pair.publicKey,[address],start,1);
      const signature=await signer.signTypedData(typed.domain,
        {UserDecryptRequestVerification:typed.types.UserDecryptRequestVerification},typed.message);
      session={pair,signature,start,account:s.account};
    }
    const handles=unique(Object.values(fields)).map(handle=>({handle,contractAddress:address}));
    const {pair,signature}=session;
    const result=await sdk.userDecrypt(handles,pair.privateKey,pair.publicKey,signature,[address],s.account,session.start,1);
    const values={};
    for(const [k,h] of Object.entries(fields)){
      const numeric=resources.includes(k)||k==='morale'||k==='shipment'||k==='reinforcement';
      if(typeof result[h]!== (numeric?'bigint':'boolean'))throw Error('Incomplete private inventory. Retry shortly.');
      values[k]=numeric?Number(result[h]):result[h];
    }
    cache={key,values};
    return values;
  }
  return {snapshot,open,order,verifyRisk,finalize,privateStatus,
    join:id=>confirmed(contract.join(id)),begin:id=>confirmed(contract.begin(id)),
    timeout:s=>confirmed(s.phase===6?contract.closeEmergency(s.id,s.night):contract.closeAfterTimeout(s.id,s.night))};
}
