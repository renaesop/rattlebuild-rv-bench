// Only builds the 65 pinned sample sources. Outputs are verified as data.
import {frontend,frontendOptions} from './benchmark/frontend.mjs'
import {build,context} from './moonbit/build.mjs'
import assert from 'node:assert/strict'
import {performance} from 'node:perf_hooks'
import {createHash} from 'node:crypto'
const prepare=n=>({entry:'entry.js',files:frontend(n).files,...frontendOptions})
const notes=[]
const repeat=Number(process.env.PAIRS||10)
for(const [key,edit] of [['same',0],['one',1],['all',2]]){
 const requests=[prepare(0),prepare(edit)]
 const [a,b]=await Promise.all(requests.map(build))
 const changed=Object.keys(requests[0].files).filter(k=>requests[0].files[k]!==requests[1].files[k]).length
 assert.equal(changed,[0,1,65][edit])
 const rebuild=context()
 const refs=[a,b]
 const results=[]
 await rebuild(requests[0])
 for(let i=1;i<=repeat+2;i++) {
   const data=requests[i%2],vals=[]
   for(const j of i%2?[1,0]:[0,1]) {
     const operation=j===0?build:rebuild
     const st=performance.now()
     const got=await operation(data)
     vals[j]=+(performance.now()-st).toFixed(4)
     assert.deepEqual(got,refs[i%2])
   }
   if(i>2)results.push(vals)
 }
 notes.push({key,changed,coldContextVsWarm:results,outputSHA:refs.map(x=>createHash('sha256').update(JSON.stringify(x.files)).digest('hex'))})
}
console.log(JSON.stringify({arch:process.arch,node:process.version,notes}))
