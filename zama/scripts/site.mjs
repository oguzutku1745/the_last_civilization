// Only the Sepolia browser assets and redistribution notices go to the host.
import {mkdir,readFile,writeFile,readdir} from 'node:fs/promises';
import {dirname,join,relative,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {gameAssets} from '../../server.mjs';
import {sepolia} from '../serve.mjs';

const root=fileURLToPath(new URL('../../',import.meta.url));
const project=join(root,'.deploy/the-last-civilization');
const files=new Map();
for(const [url,{data}] of gameAssets(sepolia.address)){
  if(url!=='/')files.set('public'+url,data);
}
const licenses=['assets/OFL.txt','assets/condensed-OFL.txt','zama/node_modules/ethers/LICENSE.md',
  'zama/node_modules/@zama-fhe/relayer-sdk/LICENSE'];
const notices=await Promise.all(licenses.map(async path=>path+'\n\n'+await readFile(join(root,path),'utf8')));
files.set('public/licenses.txt',notices.join('\n\n'));
files.set('.vercelignore','.env*\n.vercel/\n.gitignore\n');
files.set('vercel.json',await readFile(join(root,'zama/vercel.json')));
await mkdir(project,{recursive:true});
async function checkDirectory(dir){
  for(const entry of await readdir(dir,{withFileTypes:true})){
    const path=resolve(dir,entry.name),key=relative(project,path);
    if(entry.isDirectory()&&key==='.vercel')continue;
    if(entry.isFile()&&['.gitignore','.env.local'].includes(key))continue; // added by vercel link
    if(entry.isDirectory()&&[...files.keys()].some(k=>k.startsWith(key+'/')))await checkDirectory(path);
    else if(!entry.isFile()||!files.has(key))throw Error('Unexpected deployment file: '+key);
  }
}
await checkDirectory(project);
await Promise.all([...files].map(async([name,data])=>{
  const path=join(project,name);
  await mkdir(dirname(path),{recursive:true});
  await writeFile(path,data);
}));
console.log('Sepolia '+sepolia.address+' · '+(files.size-2)+' public files in '+relative(root,project));
