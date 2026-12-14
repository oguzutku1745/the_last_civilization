import {readFileSync} from 'node:fs';

// Replace the room transport before game.js runs. No extra entry point or fallback.
export function addFurnace(assets,address,local=false) {
  if(!address&&!local)return;
  if(!local&&(!/^0x[0-9a-fA-F]{40}$/.test(address)||/^0x0+$/.test(address)))throw Error('Invalid FURNACE_ADDRESS');
  const read=file=>readFileSync(new URL(file,import.meta.url));
  const put=(url,file,type='text/javascript; charset=utf-8')=>assets.set(url,{type,data:read(file)});
  put('/online.js','browser.mjs');
  put('/client.mjs','client.mjs');
  put('/view.mjs','view.mjs');
  put('/connect.mjs',local?'dev-client.mjs':'connect.mjs');
  const page=assets.get('/');
  page.data=Buffer.from(page.data.toString().replace('<html lang="en">','<html lang="en" data-furnace="'+(local?'mock':'sepolia')+'">'));
  if(local)return;
  const abi=JSON.parse(read('artifacts/contracts/ConfidentialFurnace.sol/ConfidentialFurnace.json')).abi;
  const bundle='node_modules/@zama-fhe/relayer-sdk/bundle/';
  put('/ethers.js','node_modules/ethers/dist/ethers.min.js');
  put('/relayer.js',bundle+'relayer-sdk-js.js');
  for(const name of ['tfhe_bg.wasm','kms_lib_bg.wasm'])put('/'+name,bundle+name,'application/wasm');
  assets.set('/furnace.json',{type:'application/json',data:Buffer.from(JSON.stringify({address,abi}))});
}
