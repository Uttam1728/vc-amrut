// Only opaque, client-encrypted packets. No key, code or reading data in URLs or logs.
type DB = { prepare(sql:string):{bind(...values:unknown[]):{
  first<T>():Promise<T|null>; run():Promise<{meta:{changes:number}}>
}}}
const oldSite="https://vachanamrut-amrutbindu.pages.dev"
const newSite="https://amrutbindu.pages.dev"
export async function onRequest({request,env}:{request:Request;env:{DB:DB}}) {
  const site=new URL(request.url).origin
  const local=site.startsWith("http://127.0.0.1:")
  const reply=(status:number, data="")=>new Response(data,{status,headers:{
    "Cache-Control":"no-store","Content-Type":"text/plain","Access-Control-Allow-Origin":oldSite,
    "X-Content-Type-Options":"nosniff"
  }})
  if(request.method==="GET" && (site===newSite||local))return reply(200,"ready")
  if(request.method!=="POST" || request.headers.get("Origin")!==site ||
     request.headers.get("content-type")!=="application/json")return reply(403)
  const length=Number(request.headers.get("content-length"))
  if(length>1800000)return reply(413)
  const input=await request.json().catch(()=>null) as {id?:string;packet?:string}|null
  if(typeof input?.id!=="string"||!/^[a-f0-9]{64}$/.test(input.id))return reply(400)
  const {id,packet}=input
  const db=env.DB, now=Date.now()
  await db.prepare("DELETE FROM reading_transfers WHERE expires <= ?").bind(now).run()
  if(site===oldSite || (local && packet)){
    if(typeof packet!=="string"||packet.length>1799800||packet.length<40||!/^[a-zA-Z0-9+/]+=*$/.test(packet))return reply(400)
    const ip=request.headers.get("cf-connecting-ip")||"local"
    const hash=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(Math.floor(now/900000)+":"+ip))
    const bucket=Array.from(new Uint8Array(hash).slice(0,12)).join(".")
    const r=await db.prepare("INSERT INTO reading_transfers SELECT ?,?,?,? WHERE (SELECT count(*) FROM reading_transfers WHERE bucket=?)<30 AND (SELECT count(*) FROM reading_transfers)<3000")
      .bind(id,packet,now+900000,bucket,bucket).run()
    return reply(r.meta.changes?201:429)
  }
  if(site!==newSite&&!local)return reply(403)
  const row=await db.prepare("DELETE FROM reading_transfers WHERE id=? AND expires>? RETURNING payload").bind(id,now).first<{payload:string}>()
  return row?reply(200,row.payload):reply(404)
}
