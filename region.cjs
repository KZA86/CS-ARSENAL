const regions=require('./regions.json')
const english=new Intl.DisplayNames('en',{type:'region'})
const codes=new Map(Object.keys(regions).map(cc=>[english.of(cc).toLowerCase(),cc]))
for(const [name,cc] of Object.entries({'usa':'US','united states of america':'US','uk':'GB','brasil':'BR','russian federation':'RU','korea, republic of':'KR','turkey':'TR','viet nam':'VN','czech republic':'CZ','taiwan, province of china':'TW'}))codes.set(name,cc)
function country(xml){
 const location=xml.match(/<location>([\s\S]*?)<\/location>/i)?.[1].replace(/<!\[CDATA\[|\]\]>/g,'').replaceAll('&amp;','&').trim().toLowerCase()
 if(!location)return null
 const parts=location.split(/,\s*/)
 for(let i=0;i<parts.length;i++){
  let name=parts.slice(i).join(', ')
  if(codes.has(name))return codes.get(name)
 }
 return null
}
module.exports={regions,country}
