import * as ethers from '/ethers.js';
import {furnaceClient} from '/client.mjs';

export async function connect(){
  if(!window.ethereum)throw Error('Open the game in a browser with an Ethereum wallet.');
  const provider=new ethers.BrowserProvider(window.ethereum);
  if((await provider.getNetwork()).chainId!==11155111n)throw Error('Switch your wallet to Ethereum Sepolia, then try again.');
  const {address,abi,runtimeHash}=await (await fetch('/furnace.json')).json();
  const code=await provider.getCode(address);
  if(code==='0x'||ethers.keccak256(code)!==runtimeHash)throw Error('The Sepolia contract does not match this game build. Check your RPC and reload.');
  const signer=await provider.getSigner();
  for(const event of ['chainChanged','accountsChanged'])window.ethereum.on?.(event,()=>location.reload());
  const sdk=await import('/relayer.js');
  await sdk.initSDK({thread:0});
  const instance=await sdk.createInstance({...sdk.SepoliaConfig,network:window.ethereum});
  return furnaceClient(new ethers.Contract(address,abi,signer),signer,instance,ethers);
}
