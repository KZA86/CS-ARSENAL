// Builds dist/Arsenal-windows-x64.zip from committed files plus the official Node.js. Run: node scripts/package.cjs
const fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process')
const version='v26.13.1',name=`node-${version}-win-x64`,base=`https://nodejs.org/dist/${version}/`
const files=['Arsenal.exe','server.cjs','feeds.cjs','market.cjs','region.cjs','regions.json','public','README.md','README.en.md','LICENSE','CLDR-LICENSE.txt']
const sha256=file=>require('node:crypto').hash('sha256',fs.readFileSync(file))
async function download(url){
 const r=await fetch(url)
 if(!r.ok)throw Error(url+' respondeu '+r.status)
 return Buffer.from(await r.arrayBuffer())
}
async function main(ref='HEAD'){
 process.chdir(path.join(__dirname,'..'))
 fs.mkdirSync('dist',{recursive:true})
 const node=`dist/${name}.zip`,out='dist/Arsenal-windows-x64.zip'
 const expected=(await download(base+'SHASUMS256.txt')).toString().split('\n').find(l=>l.endsWith(`  ${name}.zip`))?.split(' ')[0]
 if(!fs.existsSync(node))fs.writeFileSync(node,await download(base+name+'.zip'))
 if(!expected||sha256(node)!==expected){fs.rmSync(node);throw Error('SHA-256 do Node.js não confere. Pacote não gerado.')}
 // Windows ships bsdtar, which reads .zip; GNU tar from Git does not.
 execFileSync(process.env.SystemRoot+'/System32/tar.exe',['-xf',node,'-C','dist',name+'/node.exe',name+'/LICENSE'])
 fs.copyFileSync(`dist/${name}/LICENSE`,'dist/NODE-LICENSE.txt')
 execFileSync('git',['archive','--format=zip','--prefix=Arsenal/',`--add-file=dist/${name}/node.exe`,'--add-file=dist/NODE-LICENSE.txt','-o',out,ref,...files])
 console.log(`${out}\n${(fs.statSync(out).size/1e6).toFixed(1)} MB\nSHA-256 ${sha256(out)}`)
}
main(process.argv[2]).catch(e=>{console.error(e.message);process.exitCode=1})
