import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {handle} from '../netlify/functions/evaluate.mjs'
import {workflow} from '../workflow/generate.mjs'
const wf=JSON.parse(readFileSync(new URL('../workflow/TechCykel-Web-V1.json',import.meta.url)))
const local={NETLIFY_DEV:'true'}
const testCode='tester-'.padEnd(16,'x')
const cloud={EVALUATION_MODE:'n8n',BETA_ACCESS_SECRET:testCode,N8N_WEBHOOK_SECRET:'testing-'.padEnd(32,'z'),N8N_WEBHOOK_URL:'https://example.app.n8n.cloud/webhook/techcykel-web-v1'}
const testHeader={'X-Tester-Code':testCode}
const remote='https://example.test/evaluate'
const base='http://127.0.0.1:8888/evaluate'
const label=readFileSync(new URL('fixtures/label.jpg',import.meta.url))
const item=readFileSync(new URL('fixtures/switch.jpg',import.meta.url))
const details={action:'evaluate',confirmed:true,name:'Apple iPad mini A1432',category:'Tablet',
  condition:{working:'yes',cosmetic:'good',storage:'16',battery:'normal',lock:'clear',erased:'clear'}}
const identify={action:'identify',text:'Dell PowerConnect 5524'}
function post(data,env=local,headers={},stub,at=env===local?base:remote) {
  const multi=data instanceof FormData
  return handle(new Request(at,{method:'POST',headers:multi?headers:{'Content-Type':'application/json',...headers},
    body:multi?data:JSON.stringify({schema_version:'1',...data})}),env,stub||(()=>{throw Error('Unexpected network request')}))
}
function form(data,pictures={}){
  const f=new FormData()
  f.set('metadata',JSON.stringify({schema_version:'1',...data}))
  for(const [slot,bytes] of Object.entries(pictures)){
    f.set(slot,new Blob([bytes],{type:'image/jpeg'}),'private-original.jpg')
  }
  return f
}
function runNode(name,json,normalized){
  const code=wf.nodes.find(n=>n.name===name).parameters.jsCode
  const run=new Function('$input','$',code)
  return run({first:()=>({json})},name=>{
    assert.equal(name,'Normalize web input')
    return {first:()=>({json:normalized})}
  })[0].json
}
// Exercise exported Code nodes offline. These fixtures do not make any external calls.
function simulate(opts,readings){
  assert.equal(opts.headers['X-Techcykel-Key'],cloud.N8N_WEBHOOK_SECRET)
  assert.ok(!opts.body.includes(testCode))
  assert.ok(!opts.body.includes('private-original'))
  const payload=JSON.parse(opts.body)
  const norm=runNode('Normalize web input',{body:payload})
  if(!norm.needs_vision)return runNode('Apply reviewed rules',norm)
  const request=runNode('Build One Vision Request',norm).request_body
  assert.equal(request.store,false)
  const images=request.input[0].content.filter(c=>c.type==='input_image')
  assert.equal(images.length,readings.length)
  assert.ok(images.every(i=>i.image_url.startsWith('data:image/jpeg;base64,/9j/')))
  return runNode('Check model readings',{status:'completed',output:[{content:[{type:'output_text',text:JSON.stringify({readings})}]}]},norm)
}
test('GET is safe, remote deployments require a test code and reject misconfiguration',async()=>{
  const health=await handle(new Request(remote),cloud)
  assert.deepEqual(await health.json(),{schema_version:'1',ready:true,gate:true,vision:true,mode:'n8n'})
  assert.equal((await post(identify,{})).status,503)
  assert.equal((await post(identify,local,{},undefined,remote)).status,503)
  assert.equal((await post(identify,{BETA_ACCESS_SECRET:testCode})).status,401)
  assert.equal((await post(identify,{BETA_ACCESS_SECRET:testCode},testHeader)).status,200)
  assert.equal((await post(identify,cloud,{'X-Tester-Code':'bad'})).status,401)
  assert.equal((await post(identify,{...cloud,N8N_WEBHOOK_URL:'http://example.test/webhook'})).status,503)
  assert.equal((await post(identify,{...cloud,BETA_ACCESS_SECRET:cloud.N8N_WEBHOOK_SECRET})).status,503)
  assert.equal((await post(identify,local,{'Sec-Fetch-Site':'cross-site'})).status,403)
  assert.equal((await handle(new Request(base,{method:'DELETE'}),local)).status,405)
})
test('Text, local label, two readings and mixed entry use the same versioned contract',async()=>{
  for (const [data,name] of [
    [identify,'Dell PowerConnect 5524'],
    [{action:'identify',has_photos:true,labels:['A1432']},details.name],
    [{action:'identify',has_photos:true,labels:['A1432','Dell N2024']},details.name],
    [{...identify,has_photos:true,labels:['Dell PowerConnect 5524']},identify.text]
  ]){
    const res=await post(form(data))
    assert.equal(res.status,200)
    assert.equal(res.headers.get('cache-control'),'no-store')
    const json=await res.json()
    assert.equal(json.schema_version,'1')
    assert.equal(json.status,'needs_confirmation')
    assert.equal(json.identification.name,name)
    assert.ok(json.request_id)
  }
})
test('Reject empty requests, serial numbers, invalid answers, unsupported types and missing confirmation',async()=>{
  for(const data of [{action:'identify'},{...identify,text:'Serial: XYZABC123'},{...identify,text:'a@b.com'},{...identify,schema_version:'3'},
    {...details,confirmed:false},{...details,category:'N/A'},{...details,condition:{lock:'maybe'}}]){
    assert.equal((await post(data)).status,400)
  }
  assert.equal((await post({...identify,text:'a'.repeat(4500)})).status,413)
  assert.equal((await handle(new Request(base,{method:'POST',body:'text'}),local)).status,415)
})
test('Reject raw photos in reference mode, missing consent, extra images, oversized or invalid JPEG',async()=>{
  const p={action:'identify',consent:true}
  assert.equal((await post(form(p,{label_photo:label}))).status,400)
  assert.equal((await post(form(identify,{label_photo:label}),cloud,testHeader)).status,400)
  assert.equal((await post(form(p,{unexpected:label}),cloud,testHeader)).status,400)
  assert.equal((await post(form(p,{label_photo:Buffer.alloc(1000001)}),cloud,testHeader)).status,413)
  assert.equal((await post(form(p,{label_photo:Buffer.from('invalid')}),cloud,testHeader)).status,415)
})
test('Optional workflow stays disabled and consistent with reviewed code, with no Airtable or Telegram',()=>{
  assert.deepEqual(wf,workflow())
  assert.equal(wf.active,false)
  assert.equal(wf.nodes[0].parameters.authentication,'headerAuth')
  assert.equal(wf.nodes[0].parameters.responseData,'firstEntryJson')
  assert.ok(wf.nodes.every(n=>!n.credentials&&!/airtable|telegram/i.test(n.type)))
  assert.equal(wf.settings.saveDataSuccessExecution,'none')
})
test('Optional workflow handles one image, two conflicting images, and text with images',async()=>{
  const good={model:details.name,confidence:.97},other={model:identify.text,confidence:.95}
  for(const [text,pictures,readings,confidence] of [
    ['',{label_photo:label},[good],'model_match'],
    ['',{label_photo:label,item_photo:item},[good,other],'uncertain'],
    [identify.text,{label_photo:label},[good],'uncertain'],
    ['',{item_photo:item},[{...other,confidence:.45}],'uncertain']
  ]){
    const res=await post(form({action:'identify',consent:true,text},pictures),cloud,testHeader,async(_,o)=>Response.json(simulate(o,readings)))
    assert.equal(res.status,200)
    const json=await res.json()
    assert.equal(json.identification.confidence,confidence)
    assert.ok(!JSON.stringify(json).includes('base64'))
  }
})
test('A corrected identity is evaluated the same way locally and in the workflow',async()=>{
  for(const data of [identify,details,{...details,name:'Dell PowerEdge R710',category:'Server'}]){
    const a=await (await post(data)).json()
    const b=await (await post(form(data),cloud,testHeader,async(_,o)=>Response.json(simulate(o,[])))).json()
    assert.equal(a.status,data.action==='identify'?'needs_confirmation':'complete')
    delete a.request_id
    delete b.request_id
    assert.deepEqual(a,b)
  }
})
test('Reject invented prices, mismatched IDs, outages and timeouts without leaking errors',async()=>{
  const fake=await post(details,cloud,testHeader,async(_,o)=>{
    const body=simulate(o,[])
    body.valuation.wholesale.low=42
    return Response.json(body)
  })
  assert.equal(fake.status,502)
  assert.match((await fake.json()).message,/price evidence/)
  assert.equal((await post(details,cloud,testHeader,async()=>Response.json({request_id:'wrong',schema_version:'1'}))).status,502)
  const down=await post(identify,cloud,testHeader,async()=>{throw new Error('RAW PROVIDER ERROR')})
  assert.equal(down.status,502)
  assert.ok(!(await down.text()).includes('RAW PROVIDER ERROR'))
  assert.equal((await post(identify,cloud,testHeader,async()=>{throw new DOMException('','TimeoutError')})).status,504)
})
