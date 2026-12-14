import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {Room} from './rooms.mjs';
import {addFurnace,sepolia} from './zama/serve.mjs';
import {addDocs} from './docs/render.mjs';

const types={png:'image/png',ttf:'font/ttf',js:'text/javascript; charset=utf-8',html:'text/html; charset=utf-8',css:'text/css; charset=utf-8'};
const published=['index.html','style.css','engine.js','atmosphere.js','game.js','online.js',
  'assets/city.png','assets/body.ttf','assets/display.ttf','assets/medium.ttf','design/shaft/booth.png','design/shaft/dark.png'];
export function gameAssets(address,local=false){
  const assets=new Map(published.map(file=>['/'+file,{data:readFileSync(new URL(file,import.meta.url)),type:types[file.split('.').at(-1)]}]));
  assets.set('/',assets.get('/index.html'));
  addFurnace(assets,address,local);
  addDocs(assets,sepolia);
  return assets;
}

export function makeServer(dev=null,address=process.env.FURNACE_ADDRESS||sepolia.address){
  const rooms=new Map();
  const assets=gameAssets(address,!!dev);
  const server=createServer(async(req,res)=>{
    res.setHeader('Cache-Control','no-store');
    res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('X-Content-Type-Options','nosniff');
    const reply=(status,data)=>{
      res.writeHead(status,{'content-type':'application/json; charset=utf-8'});
      res.end(JSON.stringify(data));
    };
    const path=req.url.split('?')[0];
    if(req.method==='GET'||req.method==='HEAD'){
      const asset=assets.get(path)??(/^\/docs(?:\/[a-z-]+)?\/?$/.test(path)
        ? assets.get(path.replace(/\/$/,'')+'/index.html') : undefined);
      if(!asset)return reply(404,{error:'No such page.'});
      res.writeHead(200,{'content-type':asset.type,'content-length':asset.data.length,
        'cache-control':asset.type.startsWith('image/')||asset.type.startsWith('font/')?'public, max-age=3600':'no-cache'});
      return res.end(asset.data);
    }
    if(dev&&path==='/local-chain')return dev(req,reply);
    if(dev||address||req.method!=='POST'||path!=='/room'||!req.headers['content-type']?.startsWith('application/json'))return reply(404,{error:'Unknown request.'});
    try{
      let body='';
      req.setEncoding('utf8');
      for await(const part of req){body+=part;if(body.length>4096)return reply(413,{error:'Request too large.'})}
      const q=JSON.parse(body),now=Date.now();
      if(q.action==='create'){
        if(rooms.size>=128)return reply(503,{error:'Server full. Try again later.'});
        const r=new Room(q.name,now);rooms.set(r.id,r);
        return reply(201,{...r.snapshot(r.members[0],now),key:r.members[0].token});
      }
      const room=rooms.get(q.id);
      if(!room)return reply(404,{error:'Room not found. It may have expired.'});
      if(q.action==='join'){
        const m=room.join(q.name,now);
        return reply(201,{...room.snapshot(m,now),key:m.token});
      }
      const m=room.player(q.key,now);
      room.tick(now);
      if(q.action==='command'){
        room.command(m,q,now);
        if(!room.members.includes(m)){
          if(!room.members.length)rooms.delete(room.id);
          return reply(200,{left:true});
        }
      }else if(q.action!=='sync')return reply(400,{error:'Unknown request.'});
      return reply(200,room.snapshot(m,now));
    }catch(error){
      return reply(400,{error:error.constructor===Error?error.message:'Could not process this request.'});
    }
  });
  const timer=setInterval(()=>{
    const now=Date.now();
    for(const [id,r] of rooms){
      if(r.members.every(m=>now-m.seen>2*60*60*1000))rooms.delete(id);
      else r.tick(now);
    }
  },3000);
  timer.unref();
  server.on('close',()=>clearInterval(timer));
  return server;
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const port=Number(process.env.PORT||4173),host=process.env.HOST||'127.0.0.1';
  const plain=process.argv.includes('--plaintext');
  makeServer(null,plain?null:undefined).listen(port,host,()=>console.log('The Last Civilization · http://'+host+':'+port));
}
