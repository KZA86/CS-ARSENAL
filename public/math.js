function market(s,w,t){
 let base=t?(s.name.startsWith('★ ')?'★ '+t+' '+s.name.slice(2):t+' '+s.name):s.name
 return base+(w?' ('+w+')':'')
}
function calculate(plan,items,sales,balance,price){
 let owned=new Map(items.map(x=>[x.name,x.qty])),total=0,due=0,credit=0,missing=0,count=0,unknown=0,rows=[]
 for(let {key,stock,qty=1} of Object.values(plan)){
  if(stock){count++;rows.push({have:1,buy:0});continue}
  let v=price(key),left=owned.get(key)||0,have=Math.min(left,qty),buy=qty-have
  if(v==null)unknown++
  total+=(v||0)*qty
  owned.set(key,left-have)
  if(!buy)count++
  else if(v==null)missing++
  else due+=v*buy
  rows.push({have,buy})
 }
 for(let [key,v] of Object.entries(sales))if(owned.get(key)>0)credit+=v
 return {total,due,credit,missing,count,unknown,rows,remaining:Math.max(0,due-credit-balance)}
}
// Store one purchase when both teams use the same market item.
function equipAccessory(plan,pick,side,kind='knife'){
 const prefix=kind+':'
 const unshare=plan[prefix+'both']?.key===pick.key&&side!=='both'
 const ct=plan[prefix+'CT']||plan[prefix+'both']
 const tr=plan[prefix+'TR']||plan[prefix+'both']
 const left=side==='TR'?(unshare?null:ct):pick,right=side==='CT'?(unshare?null:tr):pick
 for(const k of ['CT','TR','both'])delete plan[prefix+k]
 if(left&&right&&left.key===right.key)plan[prefix+'both']=left
 else{
  if(left)plan[prefix+'CT']=left
  if(right)plan[prefix+'TR']=right
 }
}
if(typeof module!=='undefined')module.exports={market,calculate,equipAccessory}
