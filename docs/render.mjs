import {readFileSync} from 'node:fs';
import {chapters,route,repo} from './chapters.mjs';

const symbols={
  search:'M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0ZM16 16l6 6',
  book:'M12 6Q8 3 2 5v15q5-2 10 1 5-3 10-1V5q-6-2-10 1v15',
  right:'M3 12h17m-7-7 7 7-7 7',left:'M21 12H4m7-7-7 7 7 7',
  external:'M7 17 18 6M7 6h11v11',chevron:'m9 6 6 6-6 6',down:'m6 9 6 6 6-6',
  menu:'M3 6h18M3 12h18M3 18h18',close:'M5 5l14 14m0-14L5 19',
  home:'M2 11 12 3l10 8M5 9v12h5v-6h4v6h5V9',
  bolt:'M14 2 4 14h7l-1 8 10-12h-7z',
  steel:'m2 8 10-5 10 5-10 5zM2 12l10 5 10-5M2 16l10 5 10-5',
  leaf:'M4 20 17 8M7 17C-1 4 14 6 21 3c-1 7 0 20-14 14Z',
  water:'M12 2C10 6 5 10 5 15a7 7 0 0 0 14 0c0-5-5-9-7-13Z',
  plus:'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z',
  seed:'M12 22v-6Q12 6 22 6v3q0 7-10 7Zm0 1Q2 17 2 8q10 0 10 9Z',
  flame:'M12 2c1 6-7 7-7 13a7 7 0 1 0 14 0Q19 11 17 9l-2 3q2-6-3-10Z',
  link:'M10 14l4-4M7 11 5 13a4 4 0 0 0 6 6l3-3M17 13l2-2a4 4 0 0 0-6-6l-3 3'
};
const icon=(key,size=18)=>`<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${symbols[key]}"/></svg>`;
const logo='<svg class="logo" aria-hidden="true" width="36" height="36" viewBox="0 0 44 44" fill="currentColor"><path d="M22 1 2 37h6L22 12l14 25h6zM22 19 11 39h6l5-9 5 9h6zM20 38h4v4h-4z"/></svg>';
const rooms=[
  ['Power Station','bolt',16,38,'Supplies energy in exchange for materials.'],
  ['Foundry','steel',16,64,'Trades four materials for a successful bid in water.'],
  ['Greenhouse','leaf',16,88,'Produces food and needs energy for its lamps.'],
  ['Reservoir','water',84,38,'Offers water in return for food.'],
  ['Infirmary','plus',84,64,'Trades medical care for food to restore morale.'],
  ['Seed Vault','seed',84,88,'The host protects the seeds. Keep two energy after the fifth night.'],
  ['Furnace','flame',48,62,'All six districts contribute energy to keep the city warm.']
];
function cityMap(){
  return `<figure class="cutaway"><div class="city">
    <img alt="Six underground districts surrounding a central furnace" src="/assets/city.png" width="1672" height="941" fetchpriority="high">
    ${rooms.map(([label,key,x,y,body])=>`<button style="left:${x}%;top:${y}%" data-description="${body}" aria-label="${label}" aria-pressed="${key==='flame'}">${icon(key,15)}<span>${label}</span></button>`).join('')}
    </div><figcaption aria-live="polite"><strong>Furnace</strong><span>${rooms.at(-1)[4]}</span></figcaption></figure>`;
}
const booth='<figure><img alt="Dispatch booth overlooking the furnace chamber" src="/design/shaft/booth.png"></figure>';
const short=page=>page.slug?page.title:'Introduction';
const escape=s=>s.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');
function navigation(pages,current){
  const groups=[...new Set(pages.map(c=>c.group))];
  const entry=p=>`<a href="${route(p.slug)}" ${p===current?'aria-current="page"':''}>${p.slug?'':icon('book')}${short(p)}</a>`;
  return `<nav aria-label="Chapters">${entry(pages[0])}${groups.slice(1).map(group=>`
    <details open><summary>${group}${icon('down',15)}</summary>${pages.filter(c=>c.group===group).map(entry).join('')}</details>`).join('')}
    <div class="sources"><a href="${repo}">GitHub repository ${icon('external',16)}</a><a href="/docs/network/#deployment">Contract details ${icon('chevron',14)}</a></div>
    </nav>`;
}
function neighbor(page,previous=false){
  if(!page)return '<span></span>';
  return `<a href="${route(page.slug)}">${previous?icon('left'):''}<span><small>${previous?'Previous':'Next'}</small>${short(page)}</span>${previous?'':icon('right')}</a>`;
}
function pageHtml(pages,page,i){
  const {slug,title,group,lead,sections,media}=page;
  const name=slug?title+' · The Last Civilization':'The Last Civilization';
  const toc=sections.map(([key,label])=>`<a href="#${key}">${label}</a>`).join('');
  return `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(name)} · Documentation</title>
<meta name="description" content="${escape(lead)}">
<meta name="theme-color" content="#101311">
<meta property="og:title" content="${escape(name)} · Documentation">
<meta property="og:description" content="${escape(lead)}">
<meta property="og:image" content="https://the-last-civilization-game.vercel.app/assets/city.png">
<link rel="canonical" href="https://the-last-civilization-game.vercel.app${route(slug)}">
<link rel="preload" href="/assets/display.ttf" as="font" type="font/ttf" crossorigin>
<link rel="stylesheet" href="/docs/guide.css">
<script defer src="/docs/guide.js"></script>
</head>
<body>
<a class="skip" href="#content">Skip to content</a>
<header><div class="bar">
<button class="navtoggle" aria-expanded="false" aria-controls="sidebar" aria-label="Toggle chapters">${icon('menu',22)}</button>
<a class="brand" href="/docs/">${logo}<span>The Last<br>Civilization</span></a>
<a class="docs" href="/docs/">Docs</a>
<button id="search" aria-label="Search documentation">${icon('search')}<span>Search docs</span><kbd>/</kbd></button>
<a class="github" href="${repo}">GitHub ${icon('external',17)}</a>
<a class="play" href="/">Play now ${icon('right',19)}</a></div></header>
<div class="layout">
<aside id="sidebar">${navigation(pages,page)}</aside>
<main id="content">
<div class="crumb"><a href="/docs/" aria-label="Docs home">${icon('home',16)}</a>${icon('chevron',13)}<span>${group}</span>${icon('chevron',13)}<b>${short(page)}</b></div>
<article><h1>${title}</h1>
<p class="lead">${lead}</p>
${media==='map'?cityMap():media==='booth'?booth:''}
<details class="contents"><summary>On this page ${icon('down',15)}</summary>${toc}</details>
${sections.map(([key,label,html])=>`<section><h2 id="${key}"><a href="#${key}">${label}${icon('link',20)}</a></h2>${html}</section>`).join('')}
</article>
<nav class="pager" aria-label="Adjacent chapters">${neighbor(pages[i-1],true)}${neighbor(pages[i+1])}</nav>
<footer>This project is not audited, endorsed or operated by Zama. Use at your own risk.</footer>
</main>
<aside class="outline"><nav aria-label="On this page"><small>On this page</small>${toc}</nav></aside>
</div>
<dialog id="finder" aria-label="Search documentation">
<div class="searchbar">${icon('search',21)}<input type="search" aria-label="Search terms" placeholder="Search the documentation" autocomplete="off"><button aria-label="Close search">${icon('close',20)}</button></div>
<div class="matches"></div><div class="keyhelp">↑ ↓ &nbsp; Navigate &nbsp; · &nbsp; Enter &nbsp; Open &nbsp; · &nbsp; Esc &nbsp; Close</div>
</dialog>
</body></html>`;
}

export function addDocs(assets,deployment){
  const pages=chapters(deployment);
  const index=[];
  const put=(name,type,data)=>assets.set('/docs/'+name,{type:type+'; charset=utf-8',data:Buffer.from(data)});
  pages.forEach((page,i)=>{
    const {slug,lead,title,sections}=page;
    put((slug?slug+'/':'')+'index.html','text/html',pageHtml(pages,page,i));
    const path=route(slug);
    index.push({label:title,group:'Documentation',path,text:lead});
    for(const [key,label,html] of sections){
      const text=html.replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();
      index.push({label,group:title,path:path+'#'+key,text});
    }
  });
  put('search.json','application/json',JSON.stringify(index));
  put('guide.js','text/javascript',readFileSync(new URL('guide.js',import.meta.url)));
  put('guide.css','text/css',readFileSync(new URL('guide.css',import.meta.url)));
}
