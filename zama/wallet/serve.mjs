// Separate loopback-only process. This tool is never served by the game server.
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {keccak256} from 'ethers';

const read=file=>readFileSync(new URL(file,import.meta.url));
const {bytecode,deployedBytecode}=JSON.parse(read('../artifacts/contracts/ConfidentialFurnace.sol/ConfidentialFurnace.json'));
const files=new Map([
  ['/', ['text/html',read('index.html')]],
  ['/deploy.js',['text/javascript',read('deploy.mjs')]],
  ['/ethers.js',['text/javascript',read('../node_modules/ethers/dist/ethers.min.js')]],
  ['/build.json',['application/json',JSON.stringify({bytecode,runtimeHash:keccak256(deployedBytecode)})]]
]);
const host='127.0.0.1',port=4175;
createServer((req,res)=>{
  const file=files.get(req.url);
  if(!file||req.method!=='GET'||req.headers.host!==host+':'+port){
    res.writeHead(404);return res.end();
  }
  res.writeHead(200,{'Content-Type':file[0]+'; charset=utf-8','Cache-Control':'no-store',
    'Content-Security-Policy':"default-src 'self'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
    'Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'});
  res.end(file[1]);
}).listen(port,host,()=>console.log('Sepolia deployment · http://'+host+':'+port));
