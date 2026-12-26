// Rebuilds public/items.json (agents, stickers and other items) from ByMykel CSGO-API. Run: node scripts/items.cjs
const fs=require('node:fs'),path=require('node:path')
const base='https://raw.githubusercontent.com/ByMykel/CSGO-API/main/public/api/en/'
const files={
 agents:['Agents','Agente'],
 stickers:['Stickers','Adesivo'],
 crates:['Containers','Caixa ou cápsula'],
 keychains:['Charms','Chaveiro'],
 patches:['Patches','Patch'],
 music_kits:['MusicKits','Kit de música'],
 graffiti:['Graffiti','Grafite'],
 collectibles:['Pins','Pin ou passe'],
 tools:['Tools','Utilitário']
}
const prefixes=/^(Sticker|Charm|Patch|Music Kit|Sealed Graffiti) \| /
const extras={
 agents:x=>({label:x.name.slice(0,x.name.lastIndexOf(' | ')),team:x.team.name==='Counter-Terrorist'?'CT':'TR',faction:x.name.split(' | ').pop()}),
 // The source calls plain paper stickers "Other".
 stickers:x=>({effect:x.effect==='Other'?'Paper':x.effect,org:x.team?.name,player:x.player?.name,tournament:x.tournament?.name,capsules:x.crates?.length?x.crates.map(c=>c.name):undefined}),
 crates:x=>({kind:x.type||'Outros'}),
 collectibles:x=>({kind:x.type})
}
function build(sources){
 const items=[]
 for(const [file,[category,gun]] of Object.entries(files)){
  const kits=new Map()
  for(const x of sources[file]){
   // The source leaves out the market name of the Name Tag. Other tools have no market price.
   const market=x.market_hash_name||(file==='tools'&&x.name==='Name Tag'?x.name:'')
   if(!market)continue
   const stat=file==='music_kits'&&market.startsWith('StatTrak™ '),name=stat?market.slice(10):market
   if(kits.has(name)){
    kits.get(name).types=['','StatTrak™']
    continue
   }
   const item={id:x.id,name,label:x.name.replace('StatTrak™ ','').replace(prefixes,''),gun,category,
    rarity:x.rarity?.name||'Base Grade',color:x.rarity?.color||'#b0c3d9',
    img:x.image.includes('steamstatic.com')?x.image+'/360fx240f':x.image,wear:[''],types:[stat?'StatTrak™':''],...extras[file]?.(x)}
   if(file==='music_kits')kits.set(name,item)
   items.push(item)
  }
  if(!items.some(x=>x.category===category))throw Error('Categoria vazia: '+category)
 }
 for(const k of ['id','name'])if(new Set(items.map(x=>x[k])).size!==items.length)throw Error('Repetido: '+k)
 return items
}
async function run(){
 const lists=await Promise.all(Object.keys(files).map(async file=>{
  const r=await fetch(base+file+'.json',{signal:AbortSignal.timeout(60000)})
  if(!r.ok)throw Error(file+' '+r.status)
  return [file,await r.json()]
 }))
 const items=build(Object.fromEntries(lists))
 fs.writeFileSync(path.join(__dirname,'../public/items.json'),JSON.stringify(items))
 console.log(items.length+' itens')
}
if(require.main===module)run().catch(e=>{console.error(e);process.exitCode=1})
module.exports={build}
