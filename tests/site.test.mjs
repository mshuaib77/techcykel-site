import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
const dir=new URL('../',import.meta.url)
const file=path=>readFileSync(new URL(path,dir),'utf8')
const home=file('index.html')
test('Pickup leads the split homepage and the only evaluator link is inside the sample',()=>{
  const hero=home.split('<div class="hero split">')[1].split('id="services"')[0]
  assert.match(hero,/<h1[^>]*>Request a pickup<\/h1>[\s\S]*name="general-service-request"[\s\S]*<\/form>[\s\S]*id="evaluation"[\s\S]*Private beta[\s\S]*id="show-example"/)
  assert.equal(home.match(/href="\/equipment-evaluation\/"/g)?.length,1)
  assert.match(home,/<dialog id="example"[\s\S]*id="tester-link" href="\/equipment-evaluation\/" hidden[\s\S]*<\/dialog>/)
  assert.ok(existsSync(new URL('equipment-evaluation/index.html',dir)))
})

test('Homepage links resolve and form controls have visible labels',()=>{
  const ids=[...home.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1])
  assert.equal(ids.length,new Set(ids).size)
  for(const [,id] of home.matchAll(/href="#([^"]+)"/g))assert.ok(ids.includes(id),id)
  for(const [,path] of home.matchAll(/href="([\w-]+\.html)"/g))assert.ok(existsSync(new URL(path,dir)),path)
  for(const [tag] of home.matchAll(/<(?:input|select|textarea)\b[^>]*>/g)){
    if (tag.includes('type="hidden"')||tag.includes('name="bot-field"'))continue
    const id=tag.match(/id="([^"]+)"/)?.[1]
    assert.ok(id && home.includes('<label for="'+id+'">'),tag)
  }
})
test('Both existing Netlify forms retain routing and spam controls',()=>{
  const forms=home.match(/<form [\s\S]+?<\/form>/g)
  assert.equal(forms.length,2)
  for(const name of ['general-service-request','data-destruction-request']){
    const f=forms.find(f=>f.startsWith('<form name="'+name+'"'))
    assert.ok(f.includes('method="POST" data-netlify="true" data-netlify-honeypot="bot-field"'))
    assert.ok(f.includes('name="form-name" value="'+name+'"'))
    assert.ok(f.includes('name="bot-field"'))
  }
})
test('The Netlify source uses the stable server path and excludes private preview mode',()=>{
  assert.ok(!file('equipment-evaluation/index.html').includes('data-private-preview'))
  assert.match(file('equipment-evaluation/app.js'),/fetch\('\/evaluate',\{method:'POST'/)
  assert.match(file('netlify.toml'),/publish = "dist"/)
  for (const path of ['assets/ocr/eng.traineddata','assets/ocr/tesseract-core-lstm.wasm.js','assets/ocr/worker.min.js','assets/ocr/tesseract.min.js','assets/equipment.webp']){
    assert.ok(existsSync(new URL(path,dir)),path)
  }
})

test('Pickup form defaults to e-waste pickup and retains its six service choices',()=>{
  const markup=home.match(/<form name="general-service-request"[\s\S]*?<\/form>/)[0]
  assert.match(markup,/<form name="general-service-request" method="POST"/)
  assert.deepEqual([...markup.matchAll(/<(?:input|select|textarea)\b[^>]*\bname="([^"]+)"/g)].map(m=>m[1]),
    ['form-name','bot-field','full-name','phone','email','service','pickup-address','message'])
  assert.match(markup,/<select[^>]*name="service" required>\s*<option>E-Waste Pickup<\/option>/)
  assert.deepEqual([...markup.matchAll(/<option>([^<]+)<\/option>/g)].map(m=>m[1]),
    ['E-Waste Pickup','E-Waste Drop-Off','Mobile Data Destruction','Secure Document Destruction','IT Asset Disposal (ITAD)','Business / Bulk Electronics Pickup'])
  assert.match(markup,/<button[^>]+type="submit">Send request/)
})
test('The specialized request form ends the page without another sales panel',()=>{
  assert.doesNotMatch(home,/class="cta(-box)?"|Secure your data before retiring your devices|Common Pickup & Drop-Off Requests/)
  assert.match(home,/<form name="data-destruction-request"[\s\S]+?<\/form>\s*(?:<\/div>\s*)+<\/section>\s*<\/main>\s*<footer>/)
  for(const [,id] of home.matchAll(/<label for="([^"]+)"/g)){
    assert.ok(home.includes('id="'+id+'"'))
  }
})
