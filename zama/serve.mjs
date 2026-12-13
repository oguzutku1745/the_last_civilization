import {readFileSync} from 'node:fs';

// Opt in only on the server. Nothing from node_modules is exposed via a directory route.
export function addFurnace(assets,address) {
  if(!address)return;
  if(!/^0x[0-9a-fA-F]{40}$/.test(address)||/^0x0+$/.test(address))throw Error('Invalid FURNACE_ADDRESS');
  const read=file=>readFileSync(new URL(file,import.meta.url));
  const abi=JSON.parse(read('artifacts/contracts/ConfidentialFurnace.sol/ConfidentialFurnace.json')).abi;
  const bundle='node_modules/@zama-fhe/relayer-sdk/bundle/';
  const js='text/javascript; charset=utf-8';
  const put=(url,file,type=js)=>assets.set(url,{type,data:read(file)});
  put('/furnace','furnace.html','text/html; charset=utf-8');
  put('/furnace.js','browser.mjs');
  put('/client.mjs','client.mjs');
  put('/ethers.js','node_modules/ethers/dist/ethers.min.js');
  put('/relayer.js',bundle+'relayer-sdk-js.js');
  for(const name of ['tfhe_bg.wasm','kms_lib_bg.wasm'])put('/'+name,bundle+name,'application/wasm');
  assets.set('/furnace.json',{type:'application/json',data:Buffer.from(JSON.stringify({address,abi}))});
  const page=assets.get('/');
  page.data=Buffer.from(page.data.toString().replace('<html lang="en">','<html lang="en" data-furnace="sepolia">'));
}
