const test=require('node:test'),assert=require('node:assert/strict')
const {market,calculate}=require('../public/math.js')
const skins=require('../public/catalog.json')
const glock=skins.find(x=>x.name==='Glock-18 | Block-18')
const key=market(glock,'Field-Tested','')
test('preço e identidade respeitam versão e desgaste',()=>{
 assert.equal(key,'Glock-18 | Block-18 (Field-Tested)')
 for(let [t,w] of [['StatTrak™','Field-Tested'],['Souvenir','Field-Tested'],['','Factory New']]){
 let a=calculate({g:{key:market(glock,w,t)}},[{name:key,qty:1}],{},0,()=>586)
 assert.equal(a.count,0);assert.equal(a.due,586)
 }
})
test('item reservado não pode financiar a própria substituição',()=>{
 let t=calculate({g:{key},a:{key:'A'}},[{name:key,qty:1}],{[key]:2000},1000,()=>10000)
 assert.equal(t.count,1);assert.equal(t.remaining,9000);assert.equal(t.credit,0)
})
test('venda prevista é descontada só do aporte e não gera saldo negativo',()=>{
 let t=calculate({a:{key:'A'}},[{name:key,qty:1}],{[key]:1700},0,()=>10000)
 assert.equal(t.due,10000);assert.equal(t.remaining,8300)
 assert.equal(calculate({},[],{},100,()=>0).remaining,0)
})
test('ausência de preço sinaliza total parcial',()=>{
 assert.equal(calculate({g:{key}},[],{},0,()=>null).missing,1)
})
test('desgastes restritos, facas e 63 modelos',()=>{
 assert.deepEqual(skins.find(x=>x.name==='USP-S | Dark Water').wear,['Minimal Wear','Field-Tested'])
 assert.equal(market({name:'★ Bayonet'},'','StatTrak™'),'★ StatTrak™ Bayonet')
 assert.equal(new Set(skins.map(x=>x.gun)).size,63)
 assert.equal(new Set(skins.map(x=>x.id)).size,skins.length)
})
test('uma faca compartilhada custa uma vez e pode ser separada por equipe',()=>{
 const {equipAccessory}=require('../public/math.js')
 const plan={},flip={key:'Flip'},ursus={key:'Ursus'}
 const due=()=>calculate(plan,[],{},0,k=>k==='Flip'?100:250).due
 equipAccessory(plan,flip,'both');assert.equal(due(),100)
 equipAccessory(plan,flip,'TR');assert.deepEqual(plan,{'knife:TR':flip})
 equipAccessory(plan,flip,'both')
 equipAccessory(plan,ursus,'TR');assert.equal(due(),350);assert.equal(plan['knife:CT'],flip)
 equipAccessory(plan,ursus,'CT');assert.equal(due(),250)
 equipAccessory(plan,flip,'CT');assert.equal(plan['knife:TR'],ursus)
})

const {limitMessage}=require('../market.cjs')
const {decodeSteam,quoteData}=require('../market.cjs')
const {outdated,queueKeys,runQuotes}=require('../public/quotes.js')
test('cotação vence em sete dias, inclusive no formato legado',()=>{
 const day=86400000,start=new Date(2026,11,20).getTime()
 assert.equal(outdated({fetchedAt:start},start+7*day-1),false)
 assert.equal(outdated({fetchedAt:start},start+7*day),true)
 assert.equal(outdated({date:'20/12/2026'},start+7*day),true)
 assert.equal(outdated(null),false)
})
test('converte preços BRL em centavos e mantém mediana e volume opcionais',()=>{
 const q=quoteData({lowest_price:'R$ 1.201,35',median_price:'R$ 1.203,01',volume:'9,138'})
 assert.deepEqual([q.value,q.lowest_price,q.median_price,q.volume],[120135,120135,120301,9138])
 const partial=quoteData({lowest_price:'R$ 0,18'})
 assert.equal(partial.median_price,null);assert.equal(partial.volume,null)
 assert.throws(()=>quoteData({success:false}))
 assert.equal(decodeSteam(Buffer.from('{"success":true}200')),'{"success":true}')
})
test('fila única respeita escopo, grupos, mercado, padrões e limite de 24 h',()=>{
 const plan={x:{key:'a'},y:{key:'a'},z:{key:'b',stock:true}}
 const items=['a','c','d','e','f','g'].map(name=>({name,market:name!=='f',group:name==='g'?'Caixas':'Skins'}))
 plan.m={key:'no',market:false}
 const both={plan:true,inventory:true,skipFresh:true},now=100000000
 const quotes={a:{fetchedAt:now-1},c:{fetchedAt:now-86400000},d:{fetchedAt:now-86399999}}
 assert.deepEqual(queueKeys(plan,items,[],{},{plan:true}),['a'])
 assert.deepEqual(queueKeys(plan,items,['Caixas'],{},{inventory:true}),['g'])
 assert.deepEqual(queueKeys(plan,items,['Skins'],quotes,both,now),['c','e'])
 const keys=queueKeys(plan,items,['Skins'],quotes,{...both,skipFresh:false},now)
 assert.deepEqual(keys,['a','c','d','e'])
})
test('fila distingue falta de anúncio de falha e para no primeiro 429',async()=>{
 const keys=['a','c','d','e']
 const calls=[],waits=[]
 const result=await runQuotes(keys,async k=>{
  calls.push(k)
  if(k==='a')throw Error('offline')
  if(k==='c')quoteData({success:false})
  if(k==='d')decodeSteam(Buffer.from('429'))
 },()=>{},async ms=>waits.push(ms))
 assert.equal(result.stop,limitMessage)
 assert.equal(result.unchanged,1)
 assert.equal(result.errors,1)
 assert.equal(result.done,2)
 assert.deepEqual(calls,['a','c','d']);assert.deepEqual(waits,[5000,5000])
})


test('servidor repete câmbio após falha, preserva preços e propaga 429',async t=>{
 const cp=require('node:child_process'),{promisify}=require('node:util')
 const oldDb=process.env.DB_FILE,original=cp.execFile
 process.env.DB_FILE=':memory:'
 let fxAttempts=0,steamCalls=0
 const stub=()=>{}
 stub[promisify.custom]=async(_,args)=>{
  if(args.at(-1).includes('open.er-api')){
   if(++fxAttempts===1)throw Error('offline')
   return {stdout:Buffer.from(JSON.stringify(require('./fixture.cjs').fx))}
  }
  steamCalls++
  if(steamCalls===1)return {stdout:Buffer.from('{"lowest_price":"R$ 12,99","median_price":"R$ 14,01","volume":"83"}200')}
  return {stdout:Buffer.from('429')}
 }
 cp.execFile=stub
 t.after(()=>{cp.execFile=original;if(oldDb===undefined)delete process.env.DB_FILE;else process.env.DB_FILE=oldDb})
 const {api}=require('../server.cjs')
 await assert.rejects(api('fx',{}),/Câmbio indisponível/)
 await api('fx',{});await api('fx',{})
 assert.equal(fxAttempts,2)
 const q=await api('quote',{name:'test'})
 assert.equal(q.median_price,1401);assert.equal(q.volume,83)
 await assert.rejects(api('sync',{profile:'76561197960265728'}),{status:429,message:limitMessage})
 await assert.rejects(api('quote',{name:'test'}),{status:429,message:limitMessage})
 assert.equal(steamCalls,2)
 assert.equal((await api('load',{})).quotes.test.value,1299)
})




const {comparePrices,parseAmount}=require('../public/markets.js')
const {parseFeed,feedStore}=require('../feeds.cjs')
test('valores locais com milhar e prefixo',()=>{
 for(const s of ['1.500','1.500,00','1500,00','R$ 1.500,00'])for(const l of ['pt-BR','es-ES'])assert.equal(parseAmount(s,l),1500)
 for(const s of ['$1,500.00','1500.00'])assert.equal(parseAmount(s,'en-US'),1500)
 assert(Number.isNaN(parseAmount('-1','pt-BR')))
})
test('preços em USD sem compra por ordem ou nulos',()=>{
 assert.deepEqual(parseFeed('steam',{a:{last_24h:null,last_7d:7.3}}).a,[7.3,'7d'])
 assert.equal(parseFeed('buff163',{a:{starting_at:{price:3},highest_order:{price:1}},b:null}).a[0],3)
 assert.equal(parseFeed('csfloat',{a:{price:4,starting_at:null}}).a[0],4)
 assert.equal(parseFeed('skinport',{a:{suggested_price:4,starting_at:null}}).a[0],4)
 assert.throws(()=>parseFeed('skinport',{a:null}))
})
test('mediana exclui o próprio mercado e respeita limites estritos',()=>{
 const result=comparePrices([7.14,6.11,6.01,15.91])
 assert(result[3].outlier&&result[2].best)
 assert(!comparePrices([1,5,6,6])[0].best)
 assert(!comparePrices([2,1,1,null])[0].outlier)
 assert(!comparePrices([1,2,2,null])[0].outlier)
 assert(comparePrices([undefined,null,2,2])[2].best)
})
test('cache por mercado, concorrência e retenção da última versão válida',async()=>{
 const cache=new Map(),calls=[]
 let fail=false
 const m=feedStore(k=>cache.get(k),(k,v)=>cache.set(k,v),async id=>{
  calls.push(id);if(fail&&id==='csfloat')throw Error('simulado')
  return {updated:calls.length,values:{a:[1]}}
 })
 await Promise.all([m.update(),m.update()]);await m.update()
 assert.equal(calls.length,4)
 const old=m.read().feeds.csfloat
 fail=true
 const next=await m.update(true)
 assert.equal(calls.length,8)
 assert.deepEqual(next.failed,['csfloat'])
 assert.deepEqual(next.feeds.csfloat,old)
 assert.equal(next.feeds.skinport.updated,8)
})

const goods=require('../public/items.json')
test('itens novos têm ids, nomes, lados e versões coerentes',()=>{
 for(const k of ['id','name'])assert.equal(new Set([...skins,...goods].map(x=>x[k])).size,skins.length+goods.length)
 const agents=goods.filter(x=>x.category==='Agents')
 assert(agents.length>=63&&agents.every(x=>['CT','TR'].includes(x.team)&&x.faction&&x.label!==x.faction))
 const kit=goods.find(x=>x.name==='Music Kit | Daniel Sadowski, Crimson Assault')
 assert.deepEqual(kit.types.map(t=>market(kit,'',t)),['Music Kit | Daniel Sadowski, Crimson Assault','StatTrak™ Music Kit | Daniel Sadowski, Crimson Assault'])
 assert(goods.every(x=>x.label&&x.img&&x.wear[0]===''&&x.types.length))
})
test('gerador de itens junta kits e recusa nomes repetidos',()=>{
 const {build}=require('../scripts/items.cjs')
 const x=(id,name,more)=>({id,name,market_hash_name:name,image:'https://example.test/a.png',...more})
 const sources=()=>({agents:[x('a','Two | Words | Elite',{team:{name:'Terrorist'}})],stickers:[x('s','Sticker | A',{effect:'Other'}),{id:'z',name:'Sem mercado',image:''}],
  crates:[x('c','C')],keychains:[x('k','Charm | K')],patches:[x('p','Patch | P')],graffiti:[x('g','Sealed Graffiti | G')],collectibles:[x('o','O',{type:'Pin'})],
  music_kits:[x('m_st','StatTrak™ Music Kit | M'),x('m','Music Kit | M'),x('n_st','StatTrak™ Music Kit | N')],tools:[{id:'t',name:'Name Tag',image:''},{id:'u',name:'Storage Unit',image:''}]})
 const items=build(sources())
 assert.deepEqual(items.filter(i=>i.category==='MusicKits').map(i=>[i.name,i.types]),[['Music Kit | M',['','StatTrak™']],['Music Kit | N',['StatTrak™']]])
 assert.deepEqual([items[0].label,items[0].team,items[0].faction],['Two | Words','TR','Elite'])
 assert.deepEqual(items.filter(i=>i.category==='Tools').map(i=>i.name),['Name Tag'])
 const repeated=sources();repeated.patches.push(x('p2','Patch | P'))
 assert.throws(()=>build(repeated),/Repetido/)
})
test('quantidade desconta o que já existe e cada unidade cobre uma entrada',()=>{
 const run=(plan,qty,value=10)=>calculate(plan,[{name:'A',qty}],{},0,()=>value)
 let t=run({a:{key:'A',qty:4}},1)
 assert.deepEqual([t.total,t.due,t.count,t.rows[0]],[40,30,0,{have:1,buy:3}])
 t=run({a:{key:'A',qty:2}},5)
 assert.deepEqual([t.due,t.count],[0,1])
 t=run({a:{key:'A',qty:3}},0,null)
 assert.deepEqual([t.missing,t.unknown],[1,1])
 t=run({a:{key:'A'},b:{key:'A',qty:2}},1)
 assert.deepEqual([t.total,t.due,t.count],[30,20,1])
 // Extra units stay available for a planned sale; reserved ones do not.
 assert.equal(calculate({a:{key:'A',qty:2}},[{name:'A',qty:3}],{A:7},0,()=>10).credit,7)
 assert.equal(calculate({a:{key:'A',qty:3}},[{name:'A',qty:3}],{A:7},0,()=>10).credit,0)
})
