const $=id=>document.getElementById(id),app=$('app'),modal=$('modal')
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const money=v=>v==null?tr('Cotação indisponível'):formatMoney.format(v*rate/100)
const cats={Pistols:'Pistolas',Rifles:'Rifles',SMGs:'Submetralhadoras',Heavy:'Pesadas',Knives:'Facas',Gloves:'Luvas',Equipment:'Equipamento',Agents:'Agentes'}
// Optional items: planned by quantity, outside the weapon-by-weapon progress.
const extras={Stickers:'Adesivos',Containers:'Caixas e cápsulas',Charms:'Chaveiros',Patches:'Patches',MusicKits:'Kits de música',Graffiti:'Grafites',Pins:'Pins e passes',Tools:'Utilitários'}
// The inventory sync files these under "Outros".
const itemGroups={Agents:'Agentes',Charms:'Chaveiros',Patches:'Patches'}
const groups=['Skins','Agentes','Caixas','Adesivos soltos','Chaveiros','Patches','Grafites lacrados','Grafites abertos','Kits de música','Medalhas e moedas','Outros']
const wear=['Factory New','Minimal Wear','Field-Tested','Well-Worn','Battle-Scarred'],abbr=w=>['FN','MW','FT','WW','BS'][wear.indexOf(w)]||'—'
const typeName=t=>t==='StatTrak™'?'ST':t?'SV':'Normal',typeClass=t=>t==='StatTrak™'?'st':t?'sv':''
const btn=(text,action,cls='')=>`<button class="${cls}" onclick="${action}">${text}</button>`
const valid=v=>Number.isSafeInteger(v)&&v>=0&&v<1e12
let catalog,goods,quotes,inventory,state,local,byId,byName,page=0,gun='',filter=0,selected,timer,pending=Promise.resolve()
const sources=()=>marketNames[reference()]+' · '+marketDate(reference())+' · '+tr('Câmbio')+' '+fxDate()
async function api(path,body={}){
 const r=await fetch('/api/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),keepalive:path==='save'})
 const data=await r.json();if(!r.ok)throw Object.assign(Error(data.error),{status:r.status});return data
}
function toast(msg){$('notice').textContent=msg;clearTimeout(timer);timer=setTimeout(()=>$('notice').textContent='',3700)}
function save(){
 const snapshot=structuredClone(state)
 pending=pending.then(()=>api('save',snapshot)).catch(()=>toast('Falha ao salvar. Verifique o servidor local.'))
}
let stock
function mine(g){
 return inventory.items.flatMap((item,i)=>{
  const v=byName.get(item.name)
  return v?.x.gun===g?[{...v,item,i}]:[]
 })
}
async function boot(){
 stock=new Map((await fetch('/defaults.json').then(r=>r.json())).map(s=>[s.gun,s]))
 const [data,skins,items]=await Promise.all([api('load'),...['catalog','items'].map(f=>fetch('/'+f+'.json').then(r=>r.json()))])
 catalog=skins;goods=items;feeds=data.markets?.feeds||{};failures=data.markets?.failed||[];quotes=data.quotes;inventory=data.inventory;local=new Set(data.local);state=data.state||{plan:{},sales:{},balance:0,manual:{},include:['Skins'],cat:'Pistols',skip:[]}
 fx=data.fx;applyLocale()
 byId=new Map([...skins,...goods].map(x=>[x.id,x]));byName=new Map()
 for(const s of stock.values())byId.set(s.id,s)
 // Existing choices were budgeted once per weapon.
 for(const g of sharedGuns){
  if(state.plan[g]){
   state.plan[g+':both']=state.plan[g]
   delete state.plan[g]
  }
 }
 // Preserve previously saved models, giving team-specific defaults priority.
 for(const c of ['Knives','Gloves']){
  const prefix=kind(c)+':'
  const older=slots(c).filter(k=>!k.startsWith(prefix)).sort((a,b)=>Number(!!state.plan[b].stock)-Number(!!state.plan[a].stock))
  for(const k of older){
   const v=state.plan[k],side=v.stock?stockSide(v.id):['CT','TR'].find(t=>!state.plan[prefix+t])
   if(side&&!state.plan[prefix+side]&&!state.plan[prefix+'both']){
    delete state.plan[k];equipAccessory(state.plan,v,side,kind(c))
   }
  }
 }
 for(const x of [...skins,...goods])for(const w of x.wear)for(const t of x.types)byName.set(market(x,w,t),{x,w,t})
 regroup()
 // Only states saved before the new groups existed have `flow`, so this runs once.
 if('flow' in state){
  delete state.flow
  if(state.include.includes('Outros'))state.include=[...new Set([...state.include,...Object.values(itemGroups)])]
 }
 render();if(!inventory.profile&&!state.simulateOnly)welcome();refreshMarkets()
}
function regroup(){
 for(const item of inventory.items)item.group=itemGroups[byName.get(item.name)?.x.category]||item.group
}
const price=k=>byId.get(k)?.stock?0:state.manual[k]??quotes[k]?.value??estimate(k)
const mark=k=>(state.manual[k]==null&&outdated(quotes[k])?'⚠ ':'')+(state.manual[k]==null&&!quotes[k]&&estimate(k)!=null?'≈ ':'')
const pretty=k=>mark(k)+money(price(k))
const source=k=>byId.get(k)?.stock?'Padrão':state.manual[k]!=null?'Preço manual':quotes[k]?'Consulta individual Steam · '+quotes[k].date:estimate(k)!=null?marketNames[reference()]+' · '+marketDate(reference()):'Cotação indisponível'
const thumb=x=>local.has(x.id+'.png')?'/img/'+x.id+'.png':x.img,hide="this.onerror=null;this.style.visibility='hidden'"
const image=x=>`<img loading="lazy" alt="" src="${esc(thumb(x))}" onerror="${hide}">`
// Larger Steam render for cards and prices; falls back to the usual thumbnail.
const bigImage=x=>x.stock?image(x):`<img loading="lazy" alt="" src="${esc(x.img.replace('360fx240f','540fx360f'))}" data-small="${esc(thumb(x))}" onerror="this.onerror=()=>{${hide}};this.src=this.dataset.small">`
const short=x=>x.label||x.name.split(' | ')[1]||'Vanilla'
const totals=()=>calculate(state.plan,inventory.items,state.sales,state.balance,price)
const owned=k=>inventory.items.some(x=>x.name===k)
const metric=(label,value,cls='')=>`<div class="metric"><span>${label}</span><b class="${cls}">${value}</b></div>`
const guns=c=>[...new Set([...stock.values(),...catalog].filter(x=>x.category===c).map(x=>x.gun))].sort((a,b)=>{
 const order=['USP-S','Glock-18','Five-SeveN','Desert Eagle','P250','Tec-9','CZ75-Auto','Dual Berettas','P2000','R8 Revolver']
 return Number(!stock.has(a))-Number(!stock.has(b))||order.indexOf(a)-order.indexOf(b)||a.localeCompare(b)
})
const trail=[]
function go(p){
 if(page!==p)trail.push({page,gun,filter,side,choosingModel,cat:state.cat,query:$('query')?.value,scroll:scrollY})
 choosingModel=false;page=p;gun='';filter=0;render();scrollTo(0,0)
}
function backMenu(){
 if(page===0&&gun){
  if($('query')&&sharedGuns.has(gun))return sharedCards()
  if(accessory(state.cat))return models(side)
  return go(0)
 }
 if(page===0&&choosingModel)return go(0)
 const last=trail.pop()
 if(!last){if(page!==0)go(0);return}
 ;({page,gun,filter,side,choosingModel}=last)
 state.cat=last.cat
 render()
 if(page===0&&gun&&sharedGuns.has(gun)&&last.query===undefined)sharedCards()
 if(last.query!==undefined&&$('query')){$('query').value=last.query;refreshList()}
 scrollTo(0,last.scroll)
}
document.addEventListener('keydown',e=>{
 if(e.key!=='Escape'||e.defaultPrevented||e.repeat||!state||modal.open||startup.open)return
 if(e.target.matches('input,select,textarea')){e.target.blur();e.preventDefault();return}
 e.preventDefault()
 backMenu()
})
function render(){
 $('tabs').innerHTML=['Simulador','Inventário','O Plano'].map((x,i)=>btn(x,'go('+i+')',i===page?'on':'')).join('')
 $('profile').textContent=(inventory.profile||'Steam')+'  ·  '+inventory.items.reduce((a,x)=>a+x.qty,0)+' itens'
 if(page===0)gun?showGun():board()
 if(page===1)showInventory()
 if(page===2)showPlan()
}
function foot(view=''){
 const t=totals(),n=Object.keys(state.plan).length,idx=Object.keys(cats).indexOf(state.cat)
 let primary=btn('O Plano →','go(2)','cta'),secondary=''
 if(page===2){
  primary=btn('+ Escolher arma','go(0)','cta')
  secondary=btn('Cópia do plano','planCopy()')+btn('Gerenciar vendas ↗','go(1)')+batchButton()
 }else if(page===1){
  primary=btn('Sincronizar perfil público','welcome()','cta')
  secondary=batchButton()
 }else if(view==='skins'){
  if(!itemView()&&!accessory(state.cat)&&!gunPick(gun))secondary=btn('Pular arma →','skip()')
 }else if(view==='board'&&idx<Object.keys(cats).length-1&&!choosingModel){
  secondary=btn('O Plano →','go(2)')
  primary=btn('Avançar para '+Object.values(cats)[idx+1]+' →','category('+(idx+1)+')','cta')
 }
 const stale=Object.values(state.plan).some(v=>state.manual[v.key]==null&&outdated(quotes[v.key]))
 return `<footer class="dock"><div class="wrap"><div class="dock-info">
 ${n?`<span class="dock-count">${t.count} de ${n} disponíveis</span>`:''}<span>Falta comprar${t.missing?' · parcial':''}</span><b>${money(t.due)}</b>${stale?'<span class="warn">⚠ Cotação desatualizada</span>':''}</div>
 <div class="dock-actions">${secondary}${primary}</div>${marketNotice()}${queueStatus()}</div></footer>`
}
const dockObserver=new ResizeObserver(entries=>{
 for(const {target} of entries)if(target.isConnected)document.documentElement.style.setProperty('--dock',target.offsetHeight+'px')
})
new MutationObserver(()=>{
 dockObserver.disconnect()
 const dock=app.querySelector('.dock')
 if(dock)dockObserver.observe(dock)
}).observe(app,{childList:true})
const sharedGuns=new Set(['AWP','PP-Bizon','CZ75-Auto','Desert Eagle','Dual Berettas','M249','MP5-SD','MP7','Negev','Nova','P250','P90','R8 Revolver','SSG 08','Zeus x27','UMP-45','XM1014'])
const hasSides=x=>accessory(x.category)||sharedGuns.has(x.gun)
const itemView=()=>!!extras[state.cat]||state.cat==='Agents'&&!!gun
const planGroup=x=>accessory(x.category)?kind(x.category):x.gun
const gunPick=g=>state.plan[g]||state.plan[g+':both']||state.plan[g+':CT']||state.plan[g+':TR']
const accessory=c=>c==='Knives'||c==='Gloves'
const slots=c=>Object.keys(state.plan).filter(k=>byId.get(state.plan[k].id)?.category===c)
const kind=c=>c==='Knives'?'knife':'glove'
const stockSide=id=>['stock-42','stock-5029'].includes(id)?'CT':'TR'
const sideName=(c,t)=>(c==='Knives'?'Faca ':'Luvas ')+t
const starter=(c,t)=>[...stock.values()].find(x=>x.category===c&&stockSide(x.id)===t)
let choosingModel=false,side='CT'
function teamKey(c,t){
 const prefix=kind(c)+':'
 return state.plan[prefix+'both']?prefix+'both':prefix+t
}
function target(x){
 if(x.category==='Agents')return 'agent:'+x.team
 if(extras[x.category])return 'item:'+x.id
 if(!hasSides(x))return x.gun
 const group=planGroup(x)
 return state.plan[group+':both']?group+':both':group+':'+side
}
function sharedCards(){
 filter=0
 scrollTo(0,0)
 app.innerHTML=`<div class="flex">${btn('‹ '+cats[state.cat],'go(0)')}<small>CS2 / ${esc(gun)}</small></div>
 <h1>${esc(gun)}</h1><p>Escolha o lado para começar. Você pode equipar a mesma skin nos dois ao final.</p>
 <div class="grid team-grid">${['CT','TR'].map(t=>{
 const pick=state.plan[gun+':both']||state.plan[gun+':'+t],s=pick?byId.get(pick.id):stock.get(gun)
 const label=s.stock?'Padrão · Sem custo':esc(short(s))+' · '+typeName(pick.t)+' '+abbr(pick.w)
 return btn(`<span class="arrow">↗</span>${image(s)}<b>${esc(gun)} · ${t}</b><em>${label}</em>`,"startShared('"+t+"')",'tile '+(pick?'done':''))
 }).join('')}</div>${foot()}`
}
function startShared(t){
 side=t;filter=0
 showGun();scrollTo(0,0)
}
function models(t){
 side=t;choosingModel=true;gun='';filter=0;board();scrollTo(0,0)
}
function teamCards(c){
 return ['CT','TR'].map(t=>{
  const v=state.plan[teamKey(c,t)],x=v?byId.get(v.id):starter(c,t)
  const label=x.stock?'Padrão · Sem custo':esc(x.gun)+' · '+esc(short(x))
  return btn(`<span class="arrow">↗</span>${image(x)}<b>${sideName(c,t)}</b><em>${label}</em>`,"models('"+t+"')",'tile '+(v?'done':''))
 }).join('')
}
function category(i){state.cat=Object.keys(cats)[i];save();go(0)}
function pairedImages(g){
 return '<div class="paired">'+['CT','TR'].map(team=>{
  const v=state.plan[g+':'+team],skin=byId.get(v.id)
  const name=short(skin),details=skin.stock?name:name+' · '+typeName(v.t)+' '+abbr(v.w)
  return `<div title="${team} · ${esc(details)}"><span>${team}</span>${image(skin)}<em>${esc(name)}</em></div>`
 }).join('')+'</div>'
}
function agentCards(){
 return ['CT','TR'].map(t=>{
  const v=state.plan['agent:'+t],x=byId.get(v?.id||'stock-agent-'+t.toLowerCase())
  return btn(`<span class="arrow">↗</span>${image(x)}<b>Agente ${t}</b><em>${x.stock?'Padrão · Sem custo':esc(short(x))}</em>`,"openAgents('"+t+"')",'tile '+(v?'done':''))
 }).join('')
}
function openAgents(t){side=t;gun='Agente';render();scrollTo(0,0)}
function openExtras(c){state.cat=c;save();go(0)}
function categoryNav(){
 const badge=k=>accessory(k)||k==='Agents'?slots(k).length:guns(k).filter(g=>gunPick(g)).length+'/'+guns(k).length
 return `<nav class="categories">${Object.entries(cats).map(([k,v],i)=>btn(v+' <span>'+badge(k)+'</span>','category('+i+')',k===state.cat?'on':'')).join('')}</nav>
 <nav class="categories extras"><small>Outros itens</small>${Object.entries(extras).map(([k,v])=>btn(v+' <span>'+(slots(k).length||'')+'</span>',"openExtras('"+k+"')",k===state.cat?'on':'')).join('')}</nav>`
}
function showCategory(){
 for(const active of app.querySelectorAll('.categories .on'))active.parentElement.scrollLeft=active.offsetLeft-active.parentElement.offsetLeft
}
function board(){
 if(extras[state.cat])return showItems()
 if(state.cat==='Agents'){
  app.innerHTML=`<small>CS2 &nbsp; / &nbsp; SIMULADOR</small><h1>Agentes</h1>${categoryNav()}
  <b>Escolha o lado</b><div class="grid team-grid">${agentCards()}</div>${foot('board')}`
  return showCategory()
 }
 const c=state.cat,special=accessory(c),list=guns(c).filter(g=>!special||!stock.has(g)),done=list.filter(g=>gunPick(g)).length,idx=Object.keys(cats).indexOf(c)
 app.innerHTML=`<div class="flex">${choosingModel?btn('‹ Voltar','go(0)'):''}<div><small>CS2 &nbsp; / &nbsp; SIMULADOR</small><h1>${special?(choosingModel?sideName(c,side)+' · Escolha o modelo':cats[c]):'Escolha uma arma'}</h1></div></div>
 ${categoryNav()}
 <div class="flex"><b>${special?(choosingModel?'':'Escolha o lado'):cats[c]}</b>${special?'':'<progress max="'+list.length+'" value="'+done+'"></progress><span>'+done+' de '+list.length+' escolhas</span>'}
 </div>
 <div class="grid ${special&&!choosingModel?'team-grid':''}">${special&&!choosingModel?teamCards(c):(special?btn(image(starter(c,side))+'<b>Usar padrão →</b><em>Sem custo · '+side+'</em>',"useStock('"+starter(c,side).id+"')",'tile'):'')+list.map((g,i)=>{
 let pick=special?slots(c).map(k=>state.plan[k]).find(v=>byId.get(v.id).gun===g):gunPick(g),have=mine(g),base=stock.get(g)
 let s=pick?byId.get(pick.id):have[0]?.item||base||catalog.find(x=>x.gun===g)
 let label=pick?s.stock?'Padrão · Sem custo':esc(short(s))+' · '+typeName(pick.t)+' '+abbr(pick.w)
  :state.skip.includes(g)?'Pulada · escolher agora':have.length?'Já tenho · '+esc(short(have[0].x))+(have.length>1?' +'+(have.length-1):'')
  :base?'Padrão · Sem custo':catalog.filter(x=>x.gun===g).length+' skins'
 let preview=image(s)
 if(sharedGuns.has(g)&&pick){
  const prefix=state.plan[g+':both']?'CT e TR':state.plan[g+':CT']?'CT':'TR'
  if(state.plan[g+':CT']&&state.plan[g+':TR']){
   preview=pairedImages(g)
   label='CT e TR · Duas skins'
  }else label=prefix+' · '+label
 }
 return btn(`<span class="arrow ${pick?'good':''}">${pick?'✓':'↗'}</span>${preview}<b>${esc(g)}</b><em>${label}</em>`,'openGun('+guns(c).indexOf(g)+')','tile '+(pick?'done':''))
 }).join('')}</div>${foot('board')}`
 showCategory()
}
function openGun(i){
 gun=guns(state.cat)[i];filter=0
 if(sharedGuns.has(gun)){sharedCards();scrollTo(0,0);return}
 showGun();scrollTo(0,0)
}
function useStock(id){
 if(accessory(byId.get(id).category))side=stockSide(id)
 selected={id,w:'',t:'',stock:true}
 if(sharedGuns.has(gun))return confirmSide()
 pick()
}
function useMine(i){
 const {x,w,t}=byName.get(inventory.items[i].name)
 if(hasSides(x)){selected={id:x.id,w,t};return confirmSide()}
 selected={id:x.id,w,t};pick()
}
function quickChoices(){
 const base=stock.get(gun),have=mine(gun)
 if(!base&&!have.length)return ''
 return `<div class="quick"><small>DISPONÍVEL SEM COMPRA</small><div class="options">${base?btn(image(base)+'<div><b>Padrão</b><span>Usar padrão →</span></div>',"useStock('"+base.id+"')",'option'):''}
 ${have.map(({x,w,t,item,i})=>btn(image(item)+'<div><b>'+esc(short(x))+'</b><span>'+(t||'Normal')+' · '+(abbr(w))+' · Usar a minha →</span></div>','useMine('+i+')','option')).join('')}</div></div>`
}
function skip(){if(!state.skip.includes(gun))state.skip.push(gun);save();go(0)}
function showGun(){
 if(itemView())return showItems()
 app.innerHTML=`<div class="flex">${btn('‹ '+(sharedGuns.has(gun)?esc(gun):cats[state.cat]),accessory(state.cat)?'models(side)':sharedGuns.has(gun)?'sharedCards()':'go(0)')}<small>CS2 / ${accessory(state.cat)?sideName(state.cat,side):esc(gun)+(sharedGuns.has(gun)?' · '+side:'')}</small></div>
 <h1>${esc(gun)}</h1>${quickChoices()}<div class="skin-tools"><nav id="types"></nav><input id="query" type="search" placeholder="Buscar skin…" oninput="listSkins()">
 <label class="sort-bar">Ordenar por <select id="skinOrder" onchange="changeOrder(this.value)">
 <option value="rareDesc">Raridade · mais rara primeiro</option>
 <option value="rareAsc">Raridade · mais comum primeiro</option>
 <option value="priceAsc">Preço · menor primeiro</option>
 <option value="priceDesc">Preço · maior primeiro</option>
 </select></label></div>
 <div class="flex skin-hint"><span>Menor e maior preço entre os desgastes</span><span class="right" id="sources"></span></div>
 <div id="list" class="grid skins"></div>${foot('skins')}`
 // Plans saved before rarity became the default may still hold 'default'.
 $('skinOrder').value=(state.orders?.[gun]||'default').replace('default','rareDesc')
 listSkins()
}
function changeOrder(order){
 state.orders??={}
 state.orders[gun]=order
 save()
 listSkins()
}
const rarityScale=['Consumer Grade','Industrial Grade','Mil-Spec Grade','Restricted','Classified','Covert','Base Grade','Highlight Base Grade','High Grade','Remarkable','Exotic','Distinguished','Exceptional','Superior','Master','Extraordinary','Contraband']
// The same purple is "Restricted" on skins and "Remarkable" on stickers.
const rarityTag=x=>`<span class="rarity" style="background:${x.color};color:${x.color==='#8847ff'?'white':'black'}">${x.rarity}</span>`
function byCost(x,t){
 return x.wear.map(w=>market(x,w,t)).filter(k=>price(k)!=null).sort((a,b)=>price(a)-price(b))
}
const cheapest=(x,t)=>byCost(x,t)[0]
// Lowest and highest price across wears, with the ≈ and ⚠ marks shown once.
function priceRange(x,t){
 const keys=byCost(x,t),low=keys[0],high=keys.at(-1)
 if(!low)return 'Cotação indisponível'
 if(price(low)===price(high))return pretty(low)
 return [...new Set([mark(low),mark(high)])].join('')+money(price(low))+' – '+money(price(high))
}
const variantFilters=['','','StatTrak™','Souvenir']
function listSkins(){
 const query=$('query').value.trim().toLowerCase()
 const matches=catalog.filter(s=>s.gun===gun&&s.name.toLowerCase().includes(query))
 const available=new Set(matches.flatMap(s=>s.types))
 if(available.size<2||!available.has(variantFilters[filter]))filter=0
 const t=variantFilters[filter]
 $('types').innerHTML=available.size<2?'':variantFilters.map((v,i)=>
  available.has(v)?btn(i===0?'Todas':v||'Normal','filter='+i+';listSkins()',filter===i?'on':''):''
 ).join('')
 let list=matches.filter(s=>s.types.includes(t))
 const order=$('skinOrder').value
 const byPrice=order.startsWith('price')
 const values=new Map()
 for(const s of list){
  if(!byPrice){values.set(s,rarityScale.indexOf(s.rarity));continue}
  for(const v of filter?[t]:s.types){
   const key=cheapest(s,v)
   if(key&&price(key)<(values.get(s)??Infinity)){
    values.set(s,price(key))
   }
  }
 }
 const direction=order.endsWith('Desc')?-1:1
 list.sort((a,b)=>Number(values.has(b))-Number(values.has(a))||
  direction*(values.get(a)-values.get(b))||short(a).localeCompare(short(b),'pt-BR'))
 const chosen=new Set(Object.values(state.plan).map(v=>v.id))
 $('sources').textContent='≈ '+sources()
 $('list').innerHTML=list.map(s=>btn(`${chosen.has(s.id)?'<span class="arrow good">✓</span>':''}<b>${esc(short(s))}</b>${rarityTag(s)}${bigImage(s)}${(filter?[t]:s.types).map(v=>`<span class="range ${typeClass(v)}">${typeName(v)} · ${priceRange(s,v)}</span>`).join('')}`,"openSkin('"+s.id+"')",'tile '+(chosen.has(s.id)?'done':''))
 ).join('')||'<p>Nenhuma skin encontrada.</p>'
}
