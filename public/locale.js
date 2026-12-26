let fx,currency,lang,rate,formatMoney,decimals
const startup=$('startup')
const languages={'pt-BR':'Português (Brasil)','en-US':'English','es-ES':'Español'}
function autoRegion(){
 if(!fx.updated)return {code:'BRL',source:'Câmbio indisponível'}
 const browser=navigator.languages.map(s=>{try{return new Intl.Locale(s).region}catch{return null}}).find(r=>fx.rates[fx.regions[r]])
 const steam=inventory.country
 const region=fx.rates[fx.regions[steam]]?steam:browser
 return {region,code:fx.regions[region]||'USD',source:region===steam&&steam?'Steam':browser?'Navegador':'USD'}
}
function applyLocale(){
 lang=languages[state.lang]?state.lang:'pt-BR'
 document.documentElement.lang=lang
 currency=fx.rates[state.currency]?state.currency:autoRegion().code
 rate=fx.rates[currency]/fx.rates.BRL
 formatMoney=new Intl.NumberFormat(lang,{style:'currency',currency})
 decimals=formatMoney.resolvedOptions().maximumFractionDigits
 $('locale').textContent=lang.slice(0,2).toUpperCase()+' · '+currency
}
function inputMoney(c){return (c*rate/100).toFixed(decimals).replace('.',lang==='en-US'?'.':',')}
function cents(s){
 return Math.round(parseAmount(s,lang)*100/rate)
}
function preference(k,v){
 state[k]=v;applyLocale();save();render();welcome()
}
function fxDate(){return fx.updated?new Date(fx.updated*1000).toLocaleDateString(lang,{timeZone:'UTC'}):'—'}
function regionText(){
 const auto=autoRegion(),countries=new Intl.DisplayNames(lang,{type:'region'})
 return `${tr('Referência automática')} · ${tr(auto.source)} ${auto.region?' · '+countries.of(auto.region):''} → ${auto.code}`
}
function currencyOptions(){
 const auto=autoRegion(),names=new Intl.DisplayNames(lang,{type:'currency'})
 const codes=Object.keys(fx.rates).filter(k=>/^[A-Z]{3}$/.test(k)&&fx.rates[k]>0).sort()
 const option=(v,text,current)=>`<option value="${v}" ${current===v?'selected':''}>${esc(text)}</option>`
 return `${option('',tr('Automática')+' · '+auto.code,state.currency||'')}${codes.map(k=>option(k,k+' · '+names.of(k),state.currency)).join('')}`
}
function refreshCurrencyOptions(){
 $('currency').innerHTML=currencyOptions()
 startup.querySelector('.region').textContent=regionText()
 $('fxDate').textContent=fxDate()
}
function welcome(){
 const option=(v,text,current)=>`<option value="${v}" ${current===v?'selected':''}>${esc(text)}</option>`
 const profile=inventory.profile
 const login=startup.open&&$('login')?$('login').value:profile
 startup.innerHTML=`<div class="flex"><small><svg viewBox="34 42 188 170" aria-hidden="true"><path fill="currentColor" d="M128 42L34 212H63L128 94.4L180.3 189H107.7L95 212H222Z"/></svg> ARSENAL</small><button id="dismiss" class="right" aria-label="Fechar" onclick="startup.close()">✕</button></div>
 <h1 id="welcomeTitle">${profile?'Seu perfil Steam':'Conecte seu inventário'}</h1>
 <p>${profile?esc(profile)+' · '+sum(inventory.items).qty+' itens · '+inventory.date:'Cole o link do perfil público, o SteamID64 ou o ID personalizado.'}</p>
 <form id="connect" class="flex"><input id="login" required autocomplete="off" placeholder="Link Steam ou SteamID64" value="${esc(login)}"></form>
 <div id="review" role="status"></div>
 <section class="preferences"><label><span>Idioma</span><select id="language" onchange="preference('lang',this.value)">${Object.entries(languages).map(([k,v])=>option(k,v,lang)).join('')}</select></label>
 <label><span>Moeda</span><select id="currency" onchange="preference('currency',this.value)">${currencyOptions()}</select></label></section>
 <p class="region">${regionText()}</p>
 <div class="flex"><span>${tr('Câmbio')} · <span id="fxDate">${fxDate()}</span> · <a href="https://www.exchangerate-api.com/" target="_blank" rel="noopener">ExchangeRate-API</a></span>${btn('Atualizar câmbio','refreshRates(this)','right')}</div>
 <p class="fine">Os preços da Steam são consultados em BRL e convertidos para exibição.</p>
 <footer>${profile?'':btn('Continuar sem sincronizar','state.simulateOnly=true;save();startup.close()')}<button id="syncNow" class="cta right" form="connect">Sincronizar</button></footer>`
 $('connect').onsubmit=e=>{e.preventDefault();if(!$('accept'))reviewProfile()}
 if(!startup.open)startup.showModal()
 if(profile)$('dismiss').focus();else $('login').focus()
}
async function refreshRates(b){
 b.disabled=true
 try{fx=await api('fx');applyLocale();render();welcome()}
 catch(e){b.disabled=false;b.textContent=tr('Falha ao atualizar')}
}
async function reviewProfile(){
 const area=$('review'),sync=$('syncNow')
 sync.disabled=true
 area.textContent=tr('Consultando…')
 try{
  const data=await api('sync',{profile:$('login').value})
  if(!area.isConnected||!startup.open)return
  const old=new Map(inventory.items.map(x=>[x.name,x.qty])),next=new Map(data.items.map(x=>[x.name,x.qty]))
  const diff=(a,b)=>[...a].reduce((s,[k,v])=>s+Math.max(0,v-(b.get(k)||0)),0)
  area.innerHTML=`<div class="flex"><b>${esc(data.profile)} · ${data.country||'—'}</b><span>${sum(data.items).qty} itens · +${diff(next,old)} / −${diff(old,next)}</span></div>
  <details><summary>Revisar itens</summary>${data.items.map(i=>'<p>'+i.qty+' × '+esc(i.name)+'</p>').join('')}</details>`
  sync.outerHTML='<button id="accept" class="cta right">Confirmar importação</button>'
  $('login').oninput=()=>{if($('accept')){area.innerHTML='';$('accept').outerHTML='<button id="syncNow" form="connect" class="cta right">Sincronizar</button>'}}
  $('accept').onclick=async e=>{
   e.target.disabled=true
   try{
    const fresh=await api('confirm',{token:data.token})
    if((fresh.steamId||fresh.profile)!==(inventory.steamId||inventory.profile)&&fresh.profile!==inventory.profile)state.sales={}
    for(let k of Object.keys(state.sales))if(!fresh.items.some(x=>x.name===k&&x.qty===inventory.items.find(i=>i.name===k)?.qty))delete state.sales[k]
    inventory=fresh;regroup();applyLocale();save();go(1);welcome()
    $('review').textContent=tr('Inventário atualizado')
   }catch(e){$('login').oninput();area.textContent=tr(e.message)}
  }
 }catch(e){area.textContent=tr(e.message)}
 finally{sync.disabled=false}
}

// Keep Steam market names and data keys stable across languages.
const phrases=`Agentes|Agents|Agentes
Agente CT|CT agent|Agente CT
Agente TR|T agent|Agente T
Agente|Agent|Agente
Adesivos|Stickers|Pegatinas
Adesivo|Sticker|Pegatina
Caixas e cápsulas|Cases and capsules|Cajas y cápsulas
Caixa ou cápsula|Case or capsule|Caja o cápsula
Chaveiros|Charms|Colgantes
Chaveiro|Charm|Colgante
Patches|Patches|Parches
Kit de música|Music kit|Kit de música
Grafite|Graffiti|Grafiti
Pins e passes|Pins and passes|Pines y pases
Pin ou passe|Pin or pass|Pin o pase
Utilitários|Tools|Utilidades
Utilitário|Tool|Utilidad
Outros itens|Other items|Otros artículos
Raridade|Rarity|Rareza
Facção|Faction|Facción
Acabamento|Finish|Acabado
Equipe|Team|Equipo
Jogador|Player|Jugador
Campeonato|Tournament|Torneo
Cápsula|Capsule|Cápsula
Tipo|Type|Tipo
Versão|Version|Versión
Preço|Price|Precio
Preço mínimo|Lowest price|Precio mínimo
Preço máximo|Highest price|Precio máximo
Buscar item…|Search items…|Buscar artículo…
Mostrar mais|Show more|Mostrar más
Usar este|Use this|Usar este
Ver preços|View prices|Ver precios
Quantidade|Quantity|Cantidad
Quantidade inválida. Use um número de 1 a 999.|Invalid quantity. Enter a number from 1 to 999.|Cantidad no válida. Usa un número del 1 al 999.
Tenho|Own|Tengo
Cópia do plano|Plan copy|Copia del plan
Importar cópia…|Import copy…|Importar copia…
Baixe uma cópia para guardar ou levar a outro computador. Ao importar, você revisa as mudanças antes de aplicar.|Download a copy to keep or move to another computer. When importing, you review the changes before applying them.|Descarga una copia para guardarla o llevarla a otro equipo. Al importar, revisas los cambios antes de aplicarlos.
Consulta Steam|Steam quote|Consulta de Steam
Revisar cópia|Review copy|Revisar copia
A cópia substitui o plano atual.|The copy replaces the current plan.|La copia reemplaza el plan actual.
Itens na cópia|Items in copy|Artículos en la copia
Novos|New|Nuevos
Trocados|Changed|Cambiados
Retirados|Removed|Quitados
item(ns) ignorado(s): não existem no catálogo atual.|item(s) skipped: not in the current catalog.|artículo(s) omitido(s): no existen en el catálogo actual.
mantido|unchanged|sin cambios
Preços manuais na cópia|Manual prices in copy|Precios manuales en la copia
Aplicar cópia|Apply copy|Aplicar copia
Cópia do plano aplicada|Plan copy applied|Copia del plan aplicada
Arquivo não é uma cópia do plano do Arsenal.|This file is not an Arsenal plan copy.|El archivo no es una copia del plan de Arsenal.
Comparar mercados|Compare markets|Comparar mercados
Comparar versões|Compare versions|Comparar versiones
Manual|Manual|Manual
Consulta individual Steam|Individual Steam quote|Consulta individual de Steam
Mercado de referência|Reference market|Mercado de referencia
Preço manual e consulta individual da Steam têm prioridade sobre a referência.|Manual prices and individual Steam quotes override the reference.|El precio manual y la consulta individual de Steam tienen prioridad.
Menor preço válido|Lowest valid price|Precio válido más bajo
fora da curva|outlier|valor atípico
Referência|Reference|Referencia
Média|Average|Media
Atualizar preços|Refresh prices|Actualizar precios
Preços atualizados|Prices updated|Precios actualizados
Saldo Steam não pode ser sacado. Outros mercados cobram taxas próprias. Valores de referência, não preços finais.|Steam balance cannot be withdrawn. Other markets charge their own fees. Prices are indicative, not final.|El saldo de Steam no se puede retirar. Otros mercados cobran sus propias comisiones. Precios orientativos, no finales.
Ver itens da fila|View queue items|Ver artículos de la cola
A consultar|To check|Por consultar
Pulados por cotação recente|Skipped due to recent quotes|Omitidos por cotización reciente
Ambos|Both|Ambos
Plano|Plan|Plan
Atualizar tudo|Refresh all|Actualizar todo
Mercados de referência|Reference markets|Mercados de referencia
Cotações Steam do plano|Steam quotes for the plan|Cotizaciones de Steam del plan
Cotações Steam do inventário|Steam quotes for the inventory|Cotizaciones de Steam del inventario
Somente grupos marcados em “Incluir na cotação”|Only groups selected under “Include in valuation”|Solo grupos marcados en “Incluir en la valoración”
Pular cotações de menos de 24 h|Skip quotes less than 24 h old|Omitir cotizaciones de menos de 24 h
Mercados…|Markets…|Mercados…
Mercados atualizados|Markets updated|Mercados actualizados
Cotações atualizadas|Quotes updated|Cotizaciones actualizadas
Falhas|Failures|Errores
Tempo estimado|Estimated time|Tiempo estimado
Iniciar atualização|Start update|Iniciar actualización
Salvar preço|Save price|Guardar precio
Continuar sem sincronizar|Continue without syncing|Continuar sin sincronizar
Menor anúncio|Lowest listing|Oferta más baja
Mediana|Median|Mediana
Volume|Volume|Volumen
Cotação desatualizada|Outdated price|Precio desactualizado
Consultar novamente|Check again|Consultar de nuevo
A Steam limitou as consultas. Tente em alguns minutos.|Steam rate limit reached. Try again in a few minutes.|Steam limitó las consultas. Inténtalo en unos minutos.
consulta Steam|Steam request|consulta de Steam
consultas Steam|Steam requests|consultas de Steam
Menor anúncio Steam|Lowest Steam listing|Oferta más baja de Steam
un.|units|ud.
UN.|UNITS|UD.
Consultas|Requests|Consultas
Atualizadas|Updated|Actualizadas
sem atualização|not updated|sin actualizar
Nenhum item com mercado para consultar.|No marketable items to check.|No hay artículos comercializables.
Confirmar lado|Confirm side|Confirmar lado
Cotações do plano e do inventário|Plan and inventory prices|Precios del plan y del inventario
Seu perfil Steam|Your Steam profile|Tu perfil de Steam
Conecte seu inventário|Connect your inventory|Conecta tu inventario
Cole o link do perfil público, o SteamID64 ou o ID personalizado.|Paste your public profile URL, SteamID64 or custom ID.|Pega el enlace del perfil público, SteamID64 o ID personalizado.
Link Steam ou SteamID64|Steam URL or SteamID64|Enlace de Steam o SteamID64
Idioma|Language|Idioma
Moeda|Currency|Moneda
Automática|Automatic|Automática
Referência automática|Automatic selection|Selección automática
Navegador|Browser|Navegador
Câmbio|Exchange rate|Tipo de cambio
Atualizar câmbio|Update rates|Actualizar cambio
Os preços da Steam são consultados em BRL e convertidos para exibição.|Steam prices are retrieved in BRL and converted for display.|Los precios de Steam se consultan en BRL y se convierten para mostrarlos.
Sincronizar perfil público|Sync public profile|Sincronizar perfil público
Sincronizar|Sync|Sincronizar
Revisar itens|Review items|Revisar artículos
Confirmar importação|Confirm import|Confirmar importación
Inventário atualizado|Inventory updated|Inventario actualizado
Consultando…|Loading…|Consultando…
Falha ao atualizar|Update failed|Error al actualizar
Fechar|Close|Cerrar
Simulador|Simulator|Simulador
Inventário|Inventory|Inventario
O Plano|The Plan|El Plan
Meu inventário|My inventory|Mi inventario
Sincronizado em|Last sync|Última sincronización
Cotação selecionada|Selected value|Valor seleccionado
Incluir na cotação|Include in valuation|Incluir en la valoración
Só skins|Skins only|Solo skins
Marcar tudo|Select all|Marcar todo
Adesivos soltos|Loose stickers|Pegatinas sueltas
Caixas|Cases|Cajas
Grafites lacrados|Sealed graffiti|Grafitis sellados
Grafites abertos|Opened graffiti|Grafitis abiertos
Grafites|Graffiti|Grafitis
Kits de música|Music kits|Kits de música
Medalhas e moedas|Medals and coins|Medallas y monedas
Outros|Other|Otros
Sem itens|No items|Sin artículos
Sem mercado|Not marketable|Sin mercado
Câmbio indisponível|Exchange rate unavailable|Cambio no disponible
Cotação indisponível|Price unavailable|Cotización no disponible
selecionados|selected|seleccionados
sem mercado|not marketable|sin mercado
sem cotação|unpriced|sin precio
Os filtros acima só alteram o total.|The filters above only affect the total.|Los filtros anteriores solo afectan al total.
Mostrar|Show|Mostrar
Tudo|All|Todo
Limpar filtros|Clear filters|Borrar filtros
Buscar no inventário…|Search inventory…|Buscar en el inventario…
Exibindo|Showing|Mostrando
Nenhum item encontrado.|No items found.|No se encontraron artículos.
Nenhuma skin encontrada.|No skins found.|No se encontraron skins.
Pistolas|Pistols|Pistolas
Submetralhadoras|SMGs|Subfusiles
Pesadas|Heavy|Pesadas
Facas|Knives|Cuchillos
Luvas|Gloves|Guantes
Faca|Knife|Cuchillo
Equipamento|Equipment|Equipo
SIMULADOR|SIMULATOR|SIMULADOR
Escolha uma arma|Choose a weapon|Elige un arma
Avançar para|Next up|Continuar a
Revisar plano|Review plan|Revisar plan
Escolha o lado|Choose a side|Elige un bando
Escolha o modelo|Choose a model|Elige un modelo
Escolha o lado para começar. Você pode equipar a mesma skin nos dois ao final.|Choose a side to start. You can equip the same skin on both sides at the end.|Elige un bando. Al final puedes equipar la misma skin en ambos.
Pular arma|Skip weapon|Omitir arma
Pulada · escolher agora|Skipped · choose now|Omitida · elegir ahora
DISPONÍVEL SEM COMPRA|ALREADY AVAILABLE|DISPONIBLE SIN COMPRA
Usar padrão|Use default|Usar predeterminada
Usar a minha|Use mine|Usar la mía
Padrão do jogo|Game default|Predeterminada del juego
Padrão|Default|Predeterminada
Sem custo|Free|Sin coste
Já tenho|Owned|En propiedad
Duas skins|Two skins|Dos skins
Todas|All|Todas
Buscar skin…|Search skins…|Buscar skin…
Ordenar por|Sort by|Ordenar por
Preço · menor primeiro|Price · lowest first|Precio · menor primero
Preço · maior primeiro|Price · highest first|Precio · mayor primero
Raridade · mais rara primeiro|Rarity · rarest first|Rareza · más rara primero
Raridade · mais comum primeiro|Rarity · most common first|Rareza · más común primero
Menor e maior preço entre os desgastes|Lowest and highest price across wears|Precio mínimo y máximo entre desgastes
Ver preços por desgaste|View prices by wear|Precios por desgaste
Média convertida|Converted average|Media convertida
Média Steam|Steam average|Media de Steam
USD convertido em|USD converted on|USD convertido el
Comparar com Normal|Compare with Normal|Comparar con Normal
Desgaste|Wear|Desgaste
Não existe|Unavailable|No existe
Consultar Steam|Check Steam|Consultar Steam
Mercado|Market|Mercado
Preço manual. Deixe em branco para voltar à cotação automática.|Manual price. Leave blank to restore automatic pricing.|Precio manual. Déjalo vacío para restaurar el precio automático.
Preço manual|Manual price|Precio manual
Informe um preço positivo.|Enter a positive price.|Introduce un precio positivo.
Escolher lado|Choose side|Elegir bando
Atualizar escolha|Update choice|Actualizar selección
Adicionar ao plano|Add to plan|Añadir al plan
Onde quer equipar?|Where do you want to equip it?|¿Dónde quieres equiparla?
Usar nos dois lados conta uma única vez no orçamento.|Using it on both sides only counts once in your budget.|Equiparla en ambos bandos cuenta una sola vez en el presupuesto.
Só CT|CT only|Solo CT
Só TR|T only|Solo T
CT e TR|CT and T|CT y T
TR|T|T
Cancelar|Cancel|Cancelar
Voltar aos preços|Back to prices|Volver a los precios
Voltar|Back|Volver
PLANEJAMENTO|PLANNING|PLANIFICACIÓN
Escolher arma|Choose weapon|Elegir arma
Total desejado|Plan value|Valor del plan
Falta comprar|Still to buy|Por comprar
Após saldo reservado|After reserved funds|Tras el saldo reservado
Aporte após vendas|Needed after sales|Necesario tras ventas
Saldo reservado|Reserved funds|Saldo reservado
Vendas previstas|Expected sales|Ventas previstas
Gerenciar vendas|Manage sales|Gestionar ventas
Até duas facas e dois pares de luvas|Up to two knives and two pairs of gloves|Hasta dos cuchillos y dos pares de guantes
Trocar versão ou skin|Change variant or skin|Cambiar versión o skin
Comprar|Buy|Comprar
Retirar|Remove|Retirar
Escolha sua primeira skin no Simulador para começar.|Choose a skin in the simulator to start.|Elige una skin en el simulador para empezar.
Como os valores são calculados|How totals work|Cómo se calculan los importes
O custo de compra exclui apenas itens iguais em skin, desgaste e versão. Aporte desconta o saldo e as vendas previstas de itens extras. As vendas são estimativas. Se já recebeu, remova a previsão antes de incluir o dinheiro no saldo.|Purchase cost excludes exact matches for skin, wear and variant. Funds needed deduct your balance and estimated sales. Remove completed sales before adding proceeds to your balance.|El coste excluye coincidencias exactas de skin, desgaste y versión. Se descuentan el saldo y las ventas previstas. Elimina las ventas realizadas antes de sumar el dinero al saldo.
Baixar cópia do plano|Download plan|Descargar plan
Simular venda|Simulate sale|Simular venta
Venda prevista|Planned sale|Venta prevista
Prever venda|Plan sale|Planificar venta
Manter|Keep|Conservar
líquido|net|neto
Este item está no plano. Uma venda prevista dele não reduz o aporte.|This item is in your plan. Selling it does not reduce the funds needed.|Este artículo está en tu plan. Su venta no reduce el importe necesario.
INVENTÁRIO|INVENTORY|INVENTARIO
parcial|partial|parcial
disponíveis|available|disponibles
escolhas|chosen|selecciones
itens|items|artículos
no plano|in plan|en el plan
Saldo inválido|Invalid balance|Saldo no válido
Sem anúncio recente. Cotação anterior mantida.|No recent listing. Previous quote retained.|Sin anuncio reciente. Se conserva el precio anterior.
Falha ao salvar. Verifique o servidor local.|Save failed. Check the local server.|No se pudo guardar. Verifica el servidor local.
Aguarde um instante antes de consultar novamente.|Please wait before checking again.|Espera antes de volver a consultar.
Preço manual continua ativo.|Manual price remains active.|El precio manual sigue activo.
Informe quanto espera receber, já descontadas as taxas, pelo conjunto que pretende vender (até|Enter the expected proceeds after fees for the items you plan to sell (up to|Introduce el importe esperado tras comisiones por los artículos que vas a vender (hasta
Nenhuma venda é feita aqui.|No items are sold here.|Aquí no se vende ningún artículo.
O valor restante é parcial. Clique na skin para consultar ou informar o preço.|The remaining total is partial. Select a skin to check or enter a price.|El importe restante es parcial. Selecciona una skin para consultar o introducir el precio.
Perfil não encontrado.|Profile not found.|Perfil no encontrado.
Use um perfil da Steam ou SteamID64.|Enter a Steam profile or SteamID64.|Introduce un perfil de Steam o SteamID64.
Steam indisponível. Confira a privacidade ou tente mais tarde. Dados anteriores mantidos.|Steam unavailable. Check privacy or try later. Previous data kept.|Steam no disponible. Revisa la privacidad o inténtalo más tarde. Se conservaron los datos anteriores.
Inventário privado, vazio ou indisponível. Dados anteriores mantidos.|Inventory private, empty or unavailable. Previous data kept.|Inventario privado, vacío o no disponible. Se conservaron los datos anteriores.`.split('\n').map(row=>row.split('|'))
const dictionaries=[1,2].map(i=>new Map(phrases.map(row=>[row[0],row[i]])))
const tokens=new RegExp('(?<![\\p{L}])('+phrases.map(row=>row[0].replace(/[.?'()]/g,'\\$&')).sort((a,b)=>b.length-a.length).join('|')+')(?![\\p{L}])','gu')
function tr(text){
 if(!lang||lang==='pt-BR')return text
 const dict=dictionaries[lang==='en-US'?0:1]
 return text.replace(tokens,key=>dict.get(key)).replace(/(\d+) de (\d+)/g,lang==='en-US'?'$1 of $2':'$1 de $2')
}
function translateNode(node){
 if(node.nodeType===3){
  if(node.parentElement?.closest('#language,#currency,script,style'))return
  const value=tr(node.data)
  if(value!==node.data)node.data=value
 }else if(node.nodeType===1){
  for(const attr of ['placeholder','aria-label'])if(node.hasAttribute(attr))node.setAttribute(attr,tr(node.getAttribute(attr)))
  node.childNodes.forEach(translateNode)
 }
}
new MutationObserver(records=>{
 if(lang!=='pt-BR')for(const r of records)r.addedNodes.forEach(translateNode)
}).observe(document.body,{childList:true,subtree:true})
