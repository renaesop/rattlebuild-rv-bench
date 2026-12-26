// Wire the public graph linker to the public TSX fixture. This is a test adapter.
import {compiler} from './frontend.mjs'
import {newSession} from './linker.mjs'
import {parse,init} from './lexer.mjs'
import {transform} from '../index.mjs'
import {frontendOptions} from '../benchmark/frontend.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
await init()
export const context=()=>compiler(parse,newSession,(input,options)=>
  transform(input,{...options,...frontendOptions}))
export const build=input=>context()(input)
export async function emit(result,dir) {
  await mkdir(dir)
  for (const f of result.files) {
    if (!/^[a-zA-Z0-9_.-]+$/.test(f.name)) throw Error('Unexpected module path')
    await writeFile(join(dir,f.name),f.code,{flag:'wx'})
  }
  return result
}
