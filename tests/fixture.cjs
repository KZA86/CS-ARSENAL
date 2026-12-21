// Synthetic data for the in-memory browser tests.
const catalog=require('../public/catalog.json')
function thumbnail(key){
 const skin=catalog.find(x=>key.startsWith(x.name+' ('))
 if(skin)return '/img/'+skin.id+'.png'
 const shape=key==='Test case'
  ? '<rect x="12" y="24" width="96" height="52" rx="6" fill="#be843b"/><path d="M14 40H106M40 25V76M80 25V76" stroke="#573c22" stroke-width="5"/>'
  : '<path fill="#da8151" d="M50 12H70V26L80 38V82H40V38L50 26Z"/><path stroke="#432c27" stroke-width="9" d="M41 52H79"/>'
 return 'data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 90">'+shape+'</svg>')
}
const items=[],quotes={}
function quote(name,value){quotes[name]={value,date:'01/01/2020',fetchedAt:1577836800000}}
function item(name,group,value,qty=1){
 items.push({name,group,qty,market:true,color:'#999999',img:thumbnail(name)})
 quote(name,value)
}
const glock='Glock-18 | Block-18 (Field-Tested)'
item(glock,'Skins',200)
Object.assign(quotes[glock],{median_price:212,volume:128})
quote('StatTrak™ '+glock,700)
quote('Souvenir '+glock,800)
item('AK-47 | Neon Rider (Field-Tested)','Skins',1000)
item('M4A4 | Asiimov (Field-Tested)','Skins',1500)
item('P90 | Asiimov (Field-Tested)','Skins',300)
item('Test case','Caixas',100,2)
item('Test graffiti','Grafites lacrados',50,4)
const inventory={profile:'Perfil de teste',country:'BR',date:'01/01/2020',items}
// Invented USD amounts. The offline route returns them after the initial empty load.
const updated=Date.UTC(2026,5,1)
const feeds=Object.fromEntries(['steam','buff163','csfloat','skinport'].map(id=>[id,{updated,fetched:updated,values:{}}]))
function prices(key,usd){
 const samples=[usd,usd*0.91,usd*0.95,usd*1.06]
 if(key==='Glock-18 | Block-18 (Well-Worn)')samples[3]=usd*3
 Object.keys(feeds).forEach((id,i)=>{feeds[id].values[key]=[samples[i],i?'listing':'24h']})
}
for(const [name,base] of Object.entries({'Glock-18 | Block-18':1.2,'USP-S | Cortex':12,'USP-S | Printstream':80,'AWP | Hyper Beast':55,'AK-47 | The Empress':42,'Desert Eagle | Printstream':36})){
 const skin=catalog.find(x=>x.name===name)
 skin.wear.forEach((w,i)=>skin.types.forEach((type,j)=>{
  prices((type?type+' ':'')+name+' ('+w+')',base*[1,2,6][j]/(1+i*0.5))
 }))
}
const fx={base_code:'USD',time_last_update_unix:updated/1000,rates:{USD:1,BRL:5,CAD:1.4,EUR:0.9}}
module.exports={inventory,quotes,fx,markets:{feeds,failed:[]}}
