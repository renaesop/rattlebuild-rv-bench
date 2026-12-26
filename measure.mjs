import {execFileSync} from 'node:child_process'
import {existsSync, readFileSync, appendFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
const base=process.argv[2]
const expected=JSON.parse(readFileSync(new URL('./fixture.json',import.meta.url)))
const withLinker=existsSync(join(base,'main/moonbit/build.mjs'))
const kinds=withLinker?['prior','main','moon']:['prior','main']
const samples={prior:[],main:[],moon:[],edits:[]}
function launch(name,script,...args) {
  const result=execFileSync(process.execPath,[script,...args],{cwd:join(base,name),encoding:'utf8',timeout:150000})
  return JSON.parse(result.replace(/^ARCH_RESULT /,''))
}
const digest=p=>createHash('sha256').update(readFileSync(p)).digest('hex')
for(const key of ['main','prior']){
  for(const [path,hash] of Object.entries(expected[key].identity))
    assert.equal(digest(join(base,key,path)),hash,path)
}
if(withLinker){
  for(const [file,hash] of Object.entries(expected.linker))
    assert.equal(digest(join(base,'main/moonbit',file)),hash,file)
}
for(let i=0;i<7;i++){
  for(const key of i%2?[...kinds].reverse():kinds){
    const r=launch(key==='prior'?'prior':'main','bench-arch.mjs',key==='moon'?'moon':'main')
    assert.equal(r.checks,11)
    assert.deepEqual(r.values,[44988,44991,47292,44988])
    assert.deepEqual(r.outputDigests,expected[key].outputDigests)
    assert.deepEqual(r.identity,expected[key].identity)
    samples[key].push(r)
    console.log('VERIFIED',key,i+1,JSON.stringify(r))
  }
  if(withLinker){
    const r=launch('main','hot-loop.mjs')
    assert.deepEqual(r.notes.map(n=>n.changed),[0,1,65])
    for(const [j,n] of r.notes.entries()){
      assert.equal(n.coldContextVsWarm.length,10)
      assert.deepEqual(n.outputSHA,[expected.moon.outputDigests[0],expected.moon.outputDigests[j]])
    }
    samples.edits.push(r)
    console.log('PAIRS',i+1,JSON.stringify(r))
  }
}
function median(arr) {
  const v=[...arr].sort((a,b)=>a-b), mid=v.length>>1
  return (v[mid]+v[(v.length-1)>>1])/2
}
const ms=x=>+x.toFixed(4)
const table=['## Rattlebuild on '+process.arch+' / '+process.platform+' / '+process.version,
  '', '65 files, verified output. Median build time in ms.',
  '', '| Output | Cold | Warm | One change | All changed | Restored |',
  '|---|---:|---:|---:|---:|---:|']
const totals={}
for(const key of kinds){
  totals[key]=Object.fromEntries(['cold','warm','one','all','restore'].map(k=>
    [k,ms(median(samples[key].flatMap(v=>v[k])))]))
  table.push('| '+({prior:'IIFE 6ec8560',main:'IIFE 1eaae02',moon:'ESM c5810a1 with test adapter'})[key]+' | '+Object.values(totals[key]).join(' | ')+' |')
}
if(withLinker){
  table.push('','MoonBit ESM only. 70 paired builds per case, in ms.',
    '','| Changed | Fresh context | Reused context | Ratio |','|---:|---:|---:|---:|')
  for(const [j,name] of ['same','one','all'].entries()){
    const pairs=samples.edits.flatMap(v=>v.notes[j].coldContextVsWarm)
    const [fresh,reuse]=[0,1].map(k=>median(pairs.map(p=>p[k])))
    totals['moon-'+name]={pairs:pairs.length,fresh:ms(fresh),reuse:ms(reuse),speedup:+(fresh/reuse).toFixed(2)}
    table.push('| '+[0,1,65][j]+' | '+ms(fresh)+' | '+ms(reuse)+' | '+(fresh/reuse).toFixed(2)+'x |')
  }
}
console.log('MEDIANS',JSON.stringify(totals))
console.log(table.join('\n'))
if(process.env.GITHUB_STEP_SUMMARY)appendFileSync(process.env.GITHUB_STEP_SUMMARY,table.join('\n')+'\n')
