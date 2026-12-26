function openSkin(id,w,t){
 const x=byId.get(id),old=state.plan[target(x)]
 if(!w&&t===undefined&&old?.id===id&&page!==1){w=old.w;t=old.t}
 if(page===0&&filter&&t===undefined)t=variantFilters[filter]
 if(!x.types.includes(t))t=x.types[0]
 if(!x.wear.includes(w))w=x.wear.includes('Field-Tested')?'Field-Tested':x.wear[0]
 selected={id,w,t}
 if(extras[x.category])selected.qty=old?.qty||1
 matrix()
}
function selectCell(i,j){
 const x=byId.get(selected.id)
 selected.w=x.wear[i];selected.t=x.types[j];matrix()
}
function switchType(i){selected.t=byId.get(selected.id).types[i];matrix()}
const closeBtn=()=>btn('✕','modal.close()','close-dialog')
function dialog(content){modal.classList.toggle('wide',content.includes('market-table'));modal.innerHTML=content;if(!modal.open)modal.showModal()}
function matrix(){
 const {id,w,t}=selected,x=byId.get(id),key=market(x,w,t)
 dialog(`<div class="flex">${bigImage(x)}<div><small>${esc(x.gun)}</small><h2>${esc(short(x))}</h2></div>${closeBtn()}</div>

 ${marketTable(x,w,t)}
 <p><b>${x.label?itemDetail(x,t):(t||'Normal')+' · '+(w||'Padrão')}</b> · ${source(key)} ${owned(key)?' · ✓ Já tenho':''}</p>
 ${quoteStats(key)}
 <a target="_blank" rel="noopener" href="https://steamcommunity.com/market/listings/730/${encodeURIComponent(key)}">Mercado ↗</a>
 <p id="feedback" role="status"></p>
 <footer><b>${pretty(key)}</b>${extras[x.category]?`<label>Quantidade <input class="qty" id="qty" type="number" min="1" max="999" value="${esc(selected.qty)}" oninput="selected.qty=this.value"></label>`:''}${btn('Preço manual','manualPrice()')}${btn(outdated(quotes[key])?'Consultar novamente':'Consultar Steam','refreshQuote(this)')}${hasSides(x)?btn('Escolher lado →','confirmSide()','cta'):btn(state.plan[target(x)]?'Atualizar escolha →':'Adicionar ao plano →','pick()','cta')}</footer>`)
}
function confirmSide(){
 const x=byId.get(selected.id),initial=page===2&&state.plan[planGroup(x)+':both']?.id===x.id?'both':side
 dialog(`<div class="flex">${image(x)}<div><small>${esc(x.gun)}</small><h2>${esc(short(x))}</h2></div>${closeBtn()}</div>
 <p>${selected.t||'Normal'} · ${selected.w||'Padrão'} · ${pretty(currentKey())}</p>
 <h2>Onde quer equipar?</h2>
 <p>Usar nos dois lados conta uma única vez no orçamento.</p>
 <div class="teams">${[side,side==='CT'?'TR':'CT','both'].map(t=>`<label><input type="radio" name="team" value="${t}" ${t===initial?'checked':''}>${t==='both'?'CT e TR':'Só '+t}</label>`).join('')}</div>
 <footer>${selected.stock?btn('Cancelar','modal.close()'):btn('‹ Voltar aos preços','matrix()')}${btn('Confirmar lado',"pick(modal.querySelector('input:checked').value)",'cta right')}</footer>`)
}
// Items without wear show their version only when there is a choice.
const itemDetail=(x,t)=>t||x.types.length>1?t||'Normal':x.rarity
function currentKey(){return selected.stock?selected.id:market(byId.get(selected.id),selected.w,selected.t)}
function manualPrice(){
 const key=currentKey()
 dialog(`<div class="flex"><h2>Preço manual</h2>${closeBtn()}</div><p>${esc(key)}</p>
 <p>Preço manual. Deixe em branco para voltar à cotação automática.</p>
 <label>${currency} <input id="manualInput" inputmode="decimal" value="${state.manual[key]!=null?inputMoney(state.manual[key]):''}"></label>
 <p id="feedback" role="status"></p><footer>${btn('‹ Voltar aos preços','matrix()')}${btn('Salvar preço','saveManual()','cta')}</footer>`)
 $('manualInput').focus()
}
function saveManual(){
 const key=currentKey(),ans=$('manualInput').value
 if(!ans.trim())delete state.manual[key]
 else if(valid(cents(ans))&&cents(ans)>0)state.manual[key]=cents(ans)
 else return $('feedback').textContent='Informe um preço positivo.'
 save();matrix();refreshView()
}
const refreshList=()=>itemView()?listItems():listSkins()
function refreshView(){if(page===0&&$('query')){refreshList();app.querySelector('.dock').outerHTML=foot('skins')}else render()}
async function refreshQuote(b,index){
 const key=index==null?currentKey():inventory.items[index].name
 if(updating){$('feedback').textContent=tr('Consultas')+' · '+queueMessage;return}
 const label=b.textContent;b.disabled=true;b.textContent='Consultando…'
 try{quotes[key]=await api('quote',{name:key});refreshView()
 if(!b.isConnected||!modal.open)return
 if(index!=null){const sale=$('sale')?.value;inventoryItem(index);if($('sale'))$('sale').value=sale??'';return}
 if(key===currentKey()){matrix();$('feedback').textContent='Steam · '+money(quotes[key].value)+(state.manual[key]!=null?' · Preço manual continua ativo.':'')}}
 catch(e){if(b.isConnected){b.textContent=label;b.disabled=false;$('feedback').textContent=e.message}}
}
function pick(equipSide=side){
 let x=byId.get(selected.id)
 let dest=target(x)
 if(extras[x.category]){
  selected.qty=Number(selected.qty)
  if(!validQty(selected.qty))return $('feedback').textContent='Quantidade inválida. Use um número de 1 a 999.'
 }
 const choice={...selected,key:currentKey()},before=reservedQty(currentKey())
 if(hasSides(x))equipAccessory(state.plan,choice,equipSide,planGroup(x))
 else state.plan[dest]=choice
 if(reservedQty(currentKey())>before)delete state.sales[currentKey()]
 state.skip=state.skip.filter(g=>g!==x.gun)
 save();modal.close()
 if(page!==0||extras[x.category])refreshView()
 else if(sharedGuns.has(x.gun)&&equipSide!=='both')sharedCards()
 else go(0)
 toast(x.gun+' · '+short(x)+' no plano')
}
const validQty=n=>Number.isInteger(n)&&n>=1&&n<=999
function reservedQty(key,plan=state.plan){return Object.values(plan).reduce((n,v)=>n+(v.key===key?v.qty||1:0),0)}
function setQty(i,value){
 const v=Object.values(state.plan)[i],n=Number(value)
 if(!validQty(n))toast('Quantidade inválida. Use um número de 1 a 999.')
 else{
  if(n>v.qty)delete state.sales[v.key]
  v.qty=n;save()
 }
 showPlan()
}
function editPlanItem(i){
 const [k,v]=Object.entries(state.plan)[i],x=byId.get(v.id)
 if(hasSides(x))side=k.endsWith(':TR')?'TR':'CT'
 openSkin(v.id,v.w,v.t)
}
function showPlan(){
 let t=totals(),rows=Object.entries(state.plan)
 app.innerHTML=`<div class="flex">${btn('‹ Voltar','backMenu()')}<div><small>CS2 / PLANEJAMENTO</small><h1>O Plano</h1></div></div>
 ${marketControls()}<div class="amounts">${metric('Total desejado'+(t.unknown?' · parcial':''),money(t.total))}${metric('Falta comprar'+(t.missing?' · parcial':''),money(t.due))}${metric('Após saldo reservado'+(t.missing?' · parcial':''),money(Math.max(0,t.due-state.balance)))}${metric('Aporte após vendas'+(t.missing?' · parcial':''),money(t.remaining),'good')}</div>
 <div class="flex"><label>Saldo reservado ${currency} <input style="width:115px" inputmode="decimal" value="${inputMoney(state.balance)}" onchange="setBalance(this.value)"></label><span>Vendas previstas · ${money(t.credit)}</span></div>
 ${t.missing?`<p class="warn">${t.missing} sem cotação. O valor restante é parcial. Clique na skin para consultar ou informar o preço.</p>`:''}
 <p>${t.count} de ${rows.length} disponíveis · Até duas facas e dois pares de luvas</p>
 ${rows.map(([g,v],i)=>{
 let x=byId.get(v.id),other=!x.label&&inventory.items.find(y=>byName.get(y.name)?.x.gun===x.gun)
 const {have,buy}=t.rows[i],has=!buy,unit=price(v.key)
 let label=hasSides(x)?(g.endsWith(':both')?'CT e TR':g.split(':')[1]||'Sem lado')+' · ':''
 if(x.stock)return `<div class="row">${image(x)}<b>${label+esc(x.name)}</b><span class="right good">✓ Padrão do jogo</span><b>${money(0)}</b>${btn('Retirar','removePick('+i+')')}</div>`
 if(v.qty)return `<div class="row">${image(x)}<div><b>${esc(v.key)}</b><label><input class="qty" type="number" min="1" max="999" aria-label="Quantidade" value="${v.qty}" onchange="setQty(${i},this.value)"> <span>× ${pretty(v.key)}</span></label></div><span class="right ${has?'good':''}">${has?'✓ Já tenho':(have?'Tenho '+have+' · ':'')+'Comprar '+buy}</span>${btn((unit==null?pretty(v.key):mark(v.key)+money(unit*v.qty))+' ↗','editPlanItem('+i+')')}${btn('Retirar','removePick('+i+')')}</div>`
 return `<div class="row">${image(x)}<div><b>${label+esc(x.name)}</b><span>${x.label?'Agente '+x.team+' · '+x.rarity:(v.t||'Normal')+' · '+(v.w||'Padrão')}</span></div><span class="right ${has?'good':''}">${has?'✓ Já tenho':other?'Trocar versão ou skin':'Comprar'}</span>${btn(pretty(v.key)+' ↗','editPlanItem('+i+')')}${btn('Retirar','removePick('+i+')')}</div>`
 }).join('')||'<p>Escolha sua primeira skin no Simulador para começar.</p>'}
 <details><summary>Como os valores são calculados</summary><p>O custo de compra exclui apenas itens iguais em skin, desgaste e versão. Aporte desconta o saldo e as vendas previstas de itens extras. As vendas são estimativas. Se já recebeu, remova a previsão antes de incluir o dinheiro no saldo.</p><p>${sources()}</p></details>${foot()}`
}
function removePick(i){delete state.plan[Object.keys(state.plan)[i]];save();showPlan()}
function setBalance(s){if(valid(cents(s)))state.balance=cents(s);else toast('Saldo inválido');save();showPlan()}
function sum(items){
 let total=0,qty=0,unknown=0,locked=0
 for(const x of items){qty+=x.qty;if(!x.market)locked+=x.qty;else if(price(x.name)==null)unknown+=x.qty;else total+=price(x.name)*x.qty}
 return {total,qty,unknown,locked}
}
function include(i,on){let set=new Set(state.include);on?set.add(groups[i]):set.delete(groups[i]);state.include=[...set];save();showInventory()}
let visualFilter='Tudo',inventorySearch=''
const viewOptions=['Tudo','Skins',...Object.values(cats),'Caixas','Adesivos soltos','Chaveiros','Patches','Grafites','Grafites lacrados','Grafites abertos','Kits de música','Medalhas e moedas','Outros']
function matchesGroup(item,group){
 if(group==='Tudo'||item.group===group)return true
 if(group==='Grafites')return item.group.startsWith('Grafites ')
 const skin=byName.get(item.name)?.x
 return !!skin&&!skin.label&&(group==='Skins'||cats[skin.category]===group)
}
function clearView(){visualFilter='Tudo';inventorySearch='';showInventory()}
function showInventory(){
 let items=inventory.items,summary=sum(items.filter(x=>state.include.includes(x.group)))
 app.innerHTML=`<div class="flex">${btn('‹ Voltar','backMenu()')}<div><small>STEAM / ${esc(inventory.profile)}</small><h1>Meu inventário</h1><span>Sincronizado em ${inventory.date}</span></div><div class="right">${metric('Cotação selecionada'+(summary.unknown?' · parcial':''),money(summary.total),'good')}</div></div>

 ${marketControls()}<div class="flex" style="margin-top:18px"><b>Incluir na cotação</b>${btn('Só skins',"state.include=['Skins'];save();showInventory()")}${btn('Marcar tudo','state.include=[...groups];save();showInventory()')}</div>
 ${items.some(x=>x.market&&outdated(quotes[x.name]))?'<p class="warn">⚠ Cotação desatualizada</p>':''}
 <div class="filters">${groups.map((g,i)=>{
 let a=sum(items.filter(y=>y.group===g))
 return `<label><input type="checkbox" ${state.include.includes(g)?'checked':''} onchange="include(${i},this.checked)">${g}<span>${a.qty} un. · ${!a.qty?'Sem itens':a.qty===a.locked?'Sem mercado':money(a.total)+(a.unknown?' · parcial':'')}</span></label>`
 }).join('')}</div><span>${summary.qty} selecionados · ${summary.locked} sem mercado · ${summary.unknown} sem cotação. Os filtros acima só alteram o total.</span>
 <div class="inv-tools"><label>Mostrar <select id="invGroup" onchange="visualFilter=this.value;inventoryList()">${viewOptions.map(g=>`<option value="${g}" ${visualFilter===g?'selected':''}>${g} (${sum(items.filter(x=>matchesGroup(x,g))).qty})</option>`).join('')}</select></label>
 <input id="invSearch" type="search" placeholder="Buscar no inventário…" value="${esc(inventorySearch)}" oninput="inventorySearch=this.value;inventoryList()">${btn('Limpar filtros','clearView()')}</div>
 <span id="visibleCount"></span><div class="grid" id="items"></div>${foot()}`
 inventoryList()
}
function inventoryList(){
 const visible=inventory.items.map((x,i)=>({x,i})).filter(({x})=>matchesGroup(x,visualFilter)&&x.name.toLowerCase().includes(inventorySearch.trim().toLowerCase()))
 $('visibleCount').textContent='Exibindo '+visible.reduce((n,{x})=>n+x.qty,0)+' de '+sum(inventory.items).qty+' itens'
 $('items').innerHTML=visible.sort((a,b)=>Number(b.x.group==='Skins')-Number(a.x.group==='Skins')).map(({x,i})=>{
 let v=byName.get(x.name)
 return btn(`<span style="color:${x.color}">${esc(x.group)}</span><span class="arrow">${x.qty>1?'× '+x.qty:'↗'}</span>${image(x)}<b>${esc(v&&!v.x.label?v.x.name:x.name)}</b><span>${v&&!v.x.label?(v.t||'Normal')+' · '+abbr(v.w):''}</span><b>${x.market?pretty(x.name)+(x.qty>1?(lang==='en-US'?' each':' / un.'):''):'Sem mercado'}</b>${state.sales[x.name]?'<span class="good">Venda prevista</span>':''}`,'inventoryItem('+i+')','tile')
 }).join('')||'<p>Nenhum item encontrado.</p>'
}
function inventoryItem(i){
 const x=inventory.items[i],v=byName.get(x.name),reserved=reservedQty(x.name)
 dialog(`<div class="flex"><small>INVENTÁRIO · ${x.qty} UN.</small>${closeBtn()}</div><h2>${esc(x.name)}</h2>${image(x)}<p>${x.market?pretty(x.name)+' · '+source(x.name):'Sem mercado'}</p>
 ${x.market?quoteStats(x.name):''}<p id="feedback"></p>
 ${x.market&&x.qty>reserved?`<details open><summary>Simular venda</summary><p>Informe quanto espera receber, já descontadas as taxas, pelo conjunto que pretende vender (até ${x.qty-reserved} un.). Nenhuma venda é feita aqui.</p>
 <input id="sale" style="width:130px" placeholder="${currency} ${tr('líquido')}" value="${state.sales[x.name]?inputMoney(state.sales[x.name]):''}"></details>`:reserved?'<p>Este item está no plano. Uma venda prevista dele não reduz o aporte.</p>':''}
 <footer>${x.market&&x.qty>reserved?`${btn('Prever venda','saleItem('+i+')')}${btn('Manter','saleItem('+i+',true)')}`:''}${x.market?btn(outdated(quotes[x.name])?'Consultar novamente':'Consultar Steam','refreshQuote(this,'+i+')',v?'':'cta right'):''}${v?btn(v.x.label?'Ver preços ↗':'Ver preços por desgaste ↗','compareOwned('+i+')','cta'):''}</footer>`)
}
function compareOwned(i){let v=byName.get(inventory.items[i].name);openSkin(v.x.id,v.w,v.t)}
function saleItem(i,clear){
 let key=inventory.items[i].name,v=cents($('sale').value)
 if(clear)delete state.sales[key]
 else if(valid(v)&&v)state.sales[key]=v
 else return $('sale').focus()
 save();modal.close();showInventory()
}
modal.addEventListener('click',e=>{if(e.target===modal){let r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close()}})
boot().catch(e=>app.textContent='Falha ao carregar o Arsenal. '+e.message)
function exportPlan(){
 const {plan,balance,manual}=state
 const copy={baseCurrency:'BRL',exported:new Date().toISOString(),state:{plan,balance,manual}}
 const file=new Blob([JSON.stringify(copy,null,2)],{type:'application/json'})
 const a=document.createElement('a');a.href=URL.createObjectURL(file);a.download='Arsenal-plano.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000)
}

let pendingCopy=null
function planCopy(){
 pendingCopy=null
 dialog(`<div class="flex"><small>O PLANO</small>${closeBtn()}</div><h2>Cópia do plano</h2>
 <p>Baixe uma cópia para guardar ou levar a outro computador. Ao importar, você revisa as mudanças antes de aplicar.</p>
 <p id="copyError" class="warn" role="alert"></p>
 <footer>${btn('Importar cópia…','importPlan()')}${btn('Baixar cópia do plano','exportPlan();modal.close()','cta right')}</footer>`)
}
// Import a plan copy from exportPlan(): validate every entry against the catalog and preview the change before applying.
function readPlanCopy(data){
 const raw=data?.state?.plan
 const invalid=()=>{throw Error('Arquivo não é uma cópia do plano do Arsenal.')}
 if(!raw||typeof raw!=='object'||Array.isArray(raw)||data.baseCurrency!=='BRL')invalid()
 const plan={},skipped=[],shared=new Set()
 for(const [k,v] of Object.entries(raw)){
  const x=v&&byId.get(v.id)
  if(!x){skipped.push(k);continue}
  const group=planGroup(x)
  if(hasSides(x)){
   const sides=x.stock&&accessory(x.category)?[stockSide(x.id)]:['CT','TR','both']
   if(!sides.some(side=>k===group+':'+side))invalid()
   shared.add(group)
  }else if(k!==target(x))invalid()
  const {qty}=v
  if(extras[x.category]?!validQty(qty):qty!==undefined)invalid()
  if(x.stock){
   if(v.key!==x.id||v.w!==''||v.t!=='')invalid()
   plan[k]={id:x.id,w:'',t:'',stock:true,key:x.id}
  }else{
   if(!x.wear.includes(v.w)||!x.types.includes(v.t)||v.key!==market(x,v.w,v.t))invalid()
   plan[k]={id:x.id,w:v.w,t:v.t,key:v.key,...(qty&&{qty})}
  }
 }
 if(skipped.length&&!Object.keys(plan).length)invalid()
 for(const group of shared){
  const ct=plan[group+':CT'],tr=plan[group+':TR']
  if(plan[group+':both']&&(ct||tr))invalid()
  if(ct&&ct.key===tr?.key)equipAccessory(plan,ct,'both',group)
 }
 const manual=Object.fromEntries(Object.entries(data.state.manual||{}).filter(([k,c])=>byName.has(k)&&valid(c)&&c>0))
 const balance=valid(data.state.balance)?data.state.balance:null
 return {plan,skipped,manual,balance}
}
function importPlan(){
 const input=document.createElement('input');input.type='file';input.accept='application/json,.json'
 input.onchange=async()=>{
  let copy
  try{copy=readPlanCopy(JSON.parse(await input.files[0].text()))}
  catch{
   if($('copyError'))$('copyError').textContent=tr('Arquivo não é uma cópia do plano do Arsenal.')
   return
  }
  if(!modal.open||!$('copyError'))return
  const now=state.plan,next=copy.plan,keys=[...new Set([...Object.keys(now),...Object.keys(next)])]
  const added=keys.filter(k=>next[k]&&!now[k]).length,removed=keys.filter(k=>now[k]&&!next[k]).length,changed=keys.filter(k=>now[k]&&next[k]&&(now[k].key!==next[k].key||now[k].qty!==next[k].qty)).length
  pendingCopy=copy
  dialog(`<div class="flex"><small>O PLANO · IMPORTAR CÓPIA</small>${closeBtn()}</div><h2>Revisar cópia</h2>
  <p>A cópia substitui o plano atual.</p>
  <div class="amounts">${metric('Itens na cópia',Object.keys(next).length)}${metric('Novos',added)}${metric('Trocados',changed)}${metric('Retirados',removed)}</div>
  ${copy.skipped.length?`<p class="warn">${copy.skipped.length} ${tr('item(ns) ignorado(s): não existem no catálogo atual.')}</p>`:''}
  <p>${tr('Saldo reservado')}: ${copy.balance==null?tr('mantido'):money(state.balance)+' → '+money(copy.balance)} · ${tr('Preços manuais na cópia')}: ${Object.keys(copy.manual).length}</p>
  <footer>${btn('Cancelar','modal.close()')}${btn('Aplicar cópia','applyPlanCopy()','cta right')}</footer>`)
 }
 input.click()
}
function applyPlanCopy(){
 if(!pendingCopy)return
 const {plan,manual,balance}=pendingCopy
 const previous=state.plan
 state.plan=plan;state.manual={...state.manual,...manual};if(balance!=null)state.balance=balance
 for(const k of Object.keys(state.sales)){
  if(reservedQty(k)>reservedQty(k,previous))delete state.sales[k]
 }
 const guns=new Set(Object.values(plan).map(v=>byId.get(v.id).gun))
 state.skip=state.skip.filter(g=>!guns.has(g))
 pendingCopy=null;save();modal.close();render();toast(tr('Cópia do plano aplicada'))
}
