import { quoteKey, type Item, type List } from "./store"
type Entries = Record<string,string>
const allowed=/^(saved|lists|favVachs|theme|glass|textSize|book|activeBook|ygLast|lastTopic|last:(vach|sv|sd|bv)|sideFolded|read:[\s\S]+|niyam:done:\d{4}-\d\d-\d\d)$/
export const snapshot=(): Entries => Object.fromEntries(Object.keys(localStorage)
  .filter(k=>allowed.test(k)).map(k=>[k,localStorage.getItem(k)!]))
export function summary(data: Entries){
  const count=(key:string)=>JSON.parse(data[key]||"[]").length
  return [count("saved")+count("favVachs"),count("lists"),Object.keys(data).filter(k=>k.startsWith("read:")).length,
    Object.keys(data).filter(k=>k.startsWith("niyam:done:")).length]
}
function check(ok: unknown): asserts ok {if(!ok)throw Error("invalid transfer")}
function items(items:Item[]){
  check(Array.isArray(items))
  for(const i of items)check(typeof i.topic==="string"&&typeof i.sub==="string"&&typeof i.quote.text==="string"&&
    typeof i.quote.vach==="string"&&(i.quote.shlok===undefined||typeof i.quote.shlok==="string")&&(i.quote.ink===undefined||(Array.isArray(i.quote.ink)&&i.quote.ink.length===2&&i.quote.ink.every(Number.isFinite)))&&Number.isInteger(i.quote.vachno)&&Number.isInteger(i.quote.no))
  return items
}
export function merge(from:Entries,into:Entries){
  const out:Entries={...into}
  function combine(a:Item[],b:Item[]){
    const seen=new Set<string>()
    return [...items(a),...items(b)].filter(i=>{
      const id=quoteKey(i.quote)
      if(seen.has(id))return false
      seen.add(id);return true
    })
  }
  for(const [k,v] of Object.entries(from)){
    check(allowed.test(k)&&typeof v==="string")
    if(k==="saved")out[k]=JSON.stringify(combine(JSON.parse(into[k]||"[]"),JSON.parse(v)))
    else if(k==="favVachs"){
      const fav=[...JSON.parse(into[k]||"[]"),...JSON.parse(v)]
      check(fav.every(Number.isInteger));out[k]=JSON.stringify([...new Set(fav)])
    }else if(k==="lists"){
      const lists=new Map<string,List>()
      for(const l of [...JSON.parse(into[k]||"[]"),...JSON.parse(v)] as List[]){
        check(typeof l.name==="string")
        lists.set(l.name,{name:l.name,items:combine(lists.get(l.name)?.items||[],l.items)})
      }
      out[k]=JSON.stringify([...lists.values()])
    }else if(k.startsWith("read:")){
      check(/^\d{1,10}$/.test(v));out[k]=String(Math.max(Number(into[k]||0),Number(v)))
    }else{
      if(k==="textSize")check(/^[0-4]$/.test(v))
      if(k.startsWith("niyam:"))check(v==="1")
      out[k]=into[k]??v
    }
  }
  return out
}
export function restore(data:Entries){
  const before=snapshot(), after=merge(data,before), written:string[]=[]
  try{
    for(const [k,v] of Object.entries(after)){
      if(v===before[k])continue
      localStorage.setItem(k,v);written.push(k)
      check(localStorage.getItem(k)===v)
    }
  }catch(e){
    for(const k of written.reverse())if(before[k]===undefined)localStorage.removeItem(k);else localStorage.setItem(k,before[k])
    throw e
  }
}
const hex=(b:Uint8Array)=>Array.from(b,n=>n.toString(16).padStart(2,"0")).join("")
async function credentials(code:string){
  check(/^[0-9a-f]{32}$/.test(code))
  const raw=Uint8Array.from(code.match(/../g)!,n=>parseInt(n,16))
  const id=hex(new Uint8Array(await crypto.subtle.digest("SHA-256",raw)))
  const key=await crypto.subtle.importKey("raw",raw,"AES-GCM",false,["encrypt","decrypt"])
  return {key,id}
}
async function post(id:string,packet?:string){
  const r=await fetch("/api/transfer",{method:"POST",headers:{"Content-Type":"application/json"},
    body:JSON.stringify({id,packet}),signal:AbortSignal.timeout(20000)})
  if(r.status===413)throw Error("large")
  check(r.ok);return r.text()
}
export async function send(data:Entries){
  const code=hex(crypto.getRandomValues(new Uint8Array(16)))
  const {id,key}=await credentials(code)
  const iv=crypto.getRandomValues(new Uint8Array(12))
  const json=JSON.stringify(data)
  const body=typeof CompressionStream==="function" && typeof DecompressionStream==="function"
    ? await new Response(new Blob([json]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer()
    : new TextEncoder().encode(json)
  if(body.byteLength>1349000)throw Error("large")
  const cipher=await crypto.subtle.encrypt({name:"AES-GCM",iv},key,body)
  const bytes=new Uint8Array(12+cipher.byteLength)
  bytes.set(iv);bytes.set(new Uint8Array(cipher),12)
  let s=""
  for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192))
  await post(id,btoa(s))
  return code
}
export async function receive(code:string){
  const {id,key}=await credentials(code)
  const packet=Uint8Array.from(atob(await post(id)),c=>c.charCodeAt(0))
  const plain=await crypto.subtle.decrypt({name:"AES-GCM",iv:packet.slice(0,12)},key,packet.slice(12))
  let json:string
  if(new Uint8Array(plain)[0]===31){
    const reader=new Blob([plain]).stream().pipeThrough(new DecompressionStream("gzip")).getReader()
    const decoder=new TextDecoder()
    json=""
    while(true){
      const part=await reader.read()
      if(part.done)break
      json+=decoder.decode(part.value,{stream:true})
      if(json.length>16000000){await reader.cancel();throw Error("large")}
    }
    json+=decoder.decode()
  }else json=new TextDecoder().decode(plain)
  return merge(JSON.parse(json),{})
}
