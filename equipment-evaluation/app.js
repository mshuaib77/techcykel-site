import { equipmentRules } from '/assets/evaluation.mjs'

const rules = equipmentRules()
const $ = id => document.getElementById(id)
const privatePreview = document.documentElement.hasAttribute('data-private-preview')
const photos = new Map()
const slots = ['label_photo','item_photo']
const pages = ['equipment','details','result']
const questionValues = {}
let available = false, busy = false, config = {}, previousDevice = ''
const el = (tag,value,cls) => {
  const node = document.createElement(tag)
  if (value !== undefined) node.textContent = value
  if (cls) node.className = cls
  return node
}
function reveal(node) {
  node.hidden = false
  node.focus({preventScroll:true})
  node.scrollIntoView({block:'start',behavior:'instant'})
}
function show(page) {
  $('error').hidden=true
  pages.forEach((id,i)=>{
    $(id).hidden=id!==page
    const step=document.querySelectorAll('.progress li')[i]
    step.classList.toggle('passed',i<pages.indexOf(page))
    if (page===id) step.setAttribute('aria-current','step')
    else step.removeAttribute('aria-current')
  })
  $(page).querySelector('h1').focus({preventScroll:true})
  window.scrollTo({top:0,behavior:'instant'})
}
function error(message){ $('error').textContent=message;reveal($('error')) }
function sync(){
  $('identify').disabled=!available||busy||[...photos.values()].some(s=>s.pending)
  $('permission').hidden=!config.vision||!photos.size
}
function status(message=''){
  busy=!!message
  document.querySelectorAll('fieldset').forEach(field=>field.disabled=busy)
  $('busy').hidden=!busy
  if(busy){
    $('error').hidden=true
    $('busy').querySelector('span').textContent=message
    $('busy').scrollIntoView({block:'nearest'})
  }
  sync()
}
function showSample(note) {
  document.querySelector('.progress').hidden = true
  $('equipment').hidden = true
  $('preview-note').textContent = note
  $('beta-preview').hidden = false
}
async function start() {
  try {
    if(privatePreview) config={mode:'reference',vision:false,gate:false,ready:true}
    else {
      const res=await fetch('/evaluate',{cache:'no-store',signal:AbortSignal.timeout(10000)})
      if(!res.ok) throw new Error()
      config=await res.json()
    }
    if(!config.ready) return showSample('Submissions are in private testing. Here’s an example using completed sales.')
    $('gate').hidden=!config.gate
    $('code').required=!!config.gate
    $('privacy').textContent=config.vision?
      'With your permission, we send device text and resized photos to n8n and OpenAI for identification.':
      'Photos stay on this device. The label reader looks for printed model text. Only reviewed sales can generate a price.'
    available=true
    sync()
  } catch {
    showSample('The evaluator is temporarily unavailable. You can still view a sample below or reload to try again.')
  }
}
function selectOptions(target, options){
  target.replaceChildren(...Object.entries(options).sort(([a],[b])=>a==='unknown'?-1:b==='unknown'?1:0).map(([value,label])=>new Option(label,value)))
}
selectOptions($('category'),Object.fromEntries(rules.types.map(t=>[t,t])))
function questions(reset=false){
  if (reset) for(const key of Object.keys(questionValues))delete questionValues[key]
  const current=rules.keysFor($('name').value,$('category').value)
  const drawn=Array.from($('questions').querySelectorAll('select'),s=>s.name)
  if(!reset&&drawn.join()===current.join())return
  $('questions').replaceChildren(...current.map(key=>{
    const wrap=el('div')
    const [label,options]=rules.fields[key]
    const lbl=el('label',label)
    const control=el('select')
    control.id='q-'+key;control.name=key;lbl.htmlFor=control.id
    selectOptions(control,options)
    control.value=questionValues[key] || 'unknown'
    control.addEventListener('change',()=>{questionValues[key]=control.value})
    wrap.append(lbl,control)
    return wrap
  }))
}
function changeName(){
  $('category').value=rules.classify($('name').value)
  $('confirmed').checked=false
  $('identity-hint').replaceChildren(el('p','Check the updated name, equipment type and condition.'))
  const changed=previousDevice!==$('name').value.trim().toLowerCase()
  questions(changed)
  previousDevice=$('name').value.trim().toLowerCase()
}
$('name').addEventListener('input',changeName)
$('category').addEventListener('change',()=>{ $('confirmed').checked=false;questions(true) })
document.querySelectorAll('[data-example]').forEach(button=>button.addEventListener('click',()=>{
  $('text').value=button.dataset.example
  $('text').focus()
}))
async function shrink(file){
  if(!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('Choose a JPEG, PNG or WebP photo. For HEIC, export a JPEG first.')
  if(file.size>12*1024*1024)throw Error('This photo exceeds 12 MB. Crop to the model label or choose a smaller image.')
  let image
  try { image=await createImageBitmap(file,{imageOrientation:'from-image'}) }
  catch {throw Error('The image could not be read. Try a different photo or type the model.')}
  try {
    if(!image.width||!image.height||image.width*image.height>52000000)throw Error('Choose an image smaller than 52 megapixels.')
    const c=el('canvas')
    for(const max of [1800,1450,1100]){
      const scale=Math.min(1,max/Math.max(image.width,image.height))
      c.width=Math.max(1,Math.round(image.width*scale));c.height=Math.max(1,Math.round(image.height*scale))
      const ctx=c.getContext('2d')
      ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height)
      ctx.drawImage(image,0,0,c.width,c.height)
      const blob=await new Promise(resolve=>c.toBlob(resolve,'image/jpeg',max===1800?.88:.81))
      if(blob&&blob.size<=1000000)return blob
    }
    throw Error('This photo is too detailed. Crop it and try again.')
  }finally{image.close()}
}
function clearSlot(id){
  const existing=photos.get(id)
  if(existing?.url)URL.revokeObjectURL(existing.url)
  photos.delete(id)
  const slot=$(id).closest('.slot')
  slot.querySelector('img').hidden=true
  slot.querySelector('img').removeAttribute('src')
  slot.querySelector('svg').hidden=false
  slot.querySelector('svg').style.display=''
  slot.querySelector('small').hidden=false
  slot.querySelector('strong').textContent=id==='label_photo'?'Add label photo':'Add item photo'
  slot.querySelector('.remove').hidden=true
  $(id).value=''
  $('consent').checked=false
  sync()
}
async function setPhoto(id,file){
  if(!file||busy)return
  clearSlot(id)
  const slot=$(id).closest('.slot')
  const entry={pending:true}
  photos.set(id,entry);sync()
  $('error').hidden=true
  slot.querySelector('strong').textContent='Preparing photo…'
  try{
    const blob=await shrink(file)
    if(photos.get(id)!==entry)return
    entry.blob=blob;entry.url=URL.createObjectURL(blob);entry.pending=false
    const img=slot.querySelector('img')
    img.src=entry.url;img.hidden=false
    slot.querySelector('svg').style.display='none'
    slot.querySelector('small').hidden=true
    slot.querySelector('.remove').hidden=false
    slot.querySelector('strong').textContent='Replace photo'
    sync()
  }catch(e){
    if(photos.get(id)!==entry)return
    clearSlot(id);error(e.message)
  }
}
for(const id of slots){
  const slot=$(id).closest('.slot')
  $(id).addEventListener('change',event=>setPhoto(id,event.target.files[0]))
  slot.querySelector('.remove').addEventListener('click',()=>{
    clearSlot(id);$(id).focus()
  })
  const drop=slot.querySelector('.drop')
  drop.addEventListener('dragover',event=>{event.preventDefault();drop.classList.add('drag')})
  drop.addEventListener('dragleave',()=>drop.classList.remove('drag'))
  drop.addEventListener('drop',event=>{
    event.preventDefault();drop.classList.remove('drag')
    if(event.dataTransfer.files.length!==1)return error('Use one photo per box.')
    setPhoto(id,event.dataTransfer.files[0])
  })
}
async function readPhotos(){
  let worker,stop,timer
  const execute=async()=>{
    if(!window.Tesseract) await new Promise((resolve,reject)=>{
      const script=el('script')
      script.src='/assets/ocr/tesseract.min.js'
      script.onload=resolve;script.onerror=reject;document.head.append(script)
    })
    if(stop) return []
    const base=location.origin+'/assets/ocr/'
    worker=await window.Tesseract.createWorker('eng',1,{
      workerPath:base+'worker.min.js',corePath:base+'tesseract-core-lstm.wasm.js',langPath:base,
      gzip:false,workerBlobURL:false,cacheMethod:'none',errorHandler:()=>{}
    })
    if(stop){await worker.terminate();return []}
    await worker.setParameters({tessedit_pageseg_mode:'11'})
    const labels=[]
    for(const k of slots){
      if(!photos.has(k)||stop)continue
      const {data}=await worker.recognize(photos.get(k).blob)
      labels.push(...rules.readLabel(data.text))
    }
    return [...new Set(labels)].slice(0,2)
  }
  try {
    return await Promise.race([execute(),new Promise((_,reject)=>{timer=setTimeout(reject,30000)})])
  } catch { return [] }
  finally{clearTimeout(timer);stop=true;if(worker)await worker.terminate().catch(()=>{})}
}
async function send(payload) {
  if(privatePreview) {
    return payload.action==='identify'?rules.identify(payload):rules.evaluate(payload)
  }
  const form=new FormData()
  form.set('metadata',JSON.stringify({schema_version:'1',...payload}))
  if(payload.action==='identify'&&config.vision&&$('consent').checked){
    for(const key of slots)if(photos.has(key))form.append(key,photos.get(key).blob,key+'.jpg')
  }
  let response,data
  try{
    response=await fetch('/evaluate',{method:'POST',headers:config.gate?{'X-Tester-Code':$('code').value}:{},body:form,
      signal:AbortSignal.timeout(52000),cache:'no-store'})
    if(response.status!==429)data=await response.json()
  }catch(e){throw Error(e.name==='TimeoutError'?'The evaluation took too long. Please retry.':'Could not reach the evaluator. Check your connection and retry.')}
  if(response.status===429)throw Error('Too many requests. Wait one minute and try again.')
  if(!response.ok)throw Error(data?.message||'The evaluator could not complete this request.')
  return data
}
function displayCandidate(data){
  const {name,category,alternatives,confidence}=data.identification
  $('name').value=name
  previousDevice=name.trim().toLowerCase()
  $('category').value=category
  const block=$('identity-hint')
  block.replaceChildren(el('strong',confidence==='model_match'?'Model matched · please confirm':confidence==='uncertain'?'Needs a closer look':'Please verify this identification'))
  for(const w of data.warnings)block.append(el('p',w))
  for(const name of alternatives||[]){
    const choose=el('button','Use '+name,'option')
    choose.type='button';choose.onclick=()=>{$('name').value=name;changeName()}
    block.append(choose)
  }
  $('confirmed').checked=false
  questions(true)
  show('details')
}
$('intake').addEventListener('submit',async e=>{
  e.preventDefault()
  if(!available||busy)return
  const text=$('text').value.trim()
  if(!photos.size&&text.length<2)return error('Type a model or choose at least one photo to get started.')
  if(config.vision&&photos.size&&!$('consent').checked)return error('Confirm photo sharing or remove the images and enter the model instead.')
  status(photos.size?'Reading the equipment label…':'Checking the model…')
  try{
    const labels=photos.size&&!config.vision?await readPhotos():[]
    if(!config.vision && photos.size && !labels.length && text.length<2){
      displayCandidate(rules.identify({text:'',has_photos:true}))
      return
    }
    const result=await send({action:'identify',text,labels,has_photos:!!photos.size,consent:$('consent').checked})
    displayCandidate(result)
  }catch(e){error(e.message)}finally{status()}
})
function link(text,url) {
  const a=el('a',text)
  a.href=url
  if(url.startsWith('https://')){a.target='_blank';a.rel='noopener noreferrer'}
  return a
}
function list(items) {
  const ul=el('ul')
  for(const item of items)ul.append(el('li',item))
  return ul
}
function displayResult(data){
  const {identification:i,valuation:v,recommendation:r}=data
  const report=$('report')
  report.replaceChildren(el('h2',i.name),el('p',i.category+' · Confirmed by you','sub'))
  if(data.specifications.length)report.append(list(data.specifications))
  if(data.reference)report.append(link(...data.reference))
  const advice=el('div',undefined,'recommend')
  advice.append(el('h3',r.title),el('p',r.reason))
  report.append(advice)
  if(data.next_steps.length)report.append(list(data.next_steps))
  if(r.route==='special_handling')report.append(link('EPA battery guidance','https://www.epa.gov/recycle/frequent-questions-lithium-ion-batteries'))
  if(data.warnings.length){
    const warn=el('div',undefined,'warn')
    data.warnings.forEach(w=>warn.append(el('p',w)))
    report.append(warn)
  }
  report.append(el('h3','Value comparison · USD'))
  for(const [key,title] of Object.entries({resale:'Resale',wholesale:'Wholesale',parts:'Parts',scrap:'Scrap'})){
    const {low,high,reason,evidence}=v[key]
    const row=el('div',undefined,'row')
    const prices=el('div',undefined,'prices')
    const valid=Number.isFinite(low)&&Number.isFinite(high)&&evidence.length>=2
    prices.append(el('strong',title),el('strong',valid?'$'+low+'–$'+high:'Insufficient data',valid?'amount':'unavailable'))
    row.append(prices,el('p',reason))
    if(valid){
      const sources=el('details')
      sources.append(el('summary',evidence.length+' completed sales'))
      for(const sale of evidence)sources.append(link(sale.source+' · $'+sale.price+' · '+sale.date,sale.url))
      row.append(sources)
    }
    report.append(row)
  }
  const details=el('details')
  details.append(el('summary','Details used in this evaluation'),list(data.assumptions))
  report.append(details)
  const links=el('div',undefined,'links')
  if(!['hold','special_handling'].includes(r.route)){
    links.append(link('Find sold items on eBay','https://www.ebay.com/sch/i.html?LH_Complete=1&LH_Sold=1&_nkw='+encodeURIComponent(i.name)))
    links.append(link('Explore local pickup','/#contact'))
  }
  report.append(links)
  show('result')
}
$('review').addEventListener('submit',async e=>{
  e.preventDefault()
  if(busy)return
  const name=$('name').value.trim()
  if(name.length<2)return error('Enter the equipment name or model before continuing.')
  const condition=Object.fromEntries(new FormData($('review')))
  status('Checking condition and matching sales…')
  try {
    displayResult(await send({action:'evaluate',name,category:$('category').value,confirmed:$('confirmed').checked,condition}))
  }catch(e){error(e.message)}finally{status()}
})
$('back').onclick=()=>show('equipment')
$('edit').onclick=()=>show('details')
$('restart').onclick=()=>{
  const code=$('code').value
  $('review').reset();$('intake').reset();$('code').value=code
  slots.forEach(clearSlot)
  $('report').replaceChildren()
  $('feedback').value='';$('feedback').dispatchEvent(new Event('input'))
  document.querySelectorAll('details').forEach(d=>d.open=false)
  show('equipment')
}
$('feedback').oninput=()=>{
  $('mail').href='mailto:ejoraa.s@techcykel.com?subject=Equipment%20evaluation%20feedback&body='+encodeURIComponent($('feedback').value)
}
start()
