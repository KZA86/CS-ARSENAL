const {promisify}=require('node:util')
const exec=promisify(require('node:child_process').execFile)
const ids=['steam','buff163','csfloat','skinport']
const valid=n=>typeof n==='number'&&Number.isFinite(n)&&n>0
function parseFeed(id,rows){
 const values=Object.create(null)
 for(const [name,x] of Object.entries(rows)){
  if(!x||typeof x!=='object'||Array.isArray(x))continue
  const candidates={
   steam:[x.last_24h,x.last_7d,x.last_30d,x.last_90d],
   buff163:[x.starting_at?.price],
   csfloat:[x.starting_at?.price,x.price],
   skinport:[x.starting_at,x.suggested_price]
  }[id]
  const i=candidates.findIndex(valid)
  if(i!==-1)values[name]=[candidates[i],id==='steam'?['24h','7d','30d','90d'][i]:i?'reference':'listing']
 }
 if(!Object.keys(values).length)throw Error('Arquivo sem preços válidos')
 return values
}
async function download(id){
 if(!ids.includes(id))throw Error('Fonte inválida')
 const url='https://prices.csgotrader.app/latest/'+id+'.json'
 const {stdout}=await exec('curl.exe',['-fsSL','--max-time','45','-w','%header{last-modified}', '--output','-',url],{windowsHide:true,encoding:'buffer',maxBuffer:64*1024*1024})
 const raw=stdout.toString('latin1',Math.max(0,stdout.length-40))
 const last=raw.match(/[A-Z][a-z]{2}, \d{2} [A-Za-z]{3} \d{4} \d\d:\d\d:\d\d GMT$/)?.[0]
 const payload=last?stdout.subarray(0,-last.length):stdout
 const text=payload[0]===31?require('node:zlib').gunzipSync(payload):payload
 const values=parseFeed(id,JSON.parse(text))
 if(Object.keys(values).length<1000)throw Error('Arquivo incompleto')
 return {values,updated:Date.parse(last)||Date.now(),fetched:Date.now()}
}
function feedStore(get,put,fetchOne=download){
 let running=null
 function read(){
  const feeds={}
  for(const id of ids){
   const saved=get('market:'+id)
   if(saved)feeds[id]=saved
  }
  return {feeds,failed:get('feedFailures')||[]}
 }
 async function refresh(){
  put('feedAttempt',Date.now())
  const failed=[]
  await Promise.all(ids.map(async id=>{
   try{
    const data=await fetchOne(id)
    const previous=get('market:'+id)
    if(previous&&data.updated<previous.updated)throw Error('Versão anterior')
    put('market:'+id,data)
   }catch(e){failed.push(id);console.warn('Falha em '+id+': '+e.message)}
  }))
  put('feedFailures',failed)
  return read()
 }
 function update(manual=false){
  if(running)return running
  if(!manual&&Date.now()-(get('feedAttempt')||0)<86400000)return Promise.resolve(read())
  running=refresh().finally(()=>{running=null})
  return running
 }
 return {read,update}
}
module.exports={ids,feedStore,parseFeed,download}
