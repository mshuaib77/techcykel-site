import { test } from 'node:test'
import assert from 'node:assert/strict'
import { equipmentRules } from '../lib/evaluation.mjs'
const r=equipmentRules()
const asOf=Date.parse('2026-12-20T12:00:00Z')
const tablet={name:'Apple iPad mini A1432',category:'Tablet',confirmed:true,condition:{
  working:'yes',storage:'16',cosmetic:'good',battery:'normal',lock:'clear',erased:'clear'
}}
const change=(condition,now=asOf)=>r.evaluate({...tablet,condition:{...tablet.condition,...condition}},now)

test('Typed equipment retains the exact model suffix and asks for confirmation',()=>{
  for (const [text,expected] of [
    ['Dell Dell PowerEdge R720','Dell PowerEdge R720'],
    ['evaluate Dell PowerConnect 5524','Dell PowerConnect 5524'],
    ['PowerConnect 5524P','Dell PowerConnect 5524P'],
    ['Dell OptiPlex 3090 Micro','Dell OptiPlex 3090 Micro'],
    ['evaluate ASUS VP239H-P','ASUS VP239H-P'],
    ['A1432','Apple iPad mini A1432']
  ]) {
    const result=r.identify({text})
    assert.equal(result.identification.name,expected)
    assert.equal(result.status,'needs_confirmation')
  }
})
test('Local reader sends selected model text and skips serial and asset fields',()=>{
  assert.deepEqual(r.readLabel('Dell PowerConnect\nModel: 5524\nService Tag: 1234'),['Dell PowerConnect 5524'])
  assert.deepEqual(r.readLabel('Apple\nModel A1432  S/N: 5555'),['Apple iPad mini A1432'])
  assert.deepEqual(r.readLabel('Model: ZX13\nIMEI 0987654321'),['ZX13'])
  assert.deepEqual(r.readLabel('Asset Tag: A1432\nSerial 12345'),[])
  assert.deepEqual(r.readLabel('S/N 1234\nMAC address: XYZZY'),[])
})
test('Conflicting inputs allow correction without merging two devices',()=>{
  const res=r.identify({text:'Dell N2024',labels:['Dell PowerConnect 5524'],has_photos:true})
  assert.equal(res.identification.confidence,'uncertain')
  assert.deepEqual(res.identification.alternatives,['Dell PowerConnect 5524'])
  assert.equal(r.identify({text:'R710 or R720'}).identification.confidence,'uncertain')
  assert.equal(r.identify({labels:['A1432','R720']}).identification.confidence,'uncertain')
  assert.equal(r.identify({has_photos:true}).identification.name,'')
  assert.match(r.identify({has_photos:true}).warnings[0],/read a clear model/)
})
test('The confirmed 16 GB Wi-Fi iPad matches three completed sales, baseline 20 Dec 2026',()=>{
  const report=change({})
  assert.equal(report.recommendation.route,'resale')
  assert.equal(report.specifications[1],'16 GB · Reported by you')
  const {resale,wholesale,parts,scrap}=report.valuation
  assert.deepEqual([resale.low,resale.high],[30,38])
  assert.equal(resale.evidence.length,3)
  assert.ok(resale.evidence.every(e=>e.type==='sold'&&e.url.startsWith('https://swappa.com/listing/view/')))
  for(const value of [wholesale,parts,scrap]){
    assert.equal(value.low,null)
    assert.equal(value.high,null)
    assert.ok(value.reason)
  }
})
test('Unconfirmed size, incompatible condition or old sales cannot yield a price',()=>{
  for (const condition of [{storage:'32'},{storage:'unknown'},{working:'part'},{cosmetic:'fair'},{lock:'unknown'},{battery:'unsafe'}]){
    assert.equal(change(condition).valuation.resale.low,null)
  }
  for(const instant of ['2026-02-28','2026-04-01','2027-06-01','2028-02-01']){
    assert.equal(change({},Date.parse(instant)).valuation.resale.low,null)
  }
  for (const updated of [{name:'Apple iPad mini A1432 case'},{category:'Phone'},{name:'Other tablet'}]){
    assert.equal(r.evaluate({...tablet,...updated},asOf).valuation.resale.low,null)
  }
})
test('Battery or lock issues override a resale suggestion',()=>{
  assert.equal(change({battery:'unsafe',lock:'locked'}).recommendation.route,'special_handling')
  assert.equal(change({lock:'locked'}).recommendation.route,'hold')
  assert.match(change({erased:'pending'}).warnings.join(' '),/personal data/)
})
test('Questions and next steps follow the corrected type',()=>{
  const monitor=r.evaluate({name:'ASUS VP239H-P',category:'Monitor',condition:{stand:'no',working:'yes'}})
  assert.ok(!('lock' in monitor.condition))
  assert.match(monitor.next_steps.join(' '),/without a stand/)
  const dell=r.evaluate({name:'Dell PowerConnect 5524',category:'Network equipment'})
  assert.match(dell.specifications.join(' '),/24 Gigabit/)
  assert.equal(dell.recommendation.route,'test_first')
  assert.equal(dell.valuation.resale.low,null)
  assert.equal(r.evaluate({name:'Unknown',category:'Other'}).valuation.scrap.low,null)
})
test('A case for a supported tablet cannot inherit a complete tablet price',()=>{
  const result=r.identify({text:'Case for iPad mini A1432'})
  assert.equal(result.identification.confidence,'uncertain')
  assert.equal(result.identification.category,'Other')
  assert.equal(r.evaluate({...tablet,...result.identification},asOf).valuation.resale.low,null)
})
