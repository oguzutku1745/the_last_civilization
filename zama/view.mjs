import {mapSeat} from './client.mjs';

export const short=addr=>addr.slice(0,6)+'…'+addr.slice(-4);
const endings=[null,'blackout','deserted','sacrifice','survivors','dawn'];
const bands=[null,'Critical','At risk','Stable'];
const results=['','Steady','Strained','Blackout'];

// Translate a single contract snapshot plus the governor's own decrypted fields.
// Never simulate a rival's stock or calculate a winner in the browser.
export function cityView(s,privateData,showReport=false) {
  const {districtsAll,delegates,resources,forecast,temps,work,expense,goal}=globalThis.Winter;
  const {city:c,night,seat,humans:players,mine:a}=s;
  const active=mapSeat(seat);
  const ended=endings[c.ending];
  const assessment=!!c.risks;
  const band=n=>bands[Number(c.risks?.[n-1]??0)];
  const emergency=s.phase===6;
  const dispatched=Number(a.sentOn)===night;
  const answered=Number(a.respondedOn)===night;
  const history=Array.from(c.history,Number).filter(Boolean).map((code,i)=>({day:i+1,status:results[code]}));
  const report=ended||showReport?history.at(-1):null;
  const day=report?.day||night;
  const weather=Array.from(c.forecasts,n=>forecast[n]);
  const event=weather[day-1];
  const risk=band(day);
  const {pledge,insulated,accepted,delivered}=privateData;
  const morale=report||s.phase!==1?Number(a.morale):privateData.morale;
  const stock=Object.fromEntries(resources.map(k=>[k,privateData[k]]));
  const council=districtsAll.map((d,i)=>{
    const j=(i+1)%6,g=c.seats[j],bot=j>=players,online=!!(g.people&&g.morale);
    const want=online&&bot&&j===Number(c.distress)&&!report?(j===4?'food':'water'):null;
    const locked=Number(g.sentOn)===night;
    const status=!online?'Offline':locked?'Locked':g.morale<40||g.people<16?'Critical':want?'Lost '+want:bot?'Working':'Planning';
    return {...d,size:!online||!bot?0:i===4?Math.min(d.size,100-morale):d.size,
      delegate:bot?delegates[i]:short(g.governor),locked,online,bot,people:Number(g.people),
      morale:active===i?morale:Number(g.morale),lost:Number(g.lost),status,want,
      canRally:bot&&!g.rallied,spare:resources};
  });
  const actions=Number(a.shifts),integrity=Number(c.integrity);
  const base={weather,day,actions,integrity,repaired:c.repaired||!!c.repairer,stock,morale,insulated};
  const news=[{day,title:event.title,body:event.text}];
  const distressed=council.find(d=>d.want);
  if(distressed)news.unshift({day,title:'Workshop outage',body:distressed.name+' lost '+distressed.want+' this morning.'});
  const contact=a.contact?council[mapSeat(Number(a.contact)-1)].name+(delivered?' confirmed the radio order.':' could not complete the transfer.'):null;
  if(contact)news.unshift({day,title:'Council radio',body:contact});
  let trade=null;
  if(a.trade){
    const i=mapSeat(Number(a.trade)-1);
    const direct=!council[i].bot,pending=a.pending&&!council[i].locked;
    trade={i,direct,pending,accepted,body:pending?'Waiting for '+council[i].name+'. Either dispatch closes the offer.':
      accepted?'The supplies have moved. Your inventory is up to date.':'No supplies moved. Your next bid opens tomorrow.'};
  }
  const log=[...news,...history.slice().reverse().map(r=>({day:r.day,title:'Furnace · '+r.status,body:band(r.day)?'Initial assessment · '+band(r.day)+'. Night result verified.':'Night result verified onchain.'}))];
  const max=council.reduce((sum,d,i)=>sum+(i===active||!d.online?0:d.bot&&!c.seats[(i+1)%6].rallied?3:4),0);
  if(report){
    const dispatched=Number(a.sentOn)===day;
    report.amount=dispatched?privateData.shipment:0;
    report.extra=dispatched&&privateData.drawn?1:0;
    report.pledge=dispatched&&privateData.offered;
    report.risk=risk;
    report.aid=Number(a.respondedOn)===day?privateData.reinforcement:0;
    report.shortfall=Number(a.shortfall);
    report.impact='Night verified. The city lost '+council.reduce((n,d)=>n+d.lost,0)+' residents.';
    if(!dispatched)report.impact+=' Your district did not dispatch.';
  }
  const held=emergency&&dispatched&&privateData.offered&&privateData.shipment<4&&stock.energy>0?1:0;
  return {...base,assessment,risk,emergency,held,
    canRespond:emergency&&dispatched&&!answered,aid:emergency&&answered?privateData.reinforcement:null,
    repairPending:!!c.repairer,active,players,people:Number(a.people),pledge,council,districts:council.slice(0,5),contact,trade,
    history,report,ended,news,log,turn:seat+1,seatCount:Number(c.required),temperature:temps[day-1],event,
    jobs:work(base),cost:expense(base),need:goal(base),outlook:'Open',range:[0,max],verified:true};
}
