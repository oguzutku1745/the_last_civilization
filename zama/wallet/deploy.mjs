import {formatEther,getAddress,keccak256,toQuantity} from '/ethers.js';

const $=id=>document.getElementById(id);
const button=$('action'),status=$('status'),wallet=window.ethereum;
const chain=11155111n;
const {bytecode,runtimeHash}=await (await fetch('/build.json')).json();
const key='city-deployment-'+chain+'-'+runtimeHash;
let hash=localStorage.getItem(key),account;
const rpc=(method,...params)=>wallet.request({method,params});
const amount=wei=>formatEther(wei)+' Sepolia ETH';

async function checkNetwork(){
  if(!wallet)throw Error('Open this link in a browser with an Ethereum wallet extension.');
  if(BigInt(await rpc('eth_chainId'))!==chain)throw Error('Switch your wallet to Ethereum Sepolia (11155111), then check again.');
}

async function preflight(){
  await checkNetwork();
  const [addr]=await rpc('eth_requestAccounts');
  await checkNetwork();
  $('account').textContent=getAddress(addr);
  const [balance,gas,price,...code]=await Promise.all([
    rpc('eth_getBalance',addr,'latest'),rpc('eth_estimateGas',{from:addr,data:bytecode,value:'0x0'}),
    rpc('eth_gasPrice'),
    // Sepolia ACL, executor and KMS verifier from the compiled ZamaConfig.
    ...['0xf0ffdc93b7e186bc2f8cb3daa75d86d1930a433d','0x92c920834ec8941d2c77d188936e1f7a6f49c127',
      '0xbe0e383937d564d7ff0bc3b46c51f0bf8d5c311a'].map(a=>rpc('eth_getCode',a,'latest'))
  ]);
  if(code.some(c=>c==='0x'))throw Error('Zama contracts unavailable. Check your Sepolia RPC.');
  const cost=BigInt(gas)*BigInt(price);
  $('balance').textContent=amount(BigInt(balance));
  $('estimate').textContent=BigInt(gas).toLocaleString()+' gas · '+amount(cost);
  if(BigInt(balance)<cost)throw Error('Fund the displayed address with Sepolia ETH, then check again.');
  return getAddress(addr);
}

async function verify(){
  await checkNetwork();
  $('receipt').href='https://sepolia.etherscan.io/tx/'+hash;
  $('receipt').hidden=false;
  status.textContent='Submitted. Waiting for the Sepolia receipt…';
  for(let i=0;i<60;i++){
    const receipt=await rpc('eth_getTransactionReceipt',hash);
    if(receipt){
      if(BigInt(receipt.status)!==1n){
        localStorage.removeItem(key);hash=null;
        throw Error('Deployment reverted. Review the transaction before trying again.');
      }
      const addr=getAddress(receipt.contractAddress);
      const code=await rpc('eth_getCode',addr,'latest');
      if(keccak256(code)!==runtimeHash)throw Error('Runtime code mismatch. Check the receipt and RPC before using this address.');
      $('address').textContent=addr;
      $('result').hidden=false;
      status.textContent='Deployment confirmed. The deployed code matches this local build. Share only the public address to configure the game.';
      button.hidden=true;
      return;
    }
    await new Promise(resolve=>setTimeout(resolve,3000));
  }
  throw Error('Confirmation pending. Check the receipt again later.');
}

function label(){
  button.textContent=hash?'Check receipt':account?'Deploy on Sepolia':'Connect and check';
}
label();
button.onclick=async()=>{
  button.disabled=true;
  try{
    if(hash)return await verify();
    status.textContent='Checking Sepolia, Zama contracts and deployment cost…';
    const current=await preflight();
    if(account!==current){
      account=current;
      status.textContent='Ready. Review the account and estimated fee before deploying.';
      return;
    }
    if(localStorage.getItem(key)){hash=localStorage.getItem(key);return await verify()}
    await checkNetwork();
    status.textContent='Review the contract creation in your wallet.';
    hash=await rpc('eth_sendTransaction',{from:account,chainId:toQuantity(chain),data:bytecode,value:'0x0'});
    localStorage.setItem(key,hash);
    await verify();
  }catch(error){
    account=null;
    status.textContent=error.code===4001?'Wallet request cancelled.':String(error.message||'Wallet unavailable.').slice(0,200);
  }finally{button.disabled=false;label()}
};
