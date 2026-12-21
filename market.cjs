const limitMessage='A Steam limitou as consultas. Tente em alguns minutos.'
const blocked=()=>Object.assign(Error(limitMessage),{status:429})
function decodeSteam(buffer){
 // curl appends the final HTTP status after the body (possibly gzip).
 const status=Number(buffer.subarray(-3).toString())
 if(status===429)throw blocked()
 if(status!==200)throw Error('Steam indisponível. Confira a privacidade ou tente mais tarde. Dados anteriores mantidos.')
 const body=buffer.subarray(0,-3)
 return (body[0]===31?require('node:zlib').gunzipSync(body):body).toString()
}
function brl(value){
 if(typeof value!=='string')return null
 const digits=value.replace(/[^\d.,]/g,'')
 if(!digits)return null
 const n=Number(digits.replace(/[.,](?=\d{3}(?:[.,]|$))/g,'').replace(',','.'))
 return Number.isFinite(n)&&n>0?Math.round(n*100):null
}
function quoteData(p,now=new Date()){
 const value=brl(p?.lowest_price)
 if(!value)throw Error('Sem anúncio recente. Cotação anterior mantida.')
 const volume=String(p.volume??'').replace(/\D/g,'')
 return {value,lowest_price:value,median_price:brl(p.median_price),volume:volume?Number(volume):null,date:now.toLocaleDateString('pt-BR'),fetchedAt:now.getTime()}
}
module.exports={limitMessage,blocked,decodeSteam,quoteData}

