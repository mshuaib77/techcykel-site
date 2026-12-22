// Shared, deterministic rules. The workflow generator serializes this function for its Code node.
// Each reference price is a human-reviewed completed sale. No inferred discounts or listing prices.
export function equipmentRules() {
  const devices = [
    {re:/\ba1432\b/i, id:'a1432', name:'Apple iPad mini A1432', category:'Tablet',
     specs:['1st generation · Wi-Fi', '16, 32 or 64 GB. Check your storage before comparing prices.'],
     source:['Apple model guide','https://support.apple.com/en-us/108043']},
    {re:/\b(?:dell\s+)?power\s*connect\s*5524p\b/i,name:'Dell PowerConnect 5524P', category:'Network equipment'},
    {re:/\b(?:dell\s+)?power\s*connect\s*5524\b/i, name:'Dell PowerConnect 5524', category:'Network equipment',
     specs:['24 Gigabit Ethernet ports', 'Non-PoE model. Check the label for a trailing P.'],
     source:['Dell 5500 Series guide','https://dl.dell.com/manuals/common/powerconnect-5500-series_ug_en-us.pdf#page=34']},
    {re:/\b(?:dell\s+)?n2024\b/i,name:'Dell N2024',category:'Network equipment'},
    {re:/\b(?:dell\s+)?(?:poweredge\s*)?r720\b/i, name:'Dell PowerEdge R720',category:'Server'},
    {re:/\b(?:dell\s+)?(?:poweredge\s*)?r710\b/i, name:'Dell PowerEdge R710',category:'Server'},
    {re:/\boptiplex\s*3090\s*(?:micro|mff)\b/i,name:'Dell OptiPlex 3090 Micro',category:'Desktop'},
    {re:/\bvp239h-p\b/i,name:'ASUS VP239H-P',category:'Monitor'},
    {re:/\bthinkpad\s*w530\b/i,name:'Lenovo ThinkPad W530',category:'Laptop'},
    {re:/\byealink\s*(?:sip-)?t58a\b/i,name:'Yealink T58A',category:'Network equipment'}
  ]
  const types = ['Desktop','Laptop','Server','Monitor','Network equipment','Tablet','Phone','Storage','Printer','Other']
  const cases = [
    [/\b(ipad|tablet|kindle)\b/i,'Tablet'], [/\b(powerconnect|switch|router|wi-?fi access point|firewall|sip phone|meraki|yealink|cisco)\b/i,'Network equipment'],
    [/\b(iphone|phone|pixel|smartphone|galaxy s\w*)\b/i,'Phone'], [/\b(laptop|notebook|macbook|thinkpad|latitude|elitebook|zenbook)\b/i,'Laptop'],
    [/\b(server|poweredge|proliant)\b/i,'Server'], [/\b(monitor|display|ultrasharp)\b/i,'Monitor'],
    [/\b(desktop|optiplex|imac|thinkcentre|mini pc|workstation)\b/i,'Desktop'], [/\b(ssd|hdd|drive|storage|nas)\b/i,'Storage'],
    [/\b(printer|laserjet|copier)\b/i,'Printer']
  ]
  function clean(v) { return typeof v==='string' ? v.replace(/\s+/g,' ').trim().slice(0,125) : '' }
  function match(name) { return devices.find(d=>d.re.test(name)) }
  function classify(name) {return match(name)?.category || cases.find(([re])=>re.test(name))?.[1] || 'Other'}
  function readLabel(lines) {
    const safe=String(lines||'').split(/[\r\n]+/).map(s=>clean(s.split(/\b(?:S\/?N|serial|imei|mac(?:\s+address)?|service tag|asset tag)\b/i)[0])).filter(Boolean)
    // A model number often appears below the product family on the label.
    const joined=safe.join(' ').replace(/\bmodel(?:\s+(?:no\.?|number|name))?[\s:#.-]+/ig,' ')
    const candidates=[...new Set(devices.filter(d=>d.re.test(joined)).map(d=>d.name))]
    if(candidates.length) return candidates.slice(0,2)
    for(const line of safe){
      const model=line.match(/\b(?:model(?:\s*(?:name|number|no\.?|#))?|product name)\b[\s:.-]+([a-z0-9][a-z0-9 ._+/-]{1,48})/i)?.[1]
      if(model && /\d/.test(model) && !/^\d{10,}$/.test(model))return [clean(model)]
    }
    return []
  }
  function identify(input) {
    const typed=clean(input.text).replace(/^(dell|apple|asus|lenovo|hp)\s+\1\s+/i,'$1 ')
    const accessory=s=>/\b(?:case|box|cover|screen protector|adapter|charger|replacement|for parts|cable|stand only)\b/i.test(s)
    const observed=[...new Set((input.labels||[]).map(clean).filter(Boolean).map(s=>accessory(s)?s:match(s)?.name||s))]
    const typedMatches=devices.filter(d=>d.re.test(typed))
    const different = (a,b) => {
      if(!a||!b) return false
      if(match(a)&&match(b)) return match(a).name!==match(b).name
      const norm=x=>x.toLowerCase().replace(/[^a-z0-9]/g,'')
      return norm(a)!==norm(b)
    }
    const conflict=typedMatches.length>1||observed.some(s=>different(s,typed)||different(s,observed[0]))
    let name=typed||observed[0]||''
    if(match(name)&&!conflict&&!accessory(name))name=match(name).name
    const warnings=[]
    if(conflict)warnings.push('The inputs differ. Check the label and edit the model before continuing.')
    if(!observed.length&&input.has_photos)warnings.push('We couldn’t read a clear model. Type it below or return to take a closer photo.')
    if(!name&&!input.has_photos)warnings.push('Enter the make and model to continue.')
    if(name&&!match(name)) warnings.push('Check the full model and any suffix against the label.')
    if(accessory(name))warnings.push('Check whether this is a complete device or an accessory. Only complete units match our device sales.')
    const category=accessory(name)?'Other':classify(name)
    return {status:'needs_confirmation',identification:{name,category,confidence:conflict||!name||accessory(name)?'uncertain':match(name)?'model_match':'unverified',
      alternatives:typedMatches.length>1?typedMatches.map(d=>d.name):observed.filter(s=>different(s,name)),needs_confirmation:true},warnings}
  }
  const dataTypes=['Desktop','Laptop','Server','Network equipment','Phone','Tablet','Storage','Printer','Other']
  const fields={
    working:['Does it work?',{'unknown':'Not tested','yes':'Fully working','part':'Partly working','no':'Doesn’t work'}],
    cosmetic:['Physical condition',{unknown:'Not sure',good:'Good · minor wear',fair:'Fair · visible wear',damaged:'Damaged or cracked'}],
    lock:['Account or management lock',{unknown:'Not sure',clear:'No lock or restriction',locked:'Locked or managed'}],
    storage:['Storage capacity',{unknown:'Not sure','16':'16 GB','32':'32 GB','64':'64 GB'}],
    stand:['Stand included?',{unknown:'Not sure',yes:'Yes',no:'No'}],
    erased:['Previous data or settings',{unknown:'Not checked',pending:'Still present',clear:'Cleared or removed'}],
    components:['RAM and storage',{unknown:'Not checked',present:'Both installed',missing:'Some parts missing'}],
    battery:['Battery condition',{unknown:'Not checked',normal:'No visible damage',unsafe:'Swollen or damaged'}]
  }
  function keysFor(name,category) {
    return ['working','cosmetic',
      ...(match(name)?.id==='a1432'&&category==='Tablet'?['storage']:[]),
      ...(['Laptop','Desktop','Server'].includes(category)?['components']:[]),
      ...(category==='Monitor'?['stand']:[]),
      ...(['Laptop','Phone','Tablet'].includes(category)?['battery']:[]),
      ...(dataTypes.includes(category)&&category!=='Storage'?['lock']:[]),
      ...(dataTypes.includes(category)?['erased']:[])]
  }
  // Observed closing prices in USD. Dates are sale-closure dates, not crawl dates.
  const sales = [
    ['2026-09-08',30,'LAJP47630'],
    ['2026-04-22',38,'LADT53977'],
    ['2026-03-11',30,'LAAM50937']
  ].map(([date,price,listing])=>({type:'sold',date,price,source:'Swappa',url:'https://swappa.com/listing/view/'+listing}))
  function evaluate(input,now=Date.now()) {
    const name=clean(input.name)
    const item=match(name)
    const category=types.includes(input.category)?input.category:classify(name)
    const condition={}
    const assumptions=[]
    for(const key of keysFor(name,category)){
      const value=input.condition?.[key]
      const [label,opts]=fields[key]
      condition[key]=typeof value==='string'&&Object.hasOwn(opts,value)?value:'unknown'
      assumptions.push(label.replace(/\?$/,'')+' · '+opts[condition[key]])
    }
    const {working,cosmetic,lock,erased,battery,components,stand,storage}=condition
    const blocked=lock==='locked'||battery==='unsafe'
    const warnings=[]
    const missing=reason=>({low:null,high:null,reason,evidence:[]})
    const valuation={
      currency:'USD',
      resale:missing('No reviewed sales for this exact model and condition.'),
      wholesale:missing('A buyer quote for this quantity and condition is needed.'),
      parts:missing('We need a list of working parts and matching sales.'),
      scrap:missing('We need the weight, material grade and a current local rate.')
    }
    const precise=item&&category===item.category&&name.toLowerCase()===item.name.toLowerCase()
    const eligible=precise&&item.id==='a1432'&&storage==='16'&&working==='yes'&&cosmetic==='good'&&lock==='clear'&&!blocked
    if(item?.id==='a1432'){
      const comparable=sales.filter(s=>{const age=now-Date.parse(s.date);return age>=0&&age<=365*86400000})
      if(eligible && comparable.length>=2) {
        const amounts=comparable.map(s=>s.price)
        valuation.resale={low:Math.min(...amounts),high:Math.max(...amounts),evidence:comparable,
          reason:'Observed U.S. sale prices for working 16 GB Wi-Fi units in good condition. Small sample from the past year, before selling fees and shipping costs.'}
        warnings.push('These historical sales are a guide. Your sale price and net proceeds may differ.')
      } else if(!eligible){
        valuation.resale=missing('The reviewed sales only cover the 16 GB Wi-Fi A1432 in good working condition with no lock. Confirm the model and details for a match.')
      } else {
        valuation.resale=missing('Fewer than two matching sales remain within the past year.')
      }
    }
    const next=[]
    let route='research_first', title='Check comparable sales', reason='We don’t have enough matching evidence to rank the options by value.'
    if(battery==='unsafe'){
      route='special_handling';title='Arrange special handling';reason='A damaged battery changes how this item can be handled.'
      next.push('Stop using or charging the device. Contact a qualified battery recycler for handling instructions before moving it.')
      warnings.push('Do not ship it or put it in regular recycling.')
    }else if(lock==='locked'){
      route='hold';title='Resolve the lock first';reason='A future owner may be unable to use this item.'
      next.push('Ask the owner or organization to release it from their account or management system. Confirm the lock is gone before offering it for sale.')
    }else if(working==='unknown'){
      route='test_first';title='Test it before pricing';reason='An untested item can’t be valued like a working one.'
      next.push('Check power and basic functions if safe to do so. Note any missing accessories.')
    }else if(working==='no'||working==='part'||cosmetic==='damaged'||components==='missing'){
      route='compare_as_is';title='Compare as-is sale and recycling';reason='The reported condition limits which sales are comparable.'
      next.push('Document the fault and missing parts. Compare units with the same issues before deciding to sell for parts or recycle.')
    }else if(valuation.resale.low!==null){
      route='resale';title='Consider selling it intact';reason='Similar working units have sold. Compare the proceeds after fees and shipping with your other options.'
      next.push('Include the model, storage, condition and any app limitations in your listing.')
    }else if(working==='yes'){
      next.push('Compare completed sales for the same model, configuration and wear. Deduct fees, packing and shipping before setting a target.')
    }
    if(!blocked){
      if(category==='Network equipment')next.push('Check the port count, PoE support and management access. Verify any license can transfer.')
      if(category==='Monitor')next.push('Check for dead pixels and test the inputs.'+(stand==='no'?' Compare only monitor sales without a stand.':''))
      if(['Laptop','Desktop','Server'].includes(category))next.push('Record the CPU, memory, storage and any missing power supply.')
      if(item?.id==='a1432'&&storage==='unknown')next.push('Check capacity in Settings › General › About. A1432 alone does not establish storage.')
      if(lock==='unknown')warnings.push('Check for account, organization or firmware restrictions before resale.')
    }
    if(erased&&erased!=='clear')warnings.push('Keep the item under your control until personal data and saved settings have been cleared.')
    if(blocked)valuation.resale=missing('Resale is on hold until the reported issue is resolved.')
    if(!precise) warnings.push('The identity is based on your entry. Verify it against the device label.')
    const specifications=precise?[...(item.specs||[])]:[]
    if(precise&&item.id==='a1432'&&storage!=='unknown')specifications[1]=storage+' GB · Reported by you'
    return {status:'complete',identification:{name,category,confidence:'user_confirmed',needs_confirmation:false},
      specifications,reference:precise?item.source||null:null,condition,assumptions,
      valuation,recommendation:{route,title,reason},next_steps:next,warnings}
  }
  return {identify,evaluate,readLabel,classify,fields,keysFor,types,clean}
}
