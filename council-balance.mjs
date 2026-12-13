// Plaintext game design model. Run with node council-balance.mjs.
import assert from 'node:assert/strict'

const demand=[10,12,14]
const policies=[
 [1,2,3,2,3],
 [2,1,1,3,3],
 [1,3,2,2,2],
 [2,2,3,2,3]
]
function play(seed,orders){
 const seats=Array.from({length:5},(_,i)=>policies[(seed>>(2*i))&3])
 const stock=seats.map(()=>8),log=[]
 let fuel=8,backup=2,used=false,status='steady'
 for(const [amount,pledge] of orders){
  const t=log.length
  if(t>=3||backup<0||!Number.isInteger(amount)||amount<0||amount>Math.min(fuel,3)||typeof pledge!=='boolean'||(pledge&&(used||amount>=Math.min(3,fuel))))throw Error('Invalid order')
  const col=t===0?0:2*t-1+Number(status==='strained')
  let total=amount
  seats.forEach((policy,i)=>{
   const gift=Math.min(stock[i]-2,policy[col])
   stock[i]-=gift
   total+=gift
  })
  const extra=Number(pledge&&total<demand[t])
  used=used||pledge
  fuel-=amount+extra
  const gap=Math.max(0,demand[t]-total-extra)
  backup-=gap
  status=backup<0?'dark':gap>0?'strained':'steady'
  log.push({amount,pledge,extra,status})
 }
 return {log,fuel,used,status,done:status==='dark'||log.length===3}
}

const councils=Array.from({length:1024},(_,i)=>i)
function countWins(orders) {
 let full=0,city=0
 for(const seed of councils){
  const history=[]
  for(const order of orders) {
   history.push(order)
   const result=play(seed,history)
   if(result.done){
    if(result.status!=='dark'){city++;full+=Number(result.fuel>=2)}
    break
   }
  }
 }
 return {full,city}
}

// The player can observe the city status and whether their own extra cell was used.
// Group by just those observations before choosing the next action.
function optimal(worlds,orders=[],budget=6,used=false) {
 if(orders.length===3)return worlds.length
 let best=0
 for(let a=0;a<=Math.min(budget,3);a++){
  for(const p of used||a===3?[false]:[false,true]){
   const next=[...orders,[a,p]]
   const branches=new Map()
   for(const seed of worlds){
    const r=play(seed,next)
    if(r.status==='dark'||r.fuel<2)continue
    const key=r.status+'-'+r.fuel
    if(!branches.has(key))branches.set(key,{seeds:[],remaining:r.fuel-2})
    branches.get(key).seeds.push(seed)
   }
   let wins=0
   for(const b of branches.values())wins+=optimal(b.seeds,next,b.remaining,used||p)
   best=Math.max(best,wins)
  }
 }
 return best
}
const fixed=(...values)=>values.map(n=>[n,false])
const even=countWins(fixed(2,2,2))
const early=countWins(fixed(3,1,2))
const pledge=countWins([[2,true],[2,false],[2,false]])
const adaptive=optimal(councils)
console.log({councils:councils.length,even,early,pledge,adaptiveFullWins:adaptive})
assert.equal(even.full,526)
assert.equal(early.full,705)
assert.deepEqual(pledge,{full:456,city:851})
assert.equal(adaptive,821)
assert.throws(()=>play(1,[[3,true]]))
assert.throws(()=>play(1,[[2,true],[2,true]]))

