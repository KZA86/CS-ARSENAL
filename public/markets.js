const marketNames={steam:'Steam',buff163:'Buff163',csfloat:'CSFloat',skinport:'Skinport'}
const marketIds=Object.keys(marketNames)
function comparePrices(values){
 const flags=values.map((value,i)=>{
  const rest=values.filter((v,j)=>j!==i&&Number.isFinite(v)&&v>0).sort((a,b)=>a-b)
  if(!Number.isFinite(value)||!rest.length)return false
  const mid=Math.floor(rest.length/2)
  const median=rest.length%2?rest[mid]:(rest[mid-1]+rest[mid])/2
  return value>2*median||value<median/2
 })
 const low=Math.min(...values.filter((v,i)=>Number.isFinite(v)&&v>0&&!flags[i]))
 return values.map((v,i)=>({outlier:flags[i],best:v===low&&!flags[i]}))
}
function parseAmount(input,locale){
 let s=String(input).trim().replace(/^(?:R\$|US\$|\$|€|[A-Z]{3})\s*/i,'').replace(/[\s\u00a0]/g,'')
 if(!s)return 0
 if(!/^\d+(?:[.,]\d+)*$/.test(s))return NaN
 const comma=locale!=='en-US'
 const grouped=comma?/^\d{1,3}(?:\.\d{3})+(?:,\d+)?$/:/^\d{1,3}(?:,\d{3})+(?:\.\d+)?$/
 if(grouped.test(s))s=s.replaceAll(comma?'.':',','')
 return Number(s.replace(',','.'))
}
if(typeof module!=='undefined')module.exports={comparePrices,parseAmount}
let feeds={},failures=[],fetching=false,marketStatus=''
function reference(){return marketIds.includes(state.market)?state.market:'steam'}
function marketDate(id){
 const ts=feeds[id]?.updated
 return ts?new Date(ts).toLocaleDateString(lang,{timeZone:'UTC'}):'—'
}
function estimate(key){
 const usd=feeds[reference()]?.values[key]?.[0]
 return !fx.updated||usd==null?null:usd*fx.rates.BRL*100
}
function marketControls(){
 return `<div class="market-controls"><label>Mercado de referência <select id="marketRef" onchange="setMarket(this.value)">${marketIds.map(id=>`<option value="${id}" ${id===reference()?'selected':''}>${marketNames[id]}</option>`).join('')}</select></label>
 <span>${marketDate(reference())}</span></div>
 <p class="market-hint">Preço manual e consulta individual da Steam têm prioridade sobre a referência.</p>`
}
function setMarket(id){state.market=id;save();render()}
function marketNotice(){
 const msg=failures.length?tr('Falha ao atualizar')+' · '+failures.map(id=>marketNames[id]||id).join(', '):marketStatus
 return `<span class="feed-status ${failures.length?'warn':''}" role="status">${esc(msg)}</span>`
}
function refreshMarketsView(){
 if(page===0&&$('query'))refreshView()
 else if(page===0&&gun)sharedCards()
 else render()
 if(modal.open&&modal.querySelector('.market-table'))matrix()
}
let pendingMarkets
async function refreshMarkets(manual=false){
 while(fetching){
  if(!manual)return pendingMarkets
  await pendingMarkets
 }
 pendingMarkets=loadMarkets(manual)
 return pendingMarkets
}
async function loadMarkets(manual){
 fetching=true
 document.querySelectorAll('.refresh-markets').forEach(el=>el.disabled=true)
 if(manual)document.querySelectorAll('.feed-status').forEach(el=>el.textContent=tr('Consultando…'))
 try{
  const data=await api('markets',{manual})
  const changed=manual||marketIds.some(k=>data.feeds[k]&&(!feeds[k]||data.feeds[k].fetched!==feeds[k].fetched))||data.fx?.updated>fx.updated
  Object.assign(feeds,data.feeds)
  failures=[...(data.failed||[])]
  if(data.fxFailed)failures.push(tr('Câmbio'))
  if(data.fx&&data.fx.updated>fx.updated){fx=data.fx;applyLocale();if(startup.open)refreshCurrencyOptions()}
  marketStatus=manual&&!updating?tr('Preços atualizados'):''
  if(changed||failures.length)refreshMarketsView()
 }catch{
  failures=marketIds.slice()
  document.querySelectorAll('.feed-status').forEach(el=>el.outerHTML=marketNotice())
 }finally{
  fetching=false
  document.querySelectorAll('.refresh-markets').forEach(el=>el.disabled=false)
 }
 return failures.slice()
}
function compareMode(x){return x.types.length>1&&state.compare==='versions'?'versions':'markets'}
function setCompare(mode){state.compare=mode;save();matrix()}
function versionTable(x,w,t){
 const rows=x.wear[0]?wear:['']
 const head=x.types.map(v=>`<th class="${typeClass(v)}">${v||'Normal'}</th>`).join('')
 const tag=k=>state.manual[k]!=null?'Manual':quotes[k]?'Consulta Steam':estimate(k)!=null?marketNames[reference()]:''
 const body=rows.map(r=>{
  const label=`<th scope="row">${r?abbr(r):x.label?'Preço':'Padrão'}<span>${r}</span></th>`
  if(!x.wear.includes(r))return `<tr>${label}<td colspan="${x.types.length}" class="missing">Não existe</td></tr>`
  return `<tr class="${r===w?'selected-wear':''}">${label}${x.types.map((v,j)=>{
   const k=market(x,r,v),note=tag(k)
   return `<td><button class="market-cell ${r===w&&v===t?'chosen':''}" onclick="selectCell(${x.wear.indexOf(r)},${j})">${pretty(k)}${note?'<small>'+note+'</small>':''}</button></td>`
  }).join('')}</tr>`
 }).join('')
 return `<div class="market-scroll"><table class="market-table versions"><thead><tr><th>${x.label?'':'Desgaste'}</th>${head}</tr></thead><tbody>${body}</tbody></table></div>`
}
function marketTable(x,w,t){
 const mode=compareMode(x)
 const modes=x.types.length>1?`<nav class="modes">${btn('Comparar mercados',"setCompare('markets')",mode==='markets'?'on':'')}${btn('Comparar versões',"setCompare('versions')",mode==='versions'?'on':'')}</nav>`:''
 const rows=x.wear[0]?wear:['']
 const head=marketIds.map(id=>`<th>${marketNames[id]}<small>${marketDate(id)}</small></th>`).join('')
 const body=rows.map(r=>{
  const key=market(x,r,t)
  const label=`<th scope="row">${r?abbr(r):x.label?'Preço':'Padrão'}<span>${r}</span></th>`
  if(!x.wear.includes(r))return `<tr>${label}<td colspan="4" class="missing">Não existe</td></tr>`
  const entries=marketIds.map(id=>fx.updated?feeds[id]?.values[key]:null)
  const result=comparePrices(entries.map(a=>a?.[0]))
  return `<tr class="${r===w?'selected-wear':''}">${label}${entries.map((entry,i)=>{
   const {best,outlier}=result[i]
   const tag=entry?.[1]
   const value=entry?formatMoney.format(entry[0]*fx.rates[currency]):'—'
   const detail=outlier?'fora da curva':tag==='reference'?'Referência':i===0&&tag?'Média · '+tag:''
   return `<td><button class="market-cell ${best?'best':outlier?'outlier':''}" onclick="selectCell(${x.wear.indexOf(r)},${x.types.indexOf(t)})">${value}${detail?'<small>'+detail+'</small>':''}</button></td>`
  }).join('')}</tr>`
 }).join('')
 return `<div class="flex comparison-head">${modes}${mode==='markets'?`<nav class="variants">${x.label&&x.types.length<2?'':x.types.map((v,i)=>btn(v||'Normal','switchType('+i+')',t===v?'on':typeClass(v))).join('')}</nav>
 <span class="right good">● Menor preço válido</span>`:`<span class="right">${tr('Referência')} · ${marketNames[reference()]}</span>`}</div>
 ${mode==='versions'?versionTable(x,w,t):`<div class="market-scroll"><table class="market-table"><thead><tr><th>${x.label?'':'Desgaste'}</th>${head}</tr></thead><tbody>${body}</tbody></table></div>`}
 <div class="flex market-meta"><a href="https://csgotrader.app/prices/" target="_blank" rel="noopener">CSGOTrader ↗</a><span>${currency} · ${tr('Câmbio')} ${fxDate()}</span>
 <button class="refresh-markets right" onclick="refreshMarkets(true)" ${fetching?'disabled':''}>🔄 Atualizar preços</button></div>
 ${marketNotice()}<p class="fine">Saldo Steam não pode ser sacado. Outros mercados cobram taxas próprias. Valores de referência, não preços finais.</p>`
}
