import test from 'node:test';
import assert from 'node:assert/strict';
import {chapters,route} from './chapters.mjs';
import {addDocs} from './render.mjs';
import {sepolia} from '../zama/serve.mjs';

const pages=chapters(sepolia);
const docs=new Map();
addDocs(docs,sepolia);
const paths=new Set(pages.map(page=>route(page.slug)));
const html=path=>docs.get(path+'index.html').data.toString();

test('the documentation export is isolated and does not load a wallet or the game',()=>{
  for(const name of docs.keys())assert.ok(name.startsWith('/docs/'));
  assert.equal(paths.size,pages.length);
  for(const path of paths){
    const body=html(path);
    assert.ok(body.includes('This project is not audited, endorsed or operated by Zama. Use at your own risk.'));
    assert.deepEqual([...body.matchAll(/<script[^>]+src="([^"]+)"/g)].map(m=>m[1]),['/docs/guide.js']);
    assert.equal((body.match(/aria-current="page"/g)||[]).length,1);
  }
  assert.ok(html('/docs/network/').includes(sepolia.address));
  assert.ok(html('/docs/network/').includes(sepolia.runtimeHash));
});

test('each search result, chapter link and heading points to an existing section',()=>{
  const results=JSON.parse(docs.get('/docs/search.json').data);
  const check=(url,current)=>{
    const [target,anchor]=url.split('#');
    const page=target||current;
    assert.ok(paths.has(page),url);
    if(anchor)assert.ok(html(page).includes('id="'+anchor+'"'),url);
  };
  for(const row of results)check(row.path);
  for(const path of paths){
    for(const [,url] of html(path).matchAll(/href="((?:\/docs\/|#)[^"]*)"/g)){
      if(!docs.has(url))check(url,path);
    }
  }
});
