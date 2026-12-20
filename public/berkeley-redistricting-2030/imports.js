// Files are decoded into fresh plans. Never trust imported markup, source URLs or cached results.
function fileCheck(ok,message){
 if(!ok)throw new Error(message)
}
function checkLines(a){
 fileCheck(a.length===B.length&&a.every(d=>Number.isInteger(d)&&d>=1&&d<=16)&&allowedCount(countOf(a)),'Use consecutive district numbers starting at 1, with 2 to 16 districts.')
 fileCheck(B.every((b,i)=>!b.water||a[i]===b.d),'The offshore block must stay in District 2.')
 const bad=invalid(a)
 fileCheck(!bad.length,'Empty or disconnected districts: '+bad.join(', ')+'. Check your assignments.')
}
function fileOrder(ids){
 const indices=new Map(B.map((b,i)=>[b.id,i]))
 const order=ids.map(id=>indices.get(String(id).trim().padStart(15,'0')))
 fileCheck(!order.includes(undefined),'Unknown GEOID. Use full Berkeley census block IDs, without scientific notation.')
 fileCheck(new Set(order).size===order.length,'Duplicate census block ID.')
 fileCheck(order.length===B.length,'Expected '+B.length+' unique census blocks. Found '+order.length+'.')
 return order
}
function legacyPlan(data){
 fileCheck(Array.isArray(data.blocks)&&Array.isArray(data.a)&&Array.isArray(data.projects)&&Array.isArray(data.growth),'Choose a Berkeley scenario JSON export.')
 const order=fileOrder(data.blocks)
 fileCheck(data.a.length===B.length,'Missing district assignments.')
 const a=[]
 order.forEach((i,j)=>a[i]=data.a[j])
 checkLines(a)
 const at=i=>{requireValid(Number.isInteger(i)&&order[i]!==undefined);return order[i]}
 const projects=data.projects.map(p=>{
  const i=at(p.i)
  const ref=catalog.find(q=>q.i===i&&q.x===p.x&&q.y===p.y&&q.note===p.note)
  return {...(ref||{i,x:p.x,y:p.y,note:'Custom · User estimate',url:''}),name:p.name,date:p.date,n:p.n,on:p.on}
 })
 const area=(data.area||[]).map(at)
 const communities=(data.communities||[]).map(c=>({name:c.name,note:c.note,area:c.area.map(at)}))
 const plan={name:data.name,locked:(data.locked||[]).map(at),a,growth:data.growth,area,communities,projects,start:data.start||{totals:Array(countOf(a)).fill(1),legacy:true}}
 const clean=decodePlan(encodePlan(plan))
 if(!data.start)clean.start=startPoint(clean,true)
 return clean
}
function csvPlan(text,name){
 // The optional CustomBuildings field contains quoted JSON for this block.
 const lines=text.trim().split(/\r\n?|\n/).filter(s=>s.trim())
 function cells(line){
  const row=[],field=/\s*(?:"((?:[^"]|"")*)"\s*|([^,"]*))(,|$)/y
  do{
   const m=field.exec(line)
   fileCheck(m,'Invalid CSV quoting.')
   row.push(m[1]===undefined?m[2].trim():m[1].replaceAll('""','"').trim())
   if(!m[3])return row
  }while(true)
 }
 const header=cells(lines.shift()).map(s=>s.toLowerCase())
 const id=header.indexOf('geoid'),district=header.indexOf('scenariodistrict'),pop=header.indexOf('estimated2030'),selection=header.indexOf('selectedcommunity')
 fileCheck(id>=0&&district>=0,'CSV requires GEOID and ScenarioDistrict columns.')
 const rows=lines.map(cells)
 const order=fileOrder(rows.map(row=>row[id]))
 const fixed=header.indexOf('fixedblock'),locked=[]
 const a=[],area=[],counts=[],sites=[],buildings=header.indexOf('custombuildings')
 rows.forEach((row,j)=>{
  const i=order[j]
  a[i]=Number(row[district])
  if(fixed>=0){
   fileCheck(row[fixed]==='0'||(row[fixed]==='1'&&!B[i].water),'Invalid fixed block.')
   if(row[fixed]==='1')locked.push(i)
  }
  if(buildings>=0&&row[buildings]){
   const entries=JSON.parse(row[buildings])
   fileCheck(Array.isArray(entries)&&!B[i].water,'Invalid buildings for '+B[i].id)
   for(const {name,n,date,on,x,y} of entries)sites.push([-1,name,n,date,on,i,x,y])
  }
  if(pop>=0){
   fileCheck(/^\d+$/.test(row[pop])&&Number(row[pop])<=1e9,'Invalid Estimated2030 for '+B[i].id+'.')
   counts[i]=Number(row[pop])
  }
  if(selection>=0){
   fileCheck(['0','1'].includes(row[selection]),'SelectedCommunity must contain 0 or 1.')
   if(row[selection]==='1')area.push(i)
  }
 })
 checkLines(a)
 const countColumn=header.indexOf('districtcount')
 if(countColumn>=0)fileCheck(rows.every(row=>Number(row[countColumn])===countOf(a)),'District count does not match assignments.')
 const plan={name:name.replace(/\.csv$/i,'').trim().slice(0,48)||'CSV import',a,area,locked,growth:originalDistricts.map(()=>0),projects:catalog.map(p=>({...p,on:false}))}
 if(sites.length){
  const snapshot=encodePlan({...plan,start:{totals:Array(countOf(a)).fill(1)}})
  snapshot[5]=sites
  const custom=decodePlan(snapshot).projects
  fileCheck(catalog.length+custom.length<=1500,'Too many buildings.')
  for(const p of custom){
   // The exported projection already includes enabled buildings.
   if(pop>=0&&enabled(p))counts[p.i]-=p.n
   plan.projects.push(p)
  }
 }
 if(pop>=0){
  fileCheck(counts.every(n=>n>=0),'Custom building residents exceed the block estimate.')
  fileCheck(counts.some(n=>n>0)&&counts.reduce((s,n)=>s+n,0)<=1e9,'Check the projected population totals.')
  if(counts.some((n,i)=>n!==B[i].p))plan.basePops=counts
 }
 plan.start=startPoint(plan,true)
 return plan
}
function parseExport(text,name){
 text=text.replace(/^\uFEFF/,'').trim()
 if(text.startsWith('{')){
  const data=JSON.parse(text)
  return data.snapshot?decodePlan(data.snapshot):legacyPlan(data)
 }
 return csvPlan(text,name)
}
function importControl(){
 return '<button class="wide" onclick="document.getElementById(\'uploadPlan\').click()">'+icon('upload')+'Import JSON or CSV</button><input hidden id="uploadPlan" type="file" accept=".json,.csv,application/json,text/csv" onchange="importSnapshot(this.files[0]);this.value=\'\'">'
}
async function importSnapshot(file){
 if(!file)return
 incoming=null
 try{
  fileCheck(file.size<=10000000,'Choose a file under 10 MB.')
  const text=await file.text()
  const plan=parseExport(text,file.name)
  const csv=!text.trimStart().startsWith('{')
  const detail=csv?'CSV restores assignments, selections and any custom buildings. Other projects and growth are folded into the exported estimates when available. Use JSON to edit all assumptions.':'The file’s boundaries and assumptions will open as a separate scenario.'
  offerPlan(plan,detail)
 }catch(error){
  const msg=error.constructor===Error&&error.message!=='Invalid plan'?error.message:'Check that the file is an intact Berkeley scenario with connected districts.'
  modal('Cannot import file','<p>'+esc(msg)+'</p><p>Your saved scenarios are unchanged.</p>'+importControl())
 }
}
function baselineNote(){
 return P.basePops?'<p class="note">Imported CSV baseline includes prior growth and catalog housing. Custom buildings are counted separately. <button class="plain" onclick="change(()=>delete P.basePops)">Use 2020 Census instead</button></p>':''
}
