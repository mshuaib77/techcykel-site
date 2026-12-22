import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
const dir=new URL('../',import.meta.url)
const file=path=>readFileSync(new URL(path,dir),'utf8')
const home=file('index.html')
test('Navigation and the first homepage section both link to the evaluator',()=>{
  assert.match(home,/<nav[\s\S]+?href="\/equipment-evaluation\/"[\s\S]+?<\/nav>/)
  const hero=home.match(/<section class="hero"[\s\S]+?<\/section>/)[0]
  assert.match(hero,/class="primary-btn" href="\/equipment-evaluation\/"/)
  assert.match(hero,/href="#contact"/)
  for(const m of home.matchAll(/href="#([^"]+)"/g))assert.ok(home.includes('id="'+m[1]+'"'),m[1])
  assert.ok(existsSync(new URL('equipment-evaluation/index.html',dir)))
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

test('The original pickup form follows the service bar and retains all six services',()=>{
  const rail=home.match(/<div class="rail">[\s\S]+?<\/div>\s*<\/div>\s*<section id="contact"[^>]*>([\s\S]+?)<\/section>/)
  assert.ok(rail,'Expected the pickup section immediately after the service bar')
  const markup=rail[1]
  assert.match(markup,/<h2[^>]*>Schedule a Pickup<\/h2>/)
  assert.match(markup,/<form name="general-service-request" method="POST"/)
  assert.deepEqual([...markup.matchAll(/<(?:input|select|textarea)\b[^>]*\bname="([^"]+)"/g)].map(m=>m[1]),
    ['form-name','bot-field','full-name','email','phone','pickup-address','service','message'])
  assert.deepEqual([...markup.matchAll(/<option>([^<]+)<\/option>/g)].map(m=>m[1]),
    ['E-Waste Pickup','E-Waste Drop-Off','Mobile Data Destruction','Secure Document Destruction','IT Asset Disposal (ITAD)','Business / Bulk Electronics Pickup'])
  assert.match(markup,/<button[^>]+type="submit">Submit Request<\/button>/)
  assert.ok(!markup.includes('Open service form'))
})
test('The specialized request form ends the page without another sales panel',()=>{
  assert.doesNotMatch(home,/class="cta(-box)?"|Secure your data before retiring your devices|Common Pickup & Drop-Off Requests/)
  assert.match(home,/<form name="data-destruction-request"[\s\S]+?<\/form>\s*(?:<\/div>\s*)+<\/section>\s*<\/main>\s*<footer>/)
  for(const [,id] of home.matchAll(/<label for="([^"]+)"/g)){
    assert.ok(home.includes('id="'+id+'"'))
  }
})
