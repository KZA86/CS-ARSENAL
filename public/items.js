// List, search and filters shared by agents, stickers and the other items.
const itemFields={Agents:['faction'],Stickers:['effect','org','player','tournament','capsules'],Containers:['kind'],MusicKits:['types'],Pins:['kind']}
const fieldNames={rarity:'Raridade',faction:'Facção',effect:'Acabamento',org:'Equipe',player:'Jogador',tournament:'Campeonato',capsules:'Cápsula',kind:'Tipo',types:'Versão'}
const itemFilters={},pageSize=60,collator=new Intl.Collator('pt-BR')
const itemKey=()=>state.cat==='Agents'?'Agents:'+side:state.cat
const itemFilter=()=>itemFilters[itemKey()]??={query:'',min:'',max:'',shown:pageSize}
const itemsHere=()=>goods.filter(x=>x.category===state.cat&&(!x.team||x.team===side))
const fieldValues=(x,f)=>f==='types'?x.types.map(t=>t||'Normal'):[x[f]].flat().filter(Boolean)
function filterControl(f,list){
 const chosen=itemFilter()[f]||'',name=fieldNames[f],values=[...new Set(list.flatMap(x=>fieldValues(x,f)))]
 if(f==='rarity')values.sort((a,b)=>rarityScale.indexOf(a)-rarityScale.indexOf(b))
 else values.sort(collator.compare)
 if(values.length<2)return ''
 // Long lists (players, teams, capsules) are typed with suggestions.
 if(values.length>40)return `<input list="list-${f}" placeholder="${name}" aria-label="${name}" value="${esc(chosen)}" oninput="setItemFilter('${f}',this.value)"><datalist id="list-${f}">${values.map(v=>`<option value="${esc(v)}">`).join('')}</datalist>`
 return `<select aria-label="${name}" onchange="setItemFilter('${f}',this.value)"><option value="">${name}</option>${values.map(v=>`<option value="${esc(v)}" ${v===chosen?'selected':''}>${esc(v)}</option>`).join('')}</select>`
}
function setItemFilter(f,value){
 Object.assign(itemFilter(),{[f]:value,shown:pageSize})
 listItems()
}
function clearItemFilters(){delete itemFilters[itemKey()];showItems()}
function agentQuick(){
 if(state.cat!=='Agents')return ''
 const base=stock.get('Agente '+side),have=mine('Agente').filter(({x})=>x.team===side)
 return `<div class="quick"><small>DISPONÍVEL SEM COMPRA</small><div class="options">${btn(image(base)+'<div><b>Padrão</b><span>Usar padrão →</span></div>',"useStock('"+base.id+"')",'option')}
 ${have.map(({x,item,i})=>btn(image(item)+'<div><b>'+esc(short(x))+'</b><span>Usar este →</span></div>','useMine('+i+')','option')).join('')}</div></div>`
}
function showItems(){
 const list=itemsHere(),f=itemFilter(),agents=state.cat==='Agents'
 app.innerHTML=`${agents?`<div class="flex">${btn('‹ Agentes','go(0)')}<small>CS2 / Agente ${side}</small></div><h1>Agente ${side}</h1>`:`<small>CS2 &nbsp; / &nbsp; SIMULADOR</small><h1>${extras[state.cat]}</h1>${categoryNav()}`}
 ${agentQuick()}<div class="skin-tools"><input id="query" type="search" placeholder="Buscar item…" value="${esc(f.query)}" oninput="setItemFilter('query',this.value)">
 <label class="sort-bar">Ordenar por <select id="skinOrder" onchange="changeItemOrder(this.value)">
 <option value="rareDesc">Raridade · mais rara primeiro</option>
 <option value="rareAsc">Raridade · mais comum primeiro</option>
 <option value="priceAsc">Preço · menor primeiro</option>
 <option value="priceDesc">Preço · maior primeiro</option>
 </select></label></div>
 <div class="item-filters">${['rarity',...itemFields[state.cat]||[]].map(k=>filterControl(k,list)).join('')}
 ${['min','max'].map(k=>`<input inputmode="decimal" placeholder="${k==='min'?'Preço mínimo':'Preço máximo'}" aria-label="${k==='min'?'Preço mínimo':'Preço máximo'}" value="${esc(f[k])}" oninput="setItemFilter('${k}',this.value)">`).join('')}${btn('Limpar filtros','clearItemFilters()')}</div>
 <div class="flex skin-hint"><span id="visibleCount" role="status"></span><span class="right" id="sources"></span></div>
 <div id="list" class="grid skins items"></div><div id="more"></div>${foot('skins')}`
 $('skinOrder').value=state.orders?.[state.cat]||'rareDesc'
 listItems()
 showCategory()
}
function changeItemOrder(order){
 state.orders??={}
 state.orders[state.cat]=order
 save();listItems()
}
function findItems(list,f,order){
 const words=f.query.trim().toLowerCase().split(/\s+/)
 const fields=['rarity',...itemFields[state.cat]||[]].filter(k=>f[k])
 const [min,max]=[f.min,f.max].map(v=>v.trim()?cents(v):null).map(v=>Number.isFinite(v)?v:null)
 const values=new Map(),byPrice=order.startsWith('price')
 const found=list.filter(x=>{
  const text=[x.name,x.org,x.player,x.tournament,...x.capsules||[]].join(' ').toLowerCase()
  if(!words.every(w=>text.includes(w)))return false
  // Typed filters accept part of the name; selects match exactly.
  if(!fields.every(k=>fieldValues(x,k).some(v=>['org','player','capsules'].includes(k)?v.toLowerCase().includes(f[k].trim().toLowerCase()):v===f[k])))return false
  if(!byPrice)values.set(x,rarityScale.indexOf(x.rarity))
  if(!byPrice&&min==null&&max==null)return true
  const costs=x.types.filter(t=>!f.types||(t||'Normal')===f.types).map(t=>price(market(x,'',t))).filter(v=>v!=null)
  if(byPrice&&costs.length)values.set(x,Math.min(...costs))
  return min==null&&max==null||costs.some(v=>v>=(min??0)&&v<=(max??Infinity))
 })
 const direction=order.endsWith('Desc')?-1:1
 return found.sort((a,b)=>Number(values.has(b))-Number(values.has(a))||direction*(values.get(a)-values.get(b))||collator.compare(a.label,b.label))
}
function listItems(){
 const f=itemFilter(),found=findItems(itemsHere(),f,$('skinOrder').value)
 const chosen=new Set(Object.values(state.plan).map(v=>v.id)),have=new Set(inventory.items.map(x=>byName.get(x.name)?.x.id))
 $('visibleCount').textContent='Exibindo '+Math.min(f.shown,found.length)+' de '+found.length
 $('sources').textContent='≈ '+sources()
 $('list').innerHTML=found.slice(0,f.shown).map(x=>btn(`${chosen.has(x.id)?'<span class="arrow good">✓</span>':''}<b>${esc(x.label)}</b>${x.faction?`<em>${esc(x.faction)}</em>`:''}${rarityTag(x)}${bigImage(x)}${x.types.filter(t=>!f.types||(t||'Normal')===f.types).map(t=>`<span class="range ${typeClass(t)}">${x.types.length>1||t?typeName(t)+' · ':''}${pretty(market(x,'',t))}</span>`).join('')}${have.has(x.id)?'<span class="good">✓ Já tenho</span>':''}`,
  "openSkin('"+x.id+"','"+(f.types&&f.types!=='Normal'?"','"+f.types:'')+"')",'tile '+(chosen.has(x.id)?'done':''))).join('')||'<p>Nenhum item encontrado.</p>'
 $('more').innerHTML=found.length>f.shown?btn('Mostrar mais','itemFilter().shown+=pageSize;listItems()','active'):''
}
