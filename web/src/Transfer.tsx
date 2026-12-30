import { useEffect, useRef, useState } from "react"
import { receive, restore, send, snapshot, summary } from "./lib/transfer"
const old="https://vachanamrut-amrutbindu.pages.dev", next="https://amrutbindu.pages.dev"
const url=new URL(location.href)
const mode=url.searchParams.get("move")
const source=location.origin===old
const installed=matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & {standalone?:boolean}).standalone
const incoming=location.origin===next&&mode==="receive"
const initial=incoming?url.hash.slice(1):""
if(incoming)history.replaceState(null,"","/?move=receive")
const skip=()=>sessionStorage.setItem("later","1")
const route=location.pathname+location.search+location.hash
export const moving=window.top===window && (incoming || (source && (mode==="start" ||
  (!sessionStorage.getItem("later") && navigator.onLine && !location.pathname.startsWith("/admin")))))
function continuation(path:string){
  const u=new URL(path, next)
  if(u.origin!==next||!["/","/yogi-gita"].includes(u.pathname))return "/"
  u.searchParams.delete("move")
  return u.pathname+u.search+u.hash
}
const dest=continuation(source?route:url.searchParams.get("return")||"/")
const button="w-full min-h-12 rounded-2xl bg-saffron text-background font-semibold px-3 my-1 disabled:opacity-60"
const link="block w-full text-saffron py-3 font-semibold"
const digits=(n:number)=>n.toLocaleString("gu-IN-u-nu-gujr")
function Counts({data}:{data:Record<string,string>}){
  return <dl className="my-4 text-left">{summary(data).map((n,i)=><div key={i} className="flex justify-between border-b py-2">
    <dt>{["સાચવેલાં","વ્યક્તિગત યાદીઓ","વાંચનની નોંધો","નિયમના દિવસો"][i]}</dt><dd>{digits(n)}</dd></div>)}</dl>
}
export function Transfer(){
  const started=useRef(false)
  useEffect(()=>{
    if(initial && !started.current && document.referrer.startsWith(old+"/")){
      started.current=true
      void load(true)
    }
  },[])
  const [data]=useState(snapshot)
  const [code,setCode]=useState(initial)
  const [busy,setBusy]=useState(false)
  const [msg,setMsg]=useState("")
  const [pending,setPending]=useState<Record<string,string>>()
  const [done,setDone]=useState(false)
  const empty=source&&!installed&&!mode&&!localStorage.getItem("admin")&&!(Object.keys(data).some(k=>!["activeBook","book"].includes(k)&&data[k]!=="[]")||
    ["sv","sd","bv"].includes(localStorage.book)||localStorage.activeBook==="yg"||localStorage.getItem("reminderBooks")?.match(/vach|sv|yg|sd/))
  function later(){
    if(source)skip()
    history.replaceState(null,"",dest)
    location.reload()
  }
  useEffect(()=>{
    if(!empty)return
    const control=new AbortController()
    const slow=setTimeout(later,4500)
    fetch(next+"/api/transfer",{signal:control.signal})
      .then(async r=>{if(await r.text()!=="ready")throw Error()
        if(!control.signal.aborted)location.replace(next+dest)})
      .catch(()=>{if(!control.signal.aborted)later()})
    return ()=>{clearTimeout(slow);control.abort()}
  },[empty])
  async function start(manual:boolean){
    setBusy(true);setMsg("")
    try{
      const token=await send(snapshot())
      if(manual)setCode(token)
      else location.replace(next+"/?move=receive&return="+encodeURIComponent(dest)+"#"+token)
    }catch(e){setMsg(e instanceof Error&&e.message==="large"?"માહિતી મોટી છે. જૂની એપમાં વાંચન ચાલુ રાખો.":"માહિતી મોકલી શકાઈ નથી. ઇન્ટરનેટ તપાસી ફરી પ્રયાસ કરો.")}
    finally{setBusy(false)}
  }
  async function load(automatic=false){
    setBusy(true);setMsg("")
    try{
      const incoming=await receive(code.replace(/[\s-]/g,"").toLowerCase())
      setPending(incoming)
      if(automatic)save(incoming)
    }
    catch{setMsg("કોડ ખોટો છે, વપરાઈ ગયો છે અથવા સમય પૂરો થયો છે. ઇન્ટરનેટ તપાસો અને જરૂર પડે તો જૂની એપમાંથી નવો કોડ મેળવો.")}
    finally{setBusy(false)}
  }
  function save(entries=pending!){
    try{restore(entries);setMsg("");setDone(true)}
    catch{setMsg("જગ્યા ખાલી કરીને ફરી પ્રયાસ કરો. જૂની માહિતી સુરક્ષિત છે.")}
  }
  return <main className="fixed inset-0 overflow-y-auto bg-background text-foreground px-5 py-14">
    <div role="dialog" aria-label="અમૃત બિંદુ" className="max-w-sm mx-auto text-center leading-relaxed">
      <img className="mx-auto rounded-2xl mb-4" src="/icon-192.png" width="68" height="68" alt=""/>
      <h1 className="font-serif font-bold text-3xl mb-4">અમૃત બિંદુ</h1>
      {empty?<p>નવું સરનામું ખૂલી રહ્યું છે…</p>:source?<div>
        <h2 className="text-xl font-semibold">હવે આપણે નવા સરનામે છીએ!</h2>
        <p className="text-saffron">amrutbindu.pages.dev</p>
        <Counts data={data}/>
        {!code?<><p className="mb-4 text-sm">તમારી માહિતી સુરક્ષિત રીતે નવા સરનામે લઈ જાઓ. જૂની એપમાં પણ તે રહેશે.</p>
        <button className={button} disabled={busy} onClick={()=>start(!!installed)}>{installed?"નવી એપમાં જાઓ · કોડ મેળવો":"નવી એપમાં જાઓ"}</button>
        {!installed&&<button className={link} disabled={busy} onClick={()=>start(true)}>ઇન્સ્ટોલ કરેલી એપ માટે કોડ મેળવો</button>}</>:
        <><p>કોડ ૧૫ મિનિટ માટે છે. કોઈને આપશો નહીં.</p>
        <code className="block break-all my-3 select-all">{code}</code>
        <button className={button} onClick={async()=>{try{await navigator.clipboard.writeText(code);setMsg("કોડ કૉપી થયો")}catch{setMsg("કોડ પસંદ કરીને કૉપી કરો.")}}}>કોડ કૉપી કરો</button>
        <p className="my-3 text-sm">નવું સરનામું ફોનના બ્રાઉઝરમાં ખોલીને હોમ સ્ક્રીન પર ઉમેરો. નવી એપમાં ‘વધુ જુઓ’ → ‘જૂની એપની માહિતી લાવો’ પસંદ કરી કોડ નાખો. માહિતી તપાસ્યા પછી જ જૂની એપ દૂર કરો.</p>
        <a className={link} href={next+dest}>નવું સરનામું ખોલો ↗</a></>}
      </div>:done?<><h2 className="text-xl">માહિતી સાચવી લીધી છે ✓</h2>
        <Counts data={snapshot()}/><p className="mb-4">સૂચનાઓ માટે નવી એપના સેટિંગ્સમાં ફરી મંજૂરી આપો.</p>
        <button className={button} onClick={later}>વાંચન શરૂ કરો</button></>:pending?<><h2>જૂની એપમાંથી મળેલી માહિતી</h2><Counts data={pending}/>
        <p className="mb-4">આ તમારી જ માહિતી હોય તો ઉમેરો. અહીંની હાલની માહિતી જળવાશે.</p>
        <button className={button} onClick={()=>save()}>માહિતી ઉમેરો</button></>:<>
        <p className="mb-4">જૂની એપમાંથી તમારી માહિતી લાવો. ફક્ત તમે જાતે મેળવેલો કોડ વાપરો.</p>
        {(!initial||msg)&&<input className="w-full rounded-xl border p-3 mb-3" placeholder="કોડ નાખો" aria-label="કોડ" autoComplete="off" value={code} onChange={e=>setCode(e.target.value)}/>}
        <button disabled={!code||busy} className={button} onClick={()=>load()}>માહિતી તપાસો</button></>}
      {busy&&<p>કૃપા કરીને રાહ જુઓ…</p>}
      <p role="status" className="mt-2">{msg}</p>
      {!done&&<button disabled={busy} className={link} onClick={later}>{source?"પછીથી":"રદ કરો"}</button>}
    </div>
  </main>
}
