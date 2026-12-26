// Rattlebuild application tests. Only run the fixed fixture in this checkout.
import assert from 'node:assert/strict'
import {mkdtemp,rm} from 'node:fs/promises'
import {tmpdir,cpus} from 'node:os'
import {performance} from 'node:perf_hooks'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import {frontend,frontendOptions} from './benchmark/frontend.mjs'
import {readFileSync} from 'node:fs'
const path=f=>new URL(f,import.meta.url)
const sha=s=>createHash('sha256').update(s).digest('hex')
const identity=Object.fromEntries(['index.mjs','dist/rattlebuild.wasm','benchmark/frontend.mjs'].map(f=>[f,sha(readFileSync(path(f)))]))
const {files,expected}=frontend()
assert.equal(expected,44988)
assert.equal(Object.keys(files).length,65)
const kind=process.argv[2]||'main'
assert.ok(['main','moon'].includes(kind))
const warm=Number(process.env.WARM||5)
const order=[0,0,0,...Array(warm).fill(0),1,2,0]
const data=order.map(frontend)
const cold=performance.now()
const api=await import(kind==='moon'?'./moonbit/build.mjs':'./index.mjs')
const link=kind==='moon'?api.context():null
const start=performance.now()
const timings=[],hashes=[],values=[],sizes=[]
for(let i=0;i<data.length;i++){
 const {files,expected}=data[i]
 const input=kind==='moon'?{entry:'entry.js',...frontendOptions,files}:{...frontendOptions,files,entryPoints:['entry.js'],bundle:true,write:false,format:'iife',platform:'browser',logLevel:'silent'}
 const t=performance.now()
 const r=link?await link(input):await api.build(input)
 const ms=performance.now()-(i===0?cold:t)
 timings.push(+ms.toFixed(4))
 delete globalThis.bundleResult
 if(link) {
  const dir=await mkdtemp(join(tmpdir(),'esmcheck-'))
  try {
   const dest=join(dir,'out')
   const {entry}=await api.emit(r,dest)
   assert.equal(r.files.length,65)
   assert.deepEqual(r.omitted,[])
   await import(pathToFileURL(join(dest,entry)))
   hashes.push(sha(JSON.stringify(r.files)))
   sizes.push(r.files.reduce((n,x)=>n+Buffer.byteLength(x.code),0))
  }finally{await rm(dir,{recursive:true,force:true})}
 }else{
  assert.equal(r.outputFiles.length,1)
  const code=r.outputFiles[0].text
  Function(code)()
  hashes.push(sha(code))
  sizes.push(Buffer.byteLength(code))
 }
 assert.equal(globalThis.bundleResult,expected)
 values.push(globalThis.bundleResult)
 delete globalThis.bundleResult
}
assert.equal(new Set(hashes.slice(0,-3)).size,1)
assert.equal(hashes[0],hashes.at(-1))
assert.equal(new Set(hashes).size,3)
console.log('ARCH_RESULT '+JSON.stringify({kind,platform:process.platform,arch:process.arch,node:process.version,v8:process.versions.v8,cpu:cpus()[0]?.model,identity,sourceCount:65,inputBytes:Buffer.byteLength(Object.values(files).join('')),outputBytes:sizes[0],unit:'ms',cold:timings[0],load:+(start-cold).toFixed(4),warm:timings.slice(3,-3),one:timings.at(-3),all:timings.at(-2),restore:timings.at(-1),values:values.slice(-4),checks:values.length,outputDigests:hashes.slice(-4)}))
