function outdated(q,now=Date.now()){
 if(!q)return false
 const [d,m,y]=String(q.date||'').split('/').map(Number)
 const stamp=q.fetchedAt??new Date(y,m-1,d).getTime()
 return !Number.isFinite(stamp)||now-stamp>=7*86400000
}
function queuePreview(plan,items,include,quotes,options,now=Date.now()){
 const rows=new Map()
 function add(key,source){
  if(!rows.has(key))rows.set(key,{key,plan:false,inventory:false})
  rows.get(key)[source]=true
 }
 if(options.plan)for(const x of Object.values(plan)){
  if(x.key&&!x.stock&&x.market!==false)add(x.key,'plan')
 }
 if(options.inventory)for(const x of items){
  if(x.name&&!x.stock&&x.market&&include.includes(x.group))add(x.name,'inventory')
 }
 const pending=[],skipped=[]
 for(const row of rows.values()){
  const stamp=quotes[row.key]?.fetchedAt
  if(options.skipFresh&&Number.isFinite(stamp)&&stamp<=now&&now-stamp<86400000){
   skipped.push({...row,stamp})
  }else pending.push(row)
 }
 return {pending,skipped}
}
function queueKeys(...args){
 return queuePreview(...args).pending.map(row=>row.key)
}
async function runQuotes(keys,request,progress,wait=ms=>new Promise(r=>setTimeout(r,ms))){
 const result={done:0,total:keys.length,unchanged:0,errors:0,stop:''}
 for(const key of keys){
  if(result.done)await wait(5000)
  progress(result,key)
  try{await request(key)}
  catch(e){
   if(e.status===429){result.stop=e.message;break}
   if(e.message==='Sem anúncio recente. Cotação anterior mantida.')result.unchanged++
   else result.errors++
  }
  result.done++
 }
 return result
}
if(typeof module!=='undefined')module.exports={outdated,queueKeys,runQuotes}
let updating=false,queueMessage=''
function quoteStats(key){
 const q=quotes[key]
 const volume=q?.volume==null?'—':q.volume.toLocaleString(lang)
 return `<div class="quote-stats">${metric('Menor anúncio Steam',money(q?.lowest_price??q?.value))}${metric('Mediana',q?.median_price==null?'—':money(q.median_price))}${metric('Volume',volume)}</div>
 ${q?`<p class="${outdated(q)?'warn':''}">Steam · ${q.date}${outdated(q)?' · Cotação desatualizada':''}</p>`:''}`
}
function batchButton(){
 return `<button class="batch" onclick="prepareQueue()" ${updating?'disabled':''}>🔄 Atualizar tudo</button>`
}
function queueStatus(){
 return `<span class="batch-status" role="status">${esc(queueMessage)}</span>`
}
function progressText(text){
 queueMessage=text
 document.querySelectorAll('.batch-status').forEach(n=>n.textContent=text)
}
function showQueuePreview({pending,skipped}){
 function row(item){
  const source=item.plan?(item.inventory?'Ambos':'Plano'):'Inventário'
  const date=item.stamp==null?'':new Date(item.stamp).toLocaleString(lang,{dateStyle:'short',timeStyle:'short'})
  return '<li><span>'+esc(item.key)+(date?'<small>'+date+'</small>':'')+'</span><b>'+source+'</b></li>'
 }
 function section(title,items,id){
  return items.length?'<section id="'+id+'"><h3>'+title+' · '+items.length+'</h3><ul>'+items.map(row).join('')+'</ul></section>':''
 }
 $('batchList').innerHTML=section('A consultar',pending,'batchPending')+
  section('Pulados por cotação recente',skipped,'batchSkipped')||'<p>Nenhum item com mercado para consultar.</p>'
}
function prepareQueue(){
 if(updating)return
 dialog(`<div class="flex"><h2>Atualizar tudo</h2>${closeBtn()}</div>
 <div id="batchOptions">
 <label><input type="checkbox" checked id="batchMarkets">Mercados de referência</label>
 <div class="batch-dates">${marketIds.map(id=>`<span>${marketNames[id]} · ${marketDate(id)}</span>`).join('')}</div>
 <label><input type="checkbox" checked id="batchPlan">Cotações Steam do plano</label>
 <label><input type="checkbox" checked id="batchInventory">Cotações Steam do inventário</label>
 <small>Somente grupos marcados em “Incluir na cotação”</small>
 <label><input type="checkbox" checked id="batchSkip">Pular cotações de menos de 24 h</label>
 </div>
 <p id="batchEstimate" role="status"></p>
 <details id="batchDetails"><summary>Ver itens da fila <span id="batchSkippedCount"></span></summary><div id="batchList" tabindex="0"></div></details>
 <footer>${btn('Cancelar','modal.close()')}<button id="startBatch" class="cta right">Iniciar atualização</button></footer>`)
 function recalculate(){
  const options={plan:$('batchPlan').checked,inventory:$('batchInventory').checked,skipFresh:$('batchSkip').checked}
  const preview=queuePreview(state.plan,inventory.items,state.include,quotes,options)
  const keys=preview.pending.map(row=>row.key)
  const details=$('batchDetails')
  $('batchSkippedCount').textContent=preview.skipped.length?' · '+tr('Pulados por cotação recente')+' '+preview.skipped.length:''
  details.ontoggle=()=>{if(details.open&&details.isConnected)showQueuePreview(preview)}
  if(details.open)showQueuePreview(preview)
  const seconds=keys.length*5
  $('batchEstimate').textContent=`${keys.length} ${tr(keys.length===1?'consulta Steam':'consultas Steam')} · ${tr('Tempo estimado')} ≈ ${Math.floor(seconds/60)} min ${seconds%60} s`
  $('startBatch').disabled=!keys.length&&!$('batchMarkets').checked
  return keys
 }
 $('batchOptions').onchange=recalculate
 recalculate()
 $('startBatch').onclick=()=>{
  const keys=recalculate(),markets=$('batchMarkets').checked
  modal.close();updateAll(keys,markets)
 }
}
async function updateAll(keys,markets){
 if(updating||(!markets&&!keys.length))return
 updating=true
 document.querySelectorAll('.batch').forEach(b=>b.disabled=true)
 try{
  let failed=[],updated=0
  if(markets){
   progressText(tr('Mercados…'))
   failed=await refreshMarkets(true)
   updated=marketIds.filter(id=>!failed.includes(id)).length
  }
  const result=await runQuotes(keys,async key=>{quotes[key]=await api('quote',{name:key})},(p,key)=>{
   progressText(tr('Consultas')+' '+(p.done+1)+'/'+p.total+' · '+key)
  })
  const count=result.done-result.errors-result.unchanged
  const errors=failed.length+result.errors+Number(!!result.stop)
  const remaining=result.total-result.done-Number(!!result.stop)
  const unchanged=result.unchanged+remaining
  const summary=[tr('Mercados atualizados')+' '+updated,tr('Cotações atualizadas')+' '+count,
   tr('sem atualização')+' '+unchanged,tr('Falhas')+' '+errors]
  if(failed.length)summary.push(failed.map(id=>marketNames[id]||id).join(', '))
  if(result.stop)summary.push(tr(result.stop))
  progressText(summary.join(' · '))
 }finally{
  updating=false
  document.querySelectorAll('.batch').forEach(b=>b.disabled=false)
  refreshMarketsView()
 }
}
