'use strict';
const one=selector=>document.querySelector(selector);
const all=selector=>[...document.querySelectorAll(selector)];

const menu=one('.navtoggle');
function showMenu(open){
  document.body.classList.toggle('menu',open);
  one('main').inert=open;
  menu.setAttribute('aria-expanded',String(open));
}
menu.onclick=()=>showMenu(!document.body.classList.contains('menu'));
document.addEventListener('click',e=>{
  if(!e.target.closest('#sidebar,.navtoggle'))showMenu(false);
});
matchMedia('(max-width:810px)').addEventListener('change',()=>showMenu(false));

const figure=one('.city');
if(figure){
  figure.addEventListener('click',e=>{
    const button=e.target.closest('button');
    if(!button)return;
    for(const pin of all('.city button'))pin.setAttribute('aria-pressed',String(pin===button));
    one('figcaption strong').textContent=button.getAttribute('aria-label');
    one('figcaption span').textContent=button.dataset.description;
  });
}
const exercise=one('[data-example]');
if(exercise){
  const describe=()=>{
    const n=Number(one('input[name=aid]:checked').value);
    const total=8+n;
    all('.cells i').forEach((el,i)=>{
      el.className=i<total?'lit':i===total?'pledge':'';
    });
    one('output').textContent=[
      'Your pledge adds the ninth cell. The city still falls one short and loses an integrity point.',
      'You send one cell and the pledge supplies the tenth. The furnace holds.',
      'Your two cells cover demand. You keep the pledged cell, but the pledge opportunity is spent.'
    ][n];
  };
  exercise.addEventListener('change',describe);
  describe();
}

const headings=all('section h2');
const links=all('.outline a');
function highlight(){
  const atBottom=window.scrollY+innerHeight>=document.documentElement.scrollHeight-3;
  const active=atBottom?links.length-1:Math.max(0,headings.findLastIndex(h=>h.getBoundingClientRect().top<=135));
  links.forEach((a,i)=>{
    a.classList.toggle('current',i===active);
    if(i===active)a.setAttribute('aria-current','location');
    else a.removeAttribute('aria-current');
  });
}
addEventListener('scroll',highlight,{passive:true});
addEventListener('resize',highlight);
addEventListener('load',highlight);
highlight();

const finder=one('#finder'),field=one('#finder input'),results=one('.matches');
let pages,selected;
function message(text){
  const p=document.createElement('p');
  p.textContent=text;
  results.replaceChildren(p);
}
function focusResult(n){
  const items=all('.matches a');
  if(!items.length)return;
  selected=(n+items.length)%items.length;
  items.forEach((row,i)=>row.classList.toggle('selected',i===selected));
  items[selected].scrollIntoView({block:'nearest'});
}
function search(){
  if(!pages)return;
  const words=field.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const hits=[];
  for(const entry of pages){
    const {label,group,text,path}=entry;
    if(!words.length&&path.includes('#'))continue;
    const title=label.toLowerCase(),body=(group+' '+text).toLowerCase();
    if(words.every(w=>title.includes(w)||body.includes(w))){
      hits.push({entry,score:words.filter(w=>title.includes(w)).length});
    }
  }
  if(!hits.length)return message('No matching chapters. Try “pledge”, “trade” or “wallet”.');
  results.replaceChildren();
  hits.sort((a,b)=>b.score-a.score).forEach(({entry})=>{
    const a=document.createElement('a'),caption=document.createElement('span');
    a.href=entry.path;
    a.textContent=entry.label;
    caption.textContent=entry.group;
    a.append(caption);
    a.onclick=()=>finder.close();
    results.append(a);
  });
  focusResult(0);
}
async function openSearch(){
  showMenu(false);
  field.value='';
  finder.showModal();
  field.focus();
  if(!pages){
    message('Loading chapters…');
    try{
      const response=await fetch('/docs/search.json');
      if(!response.ok)throw Error();
      pages=await response.json();
    }catch{return message('Search could not load. Use the chapter menu or reopen search to retry.')}
  }
  search();
}
one('#search').onclick=openSearch;
one('#finder button').onclick=()=>finder.close();
finder.onclick=e=>{if(e.target===finder)finder.close()};
field.oninput=search;
field.onkeydown=e=>{
  if(e.key==='Enter'){e.preventDefault();one('.matches .selected')?.click()}
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){
    e.preventDefault();
    focusResult(selected+(e.key==='ArrowDown'?1:-1));
  }
};
document.addEventListener('keydown',e=>{
  if(finder.open)return;
  if(e.key==='Escape'&&document.body.classList.contains('menu')){showMenu(false);menu.focus()}
  if(e.key==='/'||(e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){
    e.preventDefault();
    openSearch();
  }
});
