// Agents, stickers and other items, with an inventory and a state saved before they existed.
const {chromium}=require('playwright-core'),assert=require('node:assert/strict')
const goods=require('../public/items.json')
const port=49389
const server=require('child_process').spawn(process.execPath,['server.cjs'],{env:{...process.env,MARKETS_OFFLINE:'1',TEST_INVENTORY:'1',PORT:port,DB_FILE:':memory:'},windowsHide:true})
server.stderr.pipe(process.stderr)
const agents=t=>goods.filter(x=>x.category==='Agents'&&x.team===t)
const [ct,ct2]=agents('CT'),[tr1]=agents('TR')
const sticker=goods.find(x=>x.category==='Stickers'&&x.org==='FURIA'&&x.effect==='Holo')
const kit=goods.find(x=>x.category==='MusicKits'&&x.types.length===2),statOnly=goods.find(x=>x.category==='MusicKits'&&x.types.length===1)
const priced={[ct.name]:10,[ct2.name]:4,[tr1.name]:20,[sticker.name]:2,[kit.name]:3,['StatTrak™ '+kit.name]:5,['StatTrak™ '+statOnly.name]:6}
for(const c of ['Containers','Charms','Patches','Graffiti','Pins','Tools'])priced[goods.find(x=>x.category===c).name]=1
const gloves={'glove:CT':{id:'stock-5029',w:'',t:'',stock:true,key:'stock-5029'}}
const oldState={plan:{...gloves},sales:{},balance:0,manual:{},include:['Skins','Outros'],cat:'Pistols',flow:false,skip:[]}
;(async()=>{
 let browser
 try{
 browser=await chromium.launch({channel:'chrome',headless:true})
 const p=await browser.newPage({viewport:{width:1360,height:900}}),errors=[]
 p.on('pageerror',e=>{console.error(e);errors.push(e)})
 p.setDefaultTimeout(5000)
 const addPrices=feeds=>{for(const f of Object.values(feeds))for(const [k,v] of Object.entries(priced))f.values[k]=[v,'listing']}
 let first=true
 await p.route('**/api/load',async r=>{
  const data=await (await r.fetch()).json()
  if(first)data.state=oldState
  first=false
  for(const x of [ct,sticker])data.inventory.items.push({name:x.name,group:x===ct?'Outros':'Adesivos soltos',qty:1,market:true,color:x.color,img:'/img/stock-1.png'})
  addPrices(data.markets.feeds)
  return r.fulfill({json:data})
 })
 await p.route('**/api/markets',async r=>{
  const data=await (await r.fetch()).json();addPrices(data.feeds)
  return r.fulfill({json:data})
 })
 await p.route('https://**',r=>r.abort())
 const click=t=>p.getByText(t,{exact:true}).first().click(),card=t=>p.locator('#list .tile').filter({hasText:t}).first()
 const plan=()=>p.evaluate(()=>state.plan),count=()=>p.locator('#list .tile').count(),saved=()=>p.waitForFunction(()=>pending.then(()=>true))
 const fits=()=>p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)
 await p.goto('http://127.0.0.1:'+port)
 await p.waitForSelector('.tile');await p.waitForFunction(()=>!fetching&&feeds.steam)

 // A state saved with the guided mode off opens in the only mode left, with the same plan.
 assert.equal(await p.evaluate(()=>'flow' in state),false)
 assert.deepEqual(await plan(),gloves)
 assert.equal(await p.getByText('Modo guiado').count(),0)
 assert.match(await p.locator('.tile').filter({hasText:'Glock-18'}).innerText(),/Já tenho/)

 // Agents leave "Outros" without leaving the selected total.
 await click('Inventário')
 assert.equal(await p.evaluate(n=>inventory.items.find(x=>x.name===n).group,ct.name),'Agentes')
 assert.deepEqual(await p.evaluate(()=>state.include),['Skins','Outros','Agentes','Chaveiros','Patches'])
 const options=await p.locator('#invGroup option').evaluateAll(o=>o.map(x=>x.value))
 assert.equal(new Set(options).size,options.length)
 for(const [group,n] of [['Agentes',1],['Skins',4],['Adesivos soltos',1]]){
  await p.selectOption('#invGroup',group)
  assert.equal(await p.locator('#items .tile').count(),n)
 }

 // One agent per side, without touching gloves or asking for a side.
 await click('Simulador');await p.locator('.categories button').nth(6).click()
 await click('Avançar para Agentes →')
 assert.equal(await p.locator('.team-grid .tile').count(),2)
 await p.waitForFunction(()=>[...document.images].every(i=>i.naturalWidth>0))
 await click('Agente CT')
 assert.equal(await count(),agents('CT').length)
 assert.match(await card(ct.label).innerText(),/Já tenho/)
 await p.locator('.option').last().click()
 assert.equal((await plan())['agent:CT'].key,ct.name)
 await click('Agente TR')
 assert.equal(await count(),agents('TR').length)
 await p.selectOption('[aria-label=Facção]',tr1.faction)
 assert.equal(await count(),agents('TR').filter(x=>x.faction===tr1.faction).length)
 await card(tr1.label).click()
 assert.equal(await p.locator('#qty').count(),0)
 assert.doesNotMatch(await p.locator('#modal').innerText(),/Padrão|Desgaste/)
 await click('Adicionar ao plano →')
 assert.deepEqual(Object.keys(await plan()).sort(),['agent:CT','agent:TR','glove:CT'])
 assert.deepEqual(await p.evaluate(()=>[totals().total,totals().due]),[15000,10000])
 await click('Agente CT');await click('Usar padrão →')
 assert.equal((await plan())['agent:CT'].stock,true)
 await click('Agente CT');await p.keyboard.press('Escape');await p.waitForSelector('.team-grid')

 // Stickers: 60 at a time, filters, quantity and what is still missing.
 await click('Adesivos')
 assert.equal(await count(),60)
 await click('Mostrar mais');assert.equal(await count(),120)
 await p.selectOption('[aria-label=Acabamento]','Holo');await p.fill('[aria-label=Equipe]','furia')
 const expected=goods.filter(x=>x.category==='Stickers'&&x.effect==='Holo'&&x.org?.toLowerCase().includes('furia')).length
 assert.match(await p.locator('#visibleCount').innerText(),new RegExp('de '+expected+'$'))
 await p.fill('#query',sticker.label)
 await card(sticker.label).click()
 await p.fill('#qty','0');await click('Adicionar ao plano →')
 assert.match(await p.locator('#feedback').innerText(),/Quantidade inválida/)
 await p.fill('#qty','4');await click('Adicionar ao plano →')
 assert.equal(await p.locator('#list .tile.done').count(),1)
 assert.equal((await plan())['item:'+sticker.id].qty,4)
 await click('O Plano')
 const row=p.locator('main .row').filter({hasText:sticker.name})
 assert.match(await row.innerText(),/Tenho 1 · Comprar 3/)
 assert.match(await row.innerText(),/40,00/)
 await row.locator('input').fill('1');await row.locator('input').press('Tab')
 assert.match(await row.innerText(),/Já tenho/)
 await row.locator('input').fill('2.5');await row.locator('input').press('Tab')
 assert.equal((await plan())['item:'+sticker.id].qty,1)
 await row.locator('input').fill('4');await row.locator('input').press('Tab')
 await p.keyboard.press('Escape')
 assert.equal(await p.inputValue('#query'),sticker.label)
 assert.equal(await p.inputValue('[aria-label=Acabamento]'),'Holo')
 await click('Limpar filtros');assert.equal(await count(),60)
 await p.fill('[aria-label="Preço mínimo"]','9');await p.fill('[aria-label="Preço máximo"]','11')
 assert.equal(await count(),1)
 await click('Limpar filtros')
 const ms=await p.evaluate(()=>{const box=$('query'),start=performance.now();box.value='holo';box.oninput();return performance.now()-start})
 console.log('Busca em '+goods.filter(x=>x.category==='Stickers').length+' adesivos: '+Math.round(ms)+' ms')
 await click('Limpar filtros')

 // Every other tab can add an item to the plan.
 for(const [tab,category] of [['Caixas e cápsulas','Containers'],['Chaveiros','Charms'],['Patches','Patches'],['Grafites','Graffiti'],['Pins e passes','Pins'],['Utilitários','Tools']]){
  const x=goods.find(g=>g.category===category),before=await p.evaluate(()=>totals().total)
  await p.locator('.extras button').filter({hasText:tab}).click()
  await p.fill('#query',x.label);await card(x.label).click();await click('Adicionar ao plano →')
  assert.equal(await p.evaluate(()=>totals().total)-before,500)
 }
 await p.locator('.extras button').filter({hasText:'Kits de música'}).click()
 await p.selectOption('[aria-label=Versão]','StatTrak™')
 for(const x of [kit,statOnly]){
  await p.fill('#query',x.label);await card(x.label).click()
  assert.equal(await p.evaluate(()=>currentKey()),'StatTrak™ '+x.name)
  await click('Adicionar ao plano →')
 }
 // Quantity never multiplies Steam requests.
 const queued=await p.evaluate(()=>queueKeys(state.plan,[],[],{},{plan:true}))
 assert.equal(queued.length,new Set(queued).size)
 assert.equal(queued.length,10)

 // Plan copy keeps agents and quantities and refuses wrong sides or amounts.
 const check=change=>p.evaluate(change=>{
  const data={baseCurrency:'BRL',state:structuredClone({plan:state.plan,balance:0,manual:{}})}
  for(const [k,v] of Object.entries(change))if(v)data.state.plan[k]={...data.state.plan[k],...v}
  try{return readPlanCopy(data).plan}catch{return 'recusada'}
 },change)
 const trAgent=(await plan())['agent:TR'],key='item:'+sticker.id
 assert.deepEqual(await check({}),await plan())
 for(const bad of [{'agent:both':trAgent},{'agent:CT':{...trAgent,stock:undefined}},{'agent:TR':{qty:2}},{[key]:{qty:0}},{[key]:{qty:1000}},{[key]:{qty:1.5}}])assert.equal(await check(bad),'recusada')

 await saved()
 await p.setViewportSize({width:390,height:840})
 for(const go of ['Adesivos','Agentes']){
  await p.evaluate(()=>go(0));await p.locator('.categories button').filter({hasText:go}).first().click()
  assert(await fits(),go)
 }
 await click('Agente CT');assert(await fits())
 await click('O Plano');assert(await fits())
 await p.screenshot({path:'local/plan-items-mobile.png',fullPage:true})

 // Names from the market must survive the page translator.
 for(const lang of ['en-US','es-ES'])assert.deepEqual(await p.evaluate(l=>{
  lang=l
  const changed=[...catalog,...goods].filter(x=>tr(x.name)!==x.name).map(x=>x.name)
  lang='pt-BR'
  return changed
 },lang),[])
 assert.deepEqual(errors,[])
 console.log('Agentes, adesivos, outros itens, quantidade e migração OK')
 }finally{if(browser)await browser.close();server.kill()}
})().catch(e=>{console.error(e);process.exitCode=1})
