// Run via npm run screenshots. No profile, real database or remote requests.
const {chromium}=require('playwright-core')
// sharp is only needed here, so it stays out of package.json.
let sharp
try{sharp=require('sharp')}catch{console.error('Para gerar as imagens, rode: npm install --no-save sharp');process.exit(1)}
const fs=require('node:fs')
const path=require('node:path')
const {once}=require('node:events')
Object.assign(process.env,{DB_FILE:':memory:',TEST_INVENTORY:'1',MARKETS_OFFLINE:'1',PORT:'49482'})
const origin='http://127.0.0.1:'+process.env.PORT
const {api,start}=require('../server.cjs')
const server=start()
async function capture(){
 await once(server,'listening')
 const browser=await chromium.launch({channel:'chrome',headless:true})
 try{
  for(const lang of ['pt-BR','en-US']){
   await api('save',null)
   await gallery(browser,lang)
  }
 }finally{await browser.close()}
}
async function gallery(browser,lang){
  const english=lang==='en-US'
  const output=path.resolve(__dirname,'../docs/img',english?'en':'')
  fs.mkdirSync(output,{recursive:true})
  const desktop={width:1280,height:960}
  const page=await browser.newPage({viewport:desktop,locale:lang,timezoneId:english?'America/New_York':'America/Sao_Paulo'})
  page.setDefaultTimeout(8000)
  await page.clock.setFixedTime(new Date('2026-06-02T15:00:00Z'))
  await page.route('**/*',route=>{
   const url=new URL(route.request().url())
   const allowed=url.origin===origin&&(!url.pathname.startsWith('/api/')||['/api/load','/api/markets','/api/save'].includes(url.pathname))
   return allowed?route.continue():route.abort()
  })
  await page.goto(origin)
  await page.waitForFunction(()=>document.querySelector('.tile')&&feeds.steam&&!fetching)
  const click=async text=>page.getByText(await page.evaluate(label=>tr(label),text),{exact:true}).first().click()
  async function snap(selector){
   await page.mouse.move(1,1)
   await page.evaluate(()=>document.fonts.ready)
   // Hidden lazy images (closed dialog) never finish loading, so only wait for visible ones.
   await page.waitForFunction(()=>[...document.images].filter(i=>i.checkVisibility()&&i.getBoundingClientRect().top<innerHeight).every(i=>i.complete))
   const text=await page.locator('body').innerText()
   if(/\d{17}|[\w.+-]+@[\w.-]+|[a-z]:[\\/]/i.test(text))throw Error('Unexpected identifier in screenshot')
   const opts={animations:'disabled',caret:'hide'}
   return selector?page.locator(selector).screenshot(opts):page.screenshot(opts)
  }
  async function png(name,selector){
   const image=await snap(selector)
   const file=path.join(output,name+'.png')
   for(const colours of [256,192,128,96,64]){
    const data=await sharp(image).png({palette:true,colours,dither:0,compressionLevel:9}).toBuffer()
    if(data.length<=250000){fs.writeFileSync(file,data);return image}
   }
   throw Error('PNG too large: '+name)
  }
  async function gif(name,frames,delay){
   const file=path.join(output,name+'.gif')
   const width=1040
   const buffers=await Promise.all(frames.map(frame=>sharp(frame).resize({width}).removeAlpha().raw().toBuffer()))
   const pageHeight=buffers[0].length/(width*3)
   const raw={width,height:pageHeight*frames.length,channels:3,pageHeight}
   await sharp(Buffer.concat(buffers),{raw}).gif({delay,loop:0,dither:0,effort:5}).toFile(file)
   if(fs.statSync(file).size>2000000)throw Error('GIF too large: '+name)
  }
  await page.evaluate(lang=>{
   state.lang=lang
   state.currency=lang==='en-US'?'USD':'BRL'
   if(lang==='en-US'){
    inventory.profile='Demo inventory'
    inventory.date='06/01/2026'
   }else inventory.date='01/06/2026'
   applyLocale()
   for(const q of Object.values(quotes)){
    q.date=lang==='en-US'?'05/31/2026':'31/05/2026';q.fetchedAt=Date.UTC(2026,4,31,12)
   }
   const recent=quotes['AK-47 | Neon Rider (Field-Tested)']
   recent.date=lang==='en-US'?'06/02/2026':'02/06/2026';recent.fetchedAt=Date.UTC(2026,5,2,12)
   render()
  },lang)
  await page.setViewportSize({width:1280,height:1010})
  await png('home')
  await page.setViewportSize({width:1280,height:900})
  await page.evaluate(()=>{state.cat='Agents';board()})
  await png('agentes')
  await page.evaluate(()=>{state.cat='Pistols';board()})
  await page.setViewportSize({width:1280,height:1150})
  await click('Glock-18')
  await page.fill('#query','Block-18')
  await page.locator('.skins .tile').first().click()
  await png('precos-mercados','#modal')
  await click('Comparar versões')
  await png('precos-versoes','#modal')
  await click('Comparar mercados')
  await page.keyboard.press('Escape')
  await page.setViewportSize(desktop)
  await click('Inventário')
  await page.setViewportSize({width:1280,height:1360})
  await png('inventario')
  await page.setViewportSize(desktop)
  await page.evaluate(()=>{
   const names=['Glock-18 | Block-18','USP-S | Cortex','AK-47 | The Empress','AWP | Hyper Beast']
   for(const name of names){
    const key=name+' (Field-Tested)'
    const {x,w,t}=byName.get(key)
    state.plan[hasSides(x)?planGroup(x)+':both':x.gun]={id:x.id,w,t,key}
   }
   state.balance=5000
   state.sales={'M4A4 | Asiimov (Field-Tested)':1250}
   go(2)
  })
  await png('plano')
  await page.setViewportSize({width:390,height:1300})
  await png('celular')
  await page.setViewportSize(desktop)
  await page.click('.batch')
  await page.click('#batchDetails summary')
  await page.waitForSelector('#batchPending li')
  await png('atualizar-tudo','#modal')
  await click('Cancelar')
  const update=[await snap()]
  await page.click('.batch')
  update.push(await snap())
  await page.click('#batchDetails summary')
  await page.waitForSelector('#batchPending li')
  update.push(await snap())
  await page.uncheck('#batchInventory')
  update.push(await snap())
  await click('Cancelar')
  await gif('atualizar',update,[1200,1400,2100,2600])

  await page.evaluate(()=>{
   state.plan={};state.balance=0;state.sales={}
   go(0)
  })
  const flow=[await snap()]
  await click('Glock-18')
  await page.fill('#query','Block-18')
  flow.push(await snap())
  await page.locator('.skins .tile').first().click()
  flow.push(await snap())
  const compare=[flow[2]]
  await click('Comparar versões')
  compare.push(await snap())
  await page.locator('.versions .selected-wear button').nth(1).click()
  compare.push(await snap())
  await click('Comparar mercados')
  compare.push(await snap())
  await gif('comparar',compare,[2000,2000,1600,1900])
  await page.locator('.variants').getByText('Normal',{exact:true}).click()
  await click('Adicionar ao plano →')
  flow.push(await snap())
  await gif('fluxo',flow,[1200,1900,2400,1900])
  await page.evaluate(()=>pending)
  await page.close()
}
capture().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close())
