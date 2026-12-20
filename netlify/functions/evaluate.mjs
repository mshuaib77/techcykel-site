import { randomUUID, timingSafeEqual } from 'node:crypto'
import { equipmentRules } from '../../lib/evaluation.mjs'

export const config = {path:'/evaluate',rateLimit:{windowLimit:16,windowSize:60,aggregateBy:['ip','domain']}}
const rules = equipmentRules()
const photoFields=['label_photo','item_photo']
const error=(status,message)=>{ throw Object.assign(new Error(message),{httpStatus:status}) }
const json=(data,status=200)=>Response.json({schema_version:'1',...data},{status,headers:{
  'cache-control':'no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer'}})
function equals(a,b) {
  const x=Buffer.from(a),y=Buffer.from(b)
  return x.length===y.length&&timingSafeEqual(x,y)
}
function isImage(bytes){
  // Browser re-encodes to JPEG before submission. Check file markers and size of the frame.
  if(bytes.length<32||bytes[0]!==255||bytes[1]!==216||bytes.at(-2)!==255||bytes.at(-1)!==217)return false
  for(let pos=2;pos+9<bytes.length&&bytes[pos]===255;){
    const marker=bytes[pos+1],length=bytes.readUInt16BE(pos+2)
    if(length<2||pos+2+length>bytes.length)return false
    if([192,193,194].includes(marker)){
      const w=bytes.readUInt16BE(pos+7),h=bytes.readUInt16BE(pos+5)
      return length>=8 && w>=16&&h>=16&&w<=1800&&h<=1800
    }
    pos+=length+2
  }
  return false
}
function validWebhook(env){
  try{
    const u=new URL(env.N8N_WEBHOOK_URL)
    return u.protocol==='https:' && u.hostname.endsWith('.n8n.cloud') && !u.username&&!u.password &&
      !u.search&&!u.hash&&u.pathname.startsWith('/webhook/')&&env.N8N_WEBHOOK_SECRET?.length>=24
  }catch{return false}
}
async function parse(req,vision) {
  if(Number(req.headers.get('content-length'))>2100000)error(413,'The upload is too large. Use a smaller image.')
  let data,form
  const type=req.headers.get('content-type')||''
  if(type.startsWith('multipart/form-data')){
    try{form=await req.formData()}catch{error(400,'Check your form and photos.')}
    const keys=Array.from(form.keys())
    if(keys.some(k=>k!=='metadata'&&!photoFields.includes(k))||new Set(keys).size!==keys.length)error(400,'Use one image per photo field.')
    const raw=form.get('metadata')
    if(typeof raw!=='string'||raw.length>4096)error(400,'Missing or invalid equipment details.')
    try{data=JSON.parse(raw)}catch{error(400,'Invalid equipment details.')}
  }else if(type.split(';')[0]==='application/json'){
    const raw=await req.text()
    if(raw.length>4096)error(413,'Use a shorter description.')
    try{data=JSON.parse(raw)}catch{error(400,'Invalid JSON.')}
  }else error(415,'Use JSON or multipart form data.')
  if(data?.schema_version!=='1'||!['identify','evaluate'].includes(data.action))error(400,'Choose a supported evaluation action and version.')
  const photos=photoFields.filter(k=>form?.has(k))
  const clean=(s)=> {
    if(typeof s!=='string'||s.length>125)error(400,'Enter a short model name.')
    if(/\b(?:serial\s*(?:number|no)?|imei|s\/n|service\s*tag)\s*[:#=-]?\s*[\w-]{4,}/i.test(s)||/[\w.-]+@[\w.-]+\.\w+/.test(s))error(400,'Use only the make and model. Remove serial numbers and contact details.')
    return rules.clean(s)
  }
  if(data.action==='evaluate'){
    const name=clean(data.name)
    if(photos.length||!rules.types.includes(data.category)||data.confirmed!==true||name.length<2)error(400,'Confirm the item name and type before evaluating.')
    const condition={}
    for(const k of rules.keysFor(name,data.category)){
      const value=data.condition?.[k]??'unknown'
      if(typeof value!=='string'||!Object.hasOwn(rules.fields[k][1],value))error(400,'Check the condition answers.')
      condition[k]=value
    }
    return {action:'evaluate',confirmed:true,name,category:data.category,condition}
  }
  const text=clean(data.text??'')
  if(data.labels!==undefined&&(!Array.isArray(data.labels)||data.labels.length>2))error(400,'Use up to two model readings.')
  const labels=(data.labels||[]).map(clean).filter(Boolean)
  if(photos.length&&(!vision||data.consent!==true))error(400,'Photo transfer is disabled or lacks permission.')
  // In reference mode a photo that produced no usable text must return a manual correction prompt.
  if(!photos.length&&!labels.length&&text.length<2)error(400,'Enter a model or choose a readable photo.')
  const images=[]
  for(const key of photos){
    const file=form.get(key)
    if(typeof file==='string'||file.type!=='image/jpeg')error(415,'The photo must be converted to JPEG.')
    if(file.size>1000000)error(413,'Choose a smaller photo.')
    const bytes=Buffer.from(await file.arrayBuffer())
    if(!isImage(bytes))error(415,'The image is unreadable. Please choose another photo.')
    images.push({role:key,mime:'image/jpeg',base64:bytes.toString('base64')})
  }
  return {action:'identify',text,labels,images,has_photos:images.length>0||data.has_photos===true}
}
function compareToReference(body,input) {
  // The workflow can identify a model. Only reviewed sales may change the amount.
  if(input.action==='evaluate'){
    const expected=rules.evaluate(input)
    for(const key of ['resale','wholesale','parts','scrap']){
      const a=body?.valuation?.[key],b=expected.valuation[key]
      if(!a||a.low!==b.low||a.high!==b.high)error(502,'The price evidence did not match. Retry or ask TechCykel for help.')
    }
    if(body.status!=='complete'||body.identification?.name!==input.name||body.recommendation?.route!==expected.recommendation.route)
      error(502,'The workflow returned a different device or route.')
    return expected
  }
  if(body?.status!=='needs_confirmation'||!Array.isArray(body.labels)||body.labels.length>2||body.labels.some(v=>typeof v!=='string'||v.length>125))error(502,'The label reader returned an invalid result.')
  return rules.identify({...input,labels:body.labels})
}
export async function handle(request,env,send=fetch){
  const request_id=randomUUID()
  const local=env.NETLIFY_DEV==='true' && ['127.0.0.1','localhost','[::1]'].includes(new URL(request.url).hostname)
  const vision=env.EVALUATION_MODE==='n8n'
  const secret=env.BETA_ACCESS_SECRET||''
  const gate=!local||vision||!!secret
  const validMode=[undefined,'','reference','n8n'].includes(env.EVALUATION_MODE)
  const ready=validMode&&(!gate||secret.length>=12&&secret.length<=128)&&(!vision||!!validWebhook(env)&&secret!==env.N8N_WEBHOOK_SECRET)
  if(request.method==='GET')return json({ready,gate,vision,mode:vision?'n8n':'reference'})
  if(request.method!=='POST')return json({request_id,status:'error',message:'Use POST to evaluate an item.'},405)
  try {
    if(!ready)error(503,'Evaluation testing is not enabled on this deployment.')
    if(gate&&!equals(request.headers.get('X-Tester-Code')||'',secret))error(401,'Please check your private test code.')
    if(request.headers.get('sec-fetch-site')==='cross-site')error(403,'Use the form on TechCykel.')
    const input=await parse(request,vision)
    let result
    if(vision){
      const res=await send(env.N8N_WEBHOOK_URL,{method:'POST',redirect:'error',signal:AbortSignal.timeout(43500),
        headers:{'content-type':'application/json','X-Techcykel-Key':env.N8N_WEBHOOK_SECRET},
        body:JSON.stringify({schema_version:'1',request_id,...input})})
      if(!res.ok)error(502,'The evaluation service could not finish. Try again shortly.')
      const data=await res.json()
      if(data?.request_id!==request_id||data.schema_version!=='1')error(502,'Unexpected response from the evaluation service.')
      result=compareToReference(data,input)
    }else result=input.action==='identify'?rules.identify(input):rules.evaluate(input)
    return json({request_id,...result})
  } catch(e){
    const timeout=e?.name==='TimeoutError'||e?.name==='AbortError'
    return json({request_id,status:'error',message:e?.httpStatus?e.message:timeout?'This took too long. Retry with the model number.':'The evaluation service is unavailable. Please retry.'},e?.httpStatus||(timeout?504:502))
  }
}
export default request=>handle(request,process.env)
