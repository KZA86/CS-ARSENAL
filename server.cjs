const http=require('node:http'),fs=require('node:fs'),{DatabaseSync}=require('node:sqlite')
const {promisify}=require('node:util'),exec=promisify(require('node:child_process').execFile)
const {regions,country}=require('./region.cjs')
const port=Number(process.env.PORT||4178),host='127.0.0.1:'+port
fs.mkdirSync('local',{recursive:true})
const db=new DatabaseSync(process.env.DB_FILE||'local/arsenal.sqlite')
db.exec('CREATE TABLE IF NOT EXISTS store(k TEXT PRIMARY KEY, v TEXT NOT NULL)')
const get=k=>JSON.parse(db.prepare('SELECT v FROM store WHERE k=?').get(k)?.v||'null')
const put=(k,v)=>db.prepare('INSERT OR REPLACE INTO store VALUES (?,?)').run(k,JSON.stringify(v))
const markets=require('./feeds.cjs').feedStore(get,put)
const today=()=>new Date().toLocaleDateString('pt-BR')
function normalize(raw){
 const groups=new Map(),desc=new Map(raw.descriptions.map(d=>[d.classid+':'+d.instanceid,d]))
 for(const a of raw.assets){
  let x=desc.get(a.classid+':'+a.instanceid)
  if(!x)throw Error('Dados incompletos. Inventário anterior mantido.')
  let name=x.market_hash_name||x.name, tag=c=>x.tags?.find(t=>t.category===c)?.localized_tag_name
  let group=tag('Exterior')?'Skins':({Container:'Caixas',Sticker:'Adesivos soltos',Graffiti:name.startsWith('Sealed ')?'Grafites lacrados':'Grafites abertos','Music Kit':'Kits de música',Collectible:'Medalhas e moedas'})[tag('Type')]||'Outros'
  if(!groups.has(name))groups.set(name,{name,group,qty:0,market:!!x.marketable,color:'#'+(x.tags?.find(t=>t.category==='Rarity')?.color||'999999'),img:'https://community.akamai.steamstatic.com/economy/image/'+x.icon_url+'/360fx240f'})
  groups.get(name).qty+=Number(a.amount)
 }
 return [...groups.values()]
}
const fixtureMode=process.env.DB_FILE===':memory:'&&process.env.TEST_INVENTORY==='1'
if(process.env.DB_FILE===':memory:'&&process.env.MARKETS_OFFLINE==='1')put('fx',require('./tests/fixture.cjs').fx)
if(fixtureMode){
 const {inventory,quotes}=require('./tests/fixture.cjs')
 put('inventory',inventory)
 put('quotes',quotes)
}
if(!get('quotes'))put('quotes',{})
const {blocked,decodeSteam,quoteData}=require('./market.cjs')
let blockedUntil=0
async function steam(path){
 if(Date.now()<blockedUntil)throw blocked()
 const {stdout}=await exec('curl.exe',['-sSL','-w','%{http_code}','--max-time','25','https://steamcommunity.com/'+path],{encoding:'buffer',maxBuffer:32000000,windowsHide:true}).catch(()=>{throw Error('Steam indisponível. Confira a privacidade ou tente mais tarde. Dados anteriores mantidos.')})
 try{return decodeSteam(stdout)}
 catch(e){if(e.status===429)blockedUntil=Date.now()+180000;throw e}
}
async function sync(input){
 let profile=input.trim().replace(/^(?:https?:\/\/)?(?:www\.)?steamcommunity\.com\/(id|profiles)\//i,'').split(/[\/#?]/)[0]
 if(!/^[\w-]{2,64}$/.test(profile))throw Error('Use um perfil da Steam ou SteamID64.')
 const numeric=/^\d{17}$/.test(profile)
 const xml=await steam((numeric?'profiles/':'id/')+profile+'/?xml=1').catch(e=>{if(!numeric||e.status===429)throw e;return ''})
 let id=numeric?profile:xml.match(/<steamID64>(\d{17})<\/steamID64>/)?.[1]
 if(!id)throw Error('Perfil não encontrado.')
 let raw={assets:[],descriptions:[]},cursor='',total
 do{
  if(cursor)await new Promise(r=>setTimeout(r,1500))
  const path='inventory/'+id+'/730/2?l=english'
  let rawPage
  try{rawPage=await steam(path+'&count=1000'+cursor)}
  catch(e){if(e.status===429)throw e;rawPage=await steam(path+cursor)}
  let p=JSON.parse(rawPage)
  if(!p?.success||!p.assets?.length)throw Error('Inventário privado, vazio ou indisponível. Dados anteriores mantidos.')
  raw.assets.push(...p.assets);raw.descriptions.push(...p.descriptions);total=p.total_inventory_count
  cursor=p.more_items?'&start_assetid='+p.last_assetid:''
  if(raw.assets.length>total)throw Error('Contagem inconsistente.')
 }while(cursor)
 if(raw.assets.length!==total||new Set(raw.assets.map(a=>a.assetid)).size!==total)throw Error('Leitura parcial. Tente novamente.')
 return {profile,steamId:id,country:country(xml),date:today(),items:normalize(raw)}
}
function rates(){
 const fx=get('fx')
 if(!fx)return {rates:{BRL:1},updated:0,regions}
 return {rates:fx.rates,updated:fx.time_last_update_unix,regions}
}
let rateCheck=0
async function updateRates(){
 if(Date.now()-rateCheck<60000)return rates()
 const {stdout}=await exec('curl.exe',['-fsSL','--max-time','10','https://open.er-api.com/v6/latest/USD'],{windowsHide:true,encoding:'buffer'})
 const fx=JSON.parse(stdout[0]===31?require('zlib').gunzipSync(stdout):stdout)
 if(fx.base_code!=='USD'||fx.rates?.USD!==1||!(fx.rates.BRL>0)||!fx.time_last_update_unix)throw Error('Câmbio indisponível.')
 if(fx.time_last_update_unix>=rates().updated)put('fx',fx)
 else throw Error('Taxa anterior à salva.')
 rateCheck=Date.now()
 return rates()
}
let last=0,preview
async function api(route,body){
 if(route==='markets'){
  if(process.env.MARKETS_OFFLINE==='1')return fixtureMode?require('./tests/fixture.cjs').markets:markets.read()
  const [result,fx]=await Promise.all([markets.update(body.manual===true),Date.now()-rates().updated*1000>=86400000?updateRates().catch(()=>null):rates()])
  return {...result,fx,fxFailed:!fx}
 }
 if(route==='fx')return updateRates().catch(()=>{throw Error('Câmbio indisponível. Última taxa mantida.')})
 if(route==='load')return {inventory:get('inventory')||{profile:'',date:'—',items:[]},fx:rates(),markets:markets.read(),state:get('state'),quotes:get('quotes'),local:fs.readdirSync('public/img')}
 if(route==='save'){put('state',body);return {ok:true}}
 if(route==='sync'){preview={...await sync(body.profile),token:require('crypto').randomUUID()};return preview}
 if(route==='confirm'){if(!preview||preview.token!==body.token)throw Error('Consulte o inventário novamente.');let {token,...inv}=preview;put('inventory',inv);preview=null;return inv}
 if(route==='quote'){
  if(Date.now()<blockedUntil)throw blocked()
  if(Date.now()-last<1200)throw Error('Aguarde um instante antes de consultar novamente.')
  last=Date.now()
  let p=JSON.parse(await steam('market/priceoverview/?appid=730&currency=7&market_hash_name='+encodeURIComponent(body.name).replaceAll('(','%28').replaceAll(')','%29')))
  const result=quoteData(p)
  put('quotes',{...get('quotes'),[body.name]:result});return result
 }
 throw Error('Ação inválida.')
}
const server=http.createServer(async(req,res)=>{
 res.setHeader('Cache-Control','no-store')
 res.setHeader('X-Content-Type-Options','nosniff')
 if(![host,'localhost:'+port].includes(req.headers.host)||req.headers.origin&&req.headers.origin!=='http://'+req.headers.host){res.writeHead(403);return res.end()}
 let path=req.url==='/'?'/index.html':req.url
 try{
  if(path.startsWith('/api/')&&req.method==='POST'&&req.headers['content-type']==='application/json'){
   let body='';req.setEncoding('utf8')
   for await(let chunk of req){body+=chunk;if(body.length>2000000)throw Error('Arquivo muito grande.')}
   res.setHeader('Content-Type','application/json')
   return res.end(JSON.stringify(await api(path.slice(5),JSON.parse(body))))
  }
  if(!/^\/(img\/)?[\w-]+\.(html|css|js|json|png)$/.test(path)||!fs.existsSync('public'+path)){res.writeHead(404);return res.end()}
  res.setHeader('Content-Type',({html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',css:'text/css',png:'image/png',json:'application/json'})[path.split('.').pop()])
  fs.createReadStream('public'+path).pipe(res)
 }catch(e){res.writeHead(e.status===429?429:400);res.end(JSON.stringify({error:e.message}))}
})
function start(){return server.listen(port,'127.0.0.1',()=>console.log('Arsenal em http://'+host))}
if(require.main===module)start()
module.exports={api,start}
