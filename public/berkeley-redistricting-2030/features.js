// Shared edges form the graph. A point contact never creates adjacency.
function components(a){
 const counts=Array(countOf(a)+1).fill(0),seen=new Uint8Array(B.length)
 B.forEach((b,i)=>{
  if(b.water||seen[i])return
  const d=a[i],stack=[i];counts[d]++;seen[i]=1
  while(stack.length)for(const j of B[stack.pop()].neighbors){
   if(a[j]===d&&!seen[j]){seen[j]=1;stack.push(j)}
  }
 })
 return counts
}
function invalid(a){
 const counts=components(a)
 return districtList(countOf(a)).filter(d=>counts[d]!==1)
}
function reason(i,to){
 const from=P.a[i]
 if(from===to)return ''
 if(B[i].water)return 'The offshore block stays fixed.'
 if(!members(i).some(u=>B[u].neighbors.some(j=>P.a[j]===to)))return 'Choose a block sharing an edge with District '+to+'.'
 let next=P.a.slice();for(const j of members(i))next[j]=to
 const before=components(P.a),after=components(next)
 if(!after[from])return 'District '+from+' must retain land.'
 if(after[from]>before[from])return 'That would split District '+from+'. Move a different block first.'
 return ''
}
let noticeTimer
function notify(msg){
 const el=$('#notice');el.textContent=msg;el.hidden=false
 clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>el.hidden=true,3200)
}
function connectivity(){
 const bad=invalid(P.a)
 return bad.length?'<p class="status warning">Saved plan needs repair in D'+bad.join(', D')+'. Reconnect each part or reset lines before export.</p><button onclick="resetMap()">Reset lines</button>':'<p class="note good">All '+districts.length+' districts are contiguous.</p>'
}
const aprURL='https://data.ca.gov/dataset/housing-element-annual-progress-report-apr-data-by-jurisdiction-and-year'
function loadInventory(rows){
 return rows.map(r=>{
  let opened=r.stage===48,permit=r.stage===35
  let category=opened?'Occupancy reported':permit?'Permitted':'Approved'
  let note=category+' · '+r.reported+' · '+r.units+' units. '+(r.name==='2352 Shattuck'?'Two phases, 135 units in 2022 and 69 in 2023. ':'')+(r.dem?r.dem+' reported removals deducted. ':'')+'Default estimate uses two residents per remaining unit. '+(opened?'Readiness date from California HCD, not a verified move-in count.':'Future occupancy is a scenario assumption only.')+' See Berkeley, APR Table A2.'
  return {...r,n:2*Math.max(0,r.units-r.dem),date:opened?r.reported:permit?'2028-12':'2029-12',note,url:aprURL,on:opened}
 })
}
let query='',filter='All',metric=21,selecting=false
const category=p=>p.note.split(' · ')[0]
const matches=p=>(filter==='All'||(filter==='Included'?enabled(p):filter==='Opened'?['Occupancy reported','Opened'].includes(category(p)):filter==='Future'?['Possible','Permitted','Approved'].includes(category(p)):category(p)===filter))&&p.name.toLowerCase().includes(query.toLowerCase().trim())
function projectRows(){
 let rows=''
 P.projects.forEach((p,i)=>{
  if(!matches(p))return
  rows+='<div class="project"><input type="checkbox" aria-label="Include '+esc(p.name)+'" '+(p.on?'checked':'')+' onchange="toggle('+i+')"><button onclick="project('+i+')">'+esc(p.name)+'<small>D'+P.a[p.i]+' · '+category(p)+(p.units?' · '+p.units+' units':'')+'</small><small>'+(p.date>='2030-04'?'Excluded · ':'')+p.date+'</small></button><b>'+(enabled(p)?'+'+fmt(p.n):'—')+'</b></div>'
 })
 return rows||'<p>No matching projects.</p>'
}
function bulk(on){
 const subset=P.projects.filter(matches)
 if(!subset.length)return
 change(()=>subset.forEach(p=>p.on=on))
}
function housing(){
 const active=P.projects.filter(enabled)
 return '<div class="line"><h2>Housing growth</h2><button class="plain" onclick="place()">+ Add building</button></div>'+
 baselineNote()+stats('Included projects',active.length+' of '+P.projects.length,'Net residents','+'+fmt(active.reduce((a,p)=>a+p.n,0)))+
 '<p>Only occupancy before April 1, 2030 counts. Future dates and net residents are editable assumptions. <a href="#" onclick="sources();return false">Methods</a></p>'+
 '<input type="search" aria-label="Search projects" placeholder="Search by address or name" value="'+esc(query)+'" oninput="query=this.value;document.getElementById(\'rows\').innerHTML=projectRows()">'+
 '<select aria-label="Project filter" onchange="filter=this.value;render()">'+['All','Included','Opened','Future','Permitted','Approved','Custom'].map(t=>'<option value="'+t+'" '+(t===filter?'selected':'')+'>'+({All:'All projects',Opened:'Opened or occupancy reported',Future:'Potential openings',Approved:'Entitlement approved'}[t]||t)+'</option>').join('')+'</select>'+
 '<div class="filters"><button onclick="bulk(true)">Include filtered</button><button onclick="bulk(false)">Exclude filtered</button></div><div id="rows">'+projectRows()+'</div>'
}
const labels=['Hispanic or Latino','White alone','Black alone','American Indian / Alaska Native alone','Asian alone','Native Hawaiian / Pacific Islander alone','Other race alone','Two or more races','Age 18 and over','Housing units','Occupied housing units','Vacant housing units','Group quarters','College / university housing','Under age 18','With a disability',...ageLabels,...measures.map(m=>m[0])]
const ramp=['#fff4af','#a0d95c','#24af91','#3166a0','#321856'],noData='#d9dce1'
function value(b){if(isSurvey())return groupValue(b)[0];return metric===14?b.p-b.c[8]:b.c[metric]}
function denominator(b){if(isSurvey())return groupTotal(b);return metric>=9&&metric<=11?b.c[9]:b.p}
function breaks(){
 if(cityMode)return !isSurvey()?[.03,.06,.12,.25]:isDisability()?[1,2,3,5]:[.25,.5,1,2]
 if(metric===36)return [60,70,80,90]
 if(metric===20||metric===21||metric<15)return [20,40,60,80]
 if([23,26,27,28,31,33,34].includes(metric))return [2,5,10,20]
 if([22,24,25,29].includes(metric))return [5,10,20,35]
 return isDisability()?[8,10,12,15]:[10,20,30,40]
}
function shade(b){
 let n=denominator(b)
 if(!n)return noData
 const base=cityMode?cityTotal():n
 return base?ramp[breaks().filter(t=>100*value(b)/base>=t).length]:noData
}
function fraction(v,n){return n?(100*v/n).toFixed(1)+'%':'—'}
function people(){
 let area=new Set(P.area||[]),v=Array(districts.length+1).fill(0),n=Array(districts.length+1).fill(0),residents=0,ds=new Set()
 B.forEach((b,i)=>{
  if(area.size&&!area.has(i))return
  let d=P.a[i];ds.add(d);residents+=b.p
  if(populationView())return
  v[d]+=value(b);n[d]+=denominator(b);v[0]+=value(b);n[0]+=denominator(b)
 })
 const unit=metric>=9&&metric<=11?'units':'people'
 const header='<div class="line"><h2>Communities</h2><button class="plain" onclick="communityGuide()">Definition &amp; data</button></div><p>Map a connected area and describe what its residents share. Demographics provide context for local testimony.</p>'+
 savedCommunities()+
 '<select aria-label="Census measure" onchange="metric=+this.value;render()">'+
 [['Total population',[-1,-2]],['Households',[35,36,20,21]],['Vehicle access',[22,23,24]],['Travel to work',[25,26,27,33,28,29,30,31,32,34]],['ACS 2015–2019 · Disability by tract',[15]],['ACS 2015–2019 · Age by block group',ageLabels.map((_,i)=>16+i)],['2020 Census · Blocks',[0,1,2,3,4,5,6,7,8,10,11,12,13,14]]].map(([title,ids])=>'<optgroup label="'+title+'">'+ids.map(i=>'<option value="'+i+'" '+(metric===i?'selected':'')+'>'+(i===-1?'Population count':i===-2?'Population density':labels[i])+'</option>').join('')+'</optgroup>').join('')+'</select>'+
 (populationView()?populationControls():colorControls())+transitControls()+
 '<div class="section line"><button class="'+(selecting?'primary':'')+'" onclick="toggleSelection()">'+(selecting?'Finish selection':'Select blocks')+'</button><button '+(!area.size?'disabled':'')+' onclick="change(()=>P.area=[])">Clear</button></div>'+selectionSummary(area)
 if(populationView())return header+populationTable(area)
 if(isSurvey())return header+surveySummary(area)
 return header+'<h3 class="section">'+(area.size?area.size+' blocks in '+ds.size+' district'+(ds.size===1?'':'s'):'All Berkeley')+'</h3><small>'+fmt(residents)+' residents in 2020</small>'+
 '<table><tr><th>District</th><th>Count</th><th>Total '+unit+'</th><th>Local</th><th>City</th></tr>'+[...districts,0].filter(i=>!i||ds.has(i)).map(i=>'<tr><td>'+(i?'<i class="number" style="background:'+colors[i]+'"></i>D'+i:'Total')+'</td><td>'+fmt(v[i])+'</td><td>'+fmt(n[i])+'</td><td>'+fraction(v[i],n[i])+'</td><td>'+cityPct(v[i])+'</td></tr>').join('')+'</table><p>Counts follow edited boundaries. Housing assumptions do not change Census demographics.</p>'
}
function toggleSelection(){
 selecting=!selecting;tool='pan';placing=false;hover=-1;render()
}
function markBlock(i){
 if(i<0||B[i].water)return
 const area=new Set(P.area||[])
 const remove=members(i).every(j=>area.has(j))
 for(const j of members(i))if(remove)area.delete(j);else area.add(j)
 change(()=>P.area=[...area])
}

// The eight original districts remain the reference geography for growth.
const districtList=n=>Array.from({length:n},(_,i)=>i+1)
const countOf=a=>Math.max(...a)
const allowedCount=n=>Number.isInteger(n)&&n>=2&&n<=16
function districtDraft(plan,n,adopted=n===8){
 if(!allowedCount(n))throw Error('Choose 2 to 16 districts.')
 if(n===8&&adopted)return B.map(b=>b.d)
 const {pops}=calc(plan),a=B.map(b=>b.water?2:0)
 const graph=B.map(b=>[...new Set(b.neighbors)])
 const coords=B.map(b=>[(b.l+b.r)/2,(b.t+b.b)/2])
 const land=B.flatMap((b,i)=>b.water?[]:[i])
 const sum=ids=>ids.reduce((s,i)=>s+pops[i],0)
 const side=new Int8Array(B.length),seen=new Uint8Array(B.length)
 // Try cuts at different angles. Keep the largest connected core on each
 // side, then attach any stranded blocks by shared edges only.
 function split(ids,seats,first){
  if(seats===1){for(const i of ids)a[i]=first;return}
  const left=Math.floor(seats/2),right=seats-left,total=sum(ids)
  const goal=total*left/seats
  let best=null
  for(let step=0;step<(left===right?18:36);step++){
   const rad=step*Math.PI/18,dx=Math.cos(rad),dy=Math.sin(rad)
   const score=i=>coords[i][0]*dx+coords[i][1]*dy
   const order=ids.slice().sort((i,j)=>score(i)-score(j))
   let cut=0,mass=0
   while(cut<ids.length&&mass<goal)mass+=pops[order[cut++]]
   if(!total)cut=Math.floor(ids.length*left/seats)
   for(const offset of [-4,-1,0,1,4]){
    side.fill(-1);seen.fill(0)
    order.forEach((i,j)=>side[i]=Number(j>=cut+offset))
    const cores=[[],[]]
    for(const i of ids){
     if(seen[i])continue
     const part=[i],s=side[i];seen[i]=1
     for(const u of part)for(const v of graph[u]){
      if(!seen[v]&&side[v]===s){seen[v]=1;part.push(v)}
     }
     if(part.length>cores[s].length)cores[s]=part
    }
    if(!cores[0].length||!cores[1].length)continue
    for(const i of ids)side[i]=2
    cores.forEach((group,s)=>group.forEach(i=>side[i]=s))
    const queue=cores[0].concat(cores[1])
    for(const i of queue)for(const j of graph[i])if(side[j]===2){
     side[j]=side[i];cores[side[i]].push(j);queue.push(j)
    }
    if(cores[0].length<left||cores[1].length<right)continue
    let boundary=0
    for(const i of cores[0])for(const j of graph[i])if(side[j]===1)boundary++
    const error=Math.abs(sum(cores[0])-goal)/Math.max(1,total/seats)
    const cost=error+0.018*boundary/Math.sqrt(ids.length)
    if(!best||cost<best.cost)best={cores,cost}
   }
  }
  if(!best)throw Error('No connected split found. Try another count.')
  split(best.cores[0],left,first);split(best.cores[1],right,first+left)
 }
 split(land,n,1)
 if(countOf(a)!==n||invalid(a).length)throw Error('Could not create connected districts.')
 return a
}
function countDialog(){
 const n=districts.length
 modal('Number of districts',`<form id="countForm">
 <p>Create a separate scenario from <b>${esc(P.name)}</b>. Your current map stays saved.</p>
 <label>Districts<select name="count" onchange="countPreview(+this.value)">
 ${districtList(16).slice(1).map(d=>'<option '+(d===n?'selected':'')+' value="'+d+'">'+d+(d===8?' · Berkeley today':'')+'</option>').join('')}</select></label>
 <div id="countPreview"></div>
 <p>New drafts use whole blocks to create connected districts with similar populations. Review the balance and community splits before using a draft.</p>
 <p>A new map clears fixed blocks. Housing, growth and community selections carry over. Growth rates still follow the eight original districts.</p>
 <button class="primary wide">Create scenario</button></form>`)
 countPreview(n)
 $('#countForm').onsubmit=e=>{
  e.preventDefault()
  const data=new FormData(e.currentTarget),count=+data.get('count')
  const draft=clone(P);draft.locked=[]
  try{draft.a=districtDraft(P,count,count===8&&data.has('adopted'))}catch(err){$('#countPreview').textContent=err.message;return}
  draft.name=(count===8&&data.has('adopted')?'2022 lines':count+' districts')+' · '+P.name.replace(/^(?:2022 lines|\d+ districts) · /,'').slice(0,32)
  draft.start=startPoint(draft)
  plans.push(draft);panel=0;choose(plans.length-1);$('#content').scrollTop=0
 }
}
function countPreview(n){
 const {sum}=calc(P)
 $('#countPreview').innerHTML=stats('2030 population',fmt(sum),'Ideal per district',fmt(Math.round(sum/n)))+
 (n===8?'<label>Use Berkeley’s adopted 2022 boundaries<input type="checkbox" name="adopted" checked></label><small>Uncheck to generate a new eight-district draft.</small>':'')
}
function labelCenter(d){
 let x=0,y=0,w=0
 B.forEach((b,i)=>{
  if(P.a[i]!==d||b.water)return
  const area=Math.min(b.land||1,90000)
  x+=(b.l+b.r)*area/2;y+=(b.t+b.b)*area/2;w+=area
 })
 return [x/w,y/w]
}

// Painting follows the 2020 block IDs, independent of historical survey layers.
let paintSize=15
const paintAreas=new Map()
function paintingArea(){return tool==='paint'&&!selecting&&!placing&&paintSize!==15}
function paintControls(){
 const choices=[[15,'Block'],[12,'Block group'],[11,'Tract']]
 return `<div class="paintControls">
 <select aria-label="Destination district" style="border-color:${colors[target]}" onchange="mode('paint',+this.value)">
 ${districts.map(d=>'<option value="'+d+'" '+(d===target?'selected':'')+'>D'+d+'</option>').join('')}</select>
 <select aria-label="Paint by" title="2020 Census geography" onchange="paintSize=+this.value;mode('paint')">
 ${choices.map(([size,name])=>'<option value="'+size+'" '+(size===paintSize?'selected':'')+'>'+name+'</option>').join('')}</select>
 <button class="plain" onclick="mode('pan')">Done</button></div>`
}
function paintGeography(){
 if(paintAreas.has(paintSize))return paintAreas.get(paintSize)
 const groups=new Map(),byBlock=[],lines=new Path2D()
 B.forEach((b,i)=>{
  if(b.water)return
  const id=b.id.slice(0,paintSize)
  if(!groups.has(id))groups.set(id,{id,blocks:[],outline:new Path2D()})
  byBlock[i]=groups.get(id)
  byBlock[i].blocks.push(i)
 })
 for(const [a,b,i,j] of edges){
  const u=byBlock[i],v=byBlock[j]
  if(u===v)continue
  for(const line of [lines,u?.outline,v?.outline])if(line){line.moveTo(...a);line.lineTo(...b)}
 }
 const result={groups,byBlock,lines}
 paintAreas.set(paintSize,result)
 return result
}
function areaMove(i,to){
 const area=paintGeography().byBlock[i]
 if(!area)return {error:'The offshore block stays fixed.'}
 const moving=area.blocks.filter(j=>P.a[j]!==to)
 if(!moving.length)return {area,moving}
 const next=P.a.slice(),sources=new Set()
 for(const j of moving){sources.add(P.a[j]);next[j]=to}
 // Test the final assignment, since intermediate single-block edits can
 // disconnect a district even when the complete transfer is valid.
 const counts=components(next)
 if(counts[to]!==1)return {area,moving,error:'The area must connect to District '+to+' along a shared edge.'}
 for(const d of sources){
  if(!counts[d])return {area,moving,error:'This would empty District '+d+'. Try a smaller brush.'}
  if(counts[d]>1)return {area,moving,error:'This would split District '+d+'. Try a smaller brush.'}
 }
 return {area,moving,next}
}
function areaTip(i){
 const {area,moving,error}=areaMove(i,target)
 if(!area)return error
 const t=area.id.slice(5,11)
 const name='Tract '+t.slice(0,4)+(t.endsWith('00')?'':'.'+t.slice(4))+(paintSize===12?' · Block group '+area.id[11]:'')
 const pops=calc(P).pops
 const count=moving.reduce((sum,j)=>sum+pops[j],0)
 return '<b>'+name+'</b> · 2020<br>'+(moving.length?moving.length+' of '+area.blocks.length+' blocks · '+fmt(count)+' residents<br>'+(error||'Move to District '+target):'Paint to keep in District '+target)
}

// Hull area ratios are invariant under the map's linear coordinate scaling.
// Use all polygon vertices, including the shoreline, and omit the offshore block.
function polygonArea(ring){
 let twice=0
 for(let i=0,j=ring.length-1;i<ring.length;j=i++){
  twice+=ring[j][0]*ring[i][1]-ring[j][1]*ring[i][0]
 }
 return Math.abs(twice)/2
}
function convexHull(points){
 const sorted=points.slice().sort((a,b)=>a[0]-b[0]||a[1]-b[1])
 function chain(sequence){
  const out=[]
  for(const p of sequence){
   while(out.length>1){
    const a=out[out.length-2],b=out[out.length-1]
    if((b[0]-a[0])*(p[1]-a[1])>(b[1]-a[1])*(p[0]-a[0]))break
    out.pop()
   }
   out.push(p)
  }
  out.pop()
  return out
 }
 return chain(sorted).concat(chain(sorted.reverse()))
}
const shapeModes={
 balanced:{label:'Balanced',loss:.02,extra:.05},
 strict:{label:'Strict',loss:0,extra:.02},
 off:{label:'Off',loss:Infinity,extra:Infinity}
}
let shapeBlocks
function blockShapes(){
 if(shapeBlocks)return shapeBlocks
 shapeBlocks=B.map(b=>({
  area:polygonArea(b.g[0])-b.g.slice(1).reduce((s,r)=>s+polygonArea(r),0),
  hull:convexHull(b.g[0]),border:new Map()
 }))
 for(const [p,q,i,j] of edges){
  const length=Math.hypot(p[0]-q[0],p[1]-q[1])
  for(const [u,v] of [[i,j],[j,i]])if(u>=0){
   const border=shapeBlocks[u].border
   border.set(v,(border.get(v)||0)+length)
  }
 }
 return shapeBlocks
}
function shapeStats(a){
 const blocks=blockShapes()
 const result=Array.from({length:countOf(a)+1},()=>({area:0,perimeter:0,points:[]}))
 a.forEach((d,i)=>{
  if(B[i].water)return
  const s=result[d],b=blocks[i]
  s.area+=b.area;s.points.push(...b.hull)
  for(const [j,len] of b.border)if(a[j]!==d)s.perimeter+=len
 })
 for(const s of result.slice(1)){
  s.hull=convexHull(s.points)
  s.ratio=s.area/polygonArea(s.hull)
  s.rough=s.perimeter/Math.sqrt(s.area)
 }
 return result
}
function shapeGuard(a,mode){
 const {loss,extra}=shapeModes[mode],blocks=blockShapes()
 const start=shapeStats(a),current=start.slice()
 function test(patch,from,to){
  // Reject against the initial map, so many small moves cannot compound the limit.
  const change=patch.reduce((sum,i)=>sum+blocks[i].area,0)
  const updated=[]
  for(const d of [from,to]){
   const prev=current[d],base=start[d],adding=d===to
   const area=prev.area+(adding?change:-change)
   let perimeter=prev.perimeter
   for(const i of patch)for(const [j,len] of blocks[i].border){
    if(!patch.includes(j))perimeter+=(adding?1:-1)*(a[j]===d?-len:len)
   }
   const rough=perimeter/Math.sqrt(area)
   if(area<=0||rough>base.rough*(1+extra)+1e-9)return null
   let hull=prev.hull
   if(adding)hull=convexHull(hull.concat(...patch.map(i=>blocks[i].hull)))
   else if(patch.some(i=>blocks[i].hull.some(p=>hull.includes(p)))){
    const points=[]
    for(let i=0;i<a.length;i++)if(a[i]===d&&!B[i].water&&!patch.includes(i))points.push(...blocks[i].hull)
    hull=convexHull(points)
   }
   const ratio=area/polygonArea(hull)
   if(ratio<base.ratio-loss-1e-9)return null
   updated.push({area,perimeter,rough,hull,ratio})
  }
  return updated
 }
 return {test,commit(from,to,updated){[current[from],current[to]]=updated}}
}

// Only manually painted blocks are fixed. Never rewrite the source plan.
function balancedDraft(plan,mode='balanced'){
 const draft=clone(plan),a=draft.a,locked=new Set(plan.locked||[])
 const {pops,totals,ideal}=calc(plan)
 const neighbors=B.map(b=>[...new Set(b.neighbors)])
 const guard=mode==='off'?null:shapeGuard(a,mode)
 const movable=B.map((b,i)=>!b.water&&!locked.has(i))
 const visited=new Int32Array(a.length)
 let stamp=0
 // The donor is connected before each move. After removing a connected
 // patch, every remaining piece must touch the patch's former boundary.
 function canRemove(patch,from){
  const boundary=new Set()
  for(const i of patch)for(const j of neighbors[i])if(a[j]===from&&!patch.includes(j))boundary.add(j)
  if(!boundary.size)return false
  const queue=[boundary.values().next().value]
  stamp++
  for(const i of patch)visited[i]=stamp
  visited[queue[0]]=stamp
  for(const i of queue){
   boundary.delete(i)
   if(!boundary.size)return true
   for(const j of neighbors[i])if(a[j]===from&&visited[j]!==stamp){visited[j]=stamp;queue.push(j)}
  }
  return false
 }
 // A transfer of m from A to B reduces squared population error exactly
 // when m is smaller than the population gap. Prefer short, shared borders.
 for(let step=0;step<400;step++){
  let best=null
  function consider(patch,from,to,mass){
   const gain=mass*(totals[from]-totals[to]-mass)
   if(gain<=0||gain*2<=(best?.score||0))return
   let lost=0,gained=0
   for(const i of patch)for(const j of neighbors[i]){
    if(patch.includes(j))continue
    if(a[j]===from)lost++
    if(a[j]===to)gained++
   }
   const score=gain*(1+gained)/(1+lost+gained)/patch.length
   if(score<=(best?.score||0)||!canRemove(patch,from))return
   const shapes=guard?.test(patch,from,to)
   if(guard&&!shapes)return
   best={patch,from,to,mass,score,shapes}
  }
  for(let i=0;i<a.length;i++){
   if(!movable[i])continue
   const from=a[i]
   for(const to of new Set(neighbors[i].map(j=>a[j]))){
    if(from===to||totals[from]<=totals[to]+pops[i])continue
    consider([i],from,to,pops[i])
    for(const j of neighbors[i])if(movable[j]&&a[j]===from){
     consider([i,j],from,to,pops[i]+pops[j])
    }
   }
  }
  if(!best)break
  const {patch,from,to,mass}=best
  guard?.commit(from,to,best.shapes)
  for(const i of patch)a[i]=to
  totals[from]-=mass;totals[to]+=mass
  if(totals.slice(1).every(v=>Math.abs(v-ideal)<1))break
 }
 if(invalid(a).length||countOf(a)!==countOf(plan.a)||[...locked].some(i=>a[i]!==plan.a[i]))throw Error('Could not preserve all district constraints.')
 if(guard){
  const before=shapeStats(plan.a),after=shapeStats(a),limit=shapeModes[mode]
  if(after.slice(1).some((s,i)=>!(s.ratio>=before[i+1].ratio-limit.loss-1e-8&&s.rough<=before[i+1].rough*(1+limit.extra)+1e-8))){
   throw Error('Could not verify the district shape limits.')
  }
 }
 draft.name='Balanced · '+plan.name.replace(/^Balanced · /,'').slice(0,37)
 draft.start=startPoint(plan)
 return draft
}

function setLocks(ids,on){
 const fixed=new Set(P.locked||[])
 for(const i of ids)if(!B[i].water){if(on)fixed.add(i);else fixed.delete(i)}
 P.locked=[...fixed]
}
function drawLocks(stroke){
 if(!P.locked?.length)return
 const fixed=new Set(P.locked),border=new Path2D()
 for(const [a,b,i,j] of edges){
  if(fixed.has(i)===fixed.has(j)&&(!fixed.has(i)||P.a[i]===P.a[j]))continue
  border.moveTo(...a);border.lineTo(...b)
 }
 stroke(border,'white',4/k)
 stroke(border,'#55218a',2.4/k)
}
let pendingBalance=null
function shapeControls(mode,prior,proposed){
 const before=shapeStats(prior.a),after=shapeStats(proposed.a)
 const percent=v=>(100*v).toFixed(2)+'%'
 const summary={
  balanced:'Each district can lose up to 2 percentage points of convexity. Its boundary length relative to size can grow by at most 5%.',
  strict:'No district can lose convexity. Its boundary length relative to size can grow by at most 2%.',
  off:'No shape limits. The search still keeps painted blocks fixed and districts connected.'
 }
 const drop=Math.max(0,...districts.map(d=>before[d].ratio-after[d].ratio))
 const growth=Math.max(0,...districts.map(d=>after[d].rough/before[d].rough-1))
 return `<label for="shapeMode">Shape constraints
 <select id="shapeMode" onchange="rebalance(this.value)">
 ${Object.entries(shapeModes).map(([id,v])=>'<option value="'+id+'" '+(mode===id?'selected':'')+'>'+v.label+'</option>').join('')}
 </select></label>
 <p>${summary[mode]}</p>
 <details class="shapeReview"><summary>Largest convexity drop · ${(drop*100).toFixed(2)} points</summary>
 <p>Convexity is the share of a district’s convex hull it fills. Imagine a rubber band stretched around the district. A convex district fills 100% of the enclosed area. The coastline and city limits also affect this score.</p>
 <table><tr><th>District</th><th>Before</th><th>After</th><th>Change (pts)</th></tr>
 ${districts.map(d=>{
  const diff=(after[d].ratio-before[d].ratio)*100
  return '<tr><td>D'+d+'</td><td>'+percent(before[d].ratio)+'</td><td>'+percent(after[d].ratio)+'</td><td>'+(diff>0.005?'+':'')+(Math.abs(diff)<.005?'0.00':diff.toFixed(2))+'</td></tr>'
 }).join('')}</table>
 <p>Boundary length is divided by the square root of district area to account for size. The largest increase is ${percent(growth)}. These measures use the mapped 2020 block polygons, excluding the offshore block. Limits apply to each district relative to the current map.</p></details>`
}
function rebalance(mode='balanced'){
 pendingBalance=null
 if(invalid(P.a).length)return modal('Reconnect districts','<p>Repair disconnected districts before rebalancing.</p>')
 const n=P.locked?.length||0
 let draft
 try{draft=balancedDraft(P,mode)}catch(error){
  return modal('Rebalance unavailable','<p>'+esc(error.message)+' Your current map is unchanged.</p>')
 }
 const before=calc(P),after=calc(draft)
 const moved=P.a.filter((d,i)=>d!==draft.a[i]).length
 const amount=before.totals.map(()=>0)
 for(const i of P.locked||[])amount[P.a[i]]+=before.pops[i]
 const heavy=districts.filter(d=>amount[d]>Math.ceil(before.ideal))
 const fixed=n?'<p><b>'+fmt(n)+' fixed blocks</b> stay in their painted districts. You can show or hide their purple outlines in Layers.</p>':'<p><b>No blocks fixed.</b> Paint any block, block group or tract to protect it, even in its current district. Older saves have no paint history.</p>'
 const rows=districts.map(d=>'<tr><td>D'+d+'</td><td>'+fmt(before.totals[d])+'</td><td>'+fmt(after.totals[d])+'</td><td>'+pct(after.d[d])+'</td></tr>').join('')
 if(moved)pendingBalance=draft
 modal('Rebalance districts',shapeControls(mode,P,draft)+stats('Current deviation',before.spread.toFixed(2)+'%','Proposed deviation',after.spread.toFixed(2)+'%')+
 '<p>Ideal population <b>'+fmt(Math.round(before.ideal))+'</b> per district. '+(moved?fmt(moved)+' blocks would change districts. The current scenario stays saved.':'No improving move found. Try relaxing the shape limits or releasing fixed blocks.')+'</p>'+
 (after.spread>10?'<p><b>Population deviation still exceeds 10%.</b> Review the map before using this draft.</p>':'')+
 (heavy.length?'<p><b>Fixed residents alone exceed the target in D'+heavy.join(', D')+'.</b></p>':'')+
 (moved?'<button class="primary wide" onclick="acceptBalance()">Open balanced copy</button>':'')+
 fixed+'<table><tr><th>District</th><th>Before</th><th>After</th><th>From ideal</th></tr>'+rows+'</table>'+
 '<p>Moves neighboring whole blocks while keeping districts connected. Exact equality can be impossible. Review community splits and boundary shapes.</p>'+
 (n?'<button class="wide" onclick="change(()=>P.locked=[])">Release all fixed blocks</button>':''))
}
function acceptBalance(){
 if(!pendingBalance)return
 plans.push(pendingBalance);pendingBalance=null
 choose(plans.length-1)
}

// On the city boundary some blocks form a chain with a single way out.
// Keep normal block edits whenever possible. Otherwise try the smallest
// connected transfer that includes the chosen block and its dependent tip.
let tipsByBlock
function linkedTip(i){
 if(!tipsByBlock){
  tipsByBlock=new Map()
  const graph=B.map(b=>[...new Set(b.neighbors)])
  graph.forEach((links,tip)=>{
   if(links.length!==1)return
   const chain=[tip,links[0]]
   while(graph[chain.at(-1)].length===2){
    const next=graph[chain.at(-1)].find(j=>j!==chain.at(-2))
    if(chain.includes(next))break
    chain.push(next)
   }
   for(const j of chain)tipsByBlock.set(j,chain)
  })
 }
 return tipsByBlock.get(i)
}
function blockMove(i,to){
 const ids=members(i),error=reason(i,to)
 if(!error)return {ids}
 const chain=linkedTip(i)
 if(!chain)return {ids,error}
 for(let end=chain.indexOf(i)+1;end<=chain.length;end++){
  const batch=[...new Set(chain.slice(0,end).flatMap(members))]
  if(batch.some(j=>P.a[j]!==P.a[i]))break
  if(batch.length===ids.length)continue
  const next=P.a.slice()
  for(const j of batch)next[j]=to
  const counts=components(next)
  if(counts[to]!==1||counts[P.a[i]]!==1)continue
  const fixed=batch.find(j=>!ids.includes(j)&&P.locked?.includes(j))
  return {ids:batch,next,linked:true,error:fixed===undefined?'':'Release fixed block '+B[fixed].id+' before moving these linked blocks.'}
 }
 return {ids,error}
}
function linkedSummary(ids){
 const pops=calc(P).pops
 return ids.length+' linked blocks · '+fmt(ids.reduce((s,j)=>s+pops[j],0))+' projected residents'
}
function linkedNote(i){
 const chain=linkedTip(i)
 if(!chain)return ''
 return '<p>Blocks '+chain.map(j=>B[j].id.slice(-4)).join(', ')+' share a single exit. If needed, they move together to stay connected.</p>'
}
function saveBlockEdit(i,f){
 const to=+f.get('d')+1,move=blockMove(i,to)
 if(move.error){dlg.close();notify(move.error);return}
 const moved=P.a[i]!==to
 const apply=()=>change(()=>{
  if(move.next)P.a=move.next
  else assignUnit(i,to)
  setLocks(move.ids,moved||f.has('fixed'))
 })
 if(!move.linked)return apply()
 modal('Move linked blocks?','<p>'+linkedSummary(move.ids)+'</p><p>Move '+move.ids.map(j=>B[j].id.slice(-4)).join(', ')+' together to District '+to+'?</p><button id="confirmLinked" class="primary wide">Move together</button>')
 $('#confirmLinked').onclick=apply
}

// Stage a stroke outside P so temporarily disconnected edits never reach
// local storage, undo history, exported maps or the automatic rebalancer.
let pendingStroke=null
function stagePaint(i){
 if(i<0||B[i].water||pendingStroke.has(i))return
 const ids=paintingArea()?paintGeography().byBlock[i].blocks:members(i)
 for(const j of ids)pendingStroke.add(j)
 hover=-1;draw()
}
function finishPaint(){
 const ids=[...pendingStroke]
 pendingStroke=null;drag=null;hover=-1
 if(!ids.length){draw();return}
 const first=ids[0]
 if(ids.length===(paintingArea()?paintGeography().byBlock[first].blocks:members(first)).length){
  if(!brush(first))draw()
  return
 }
 const next=P.a.slice()
 for(const j of ids)next[j]=target
 const counts=components(next)
 const bad=districts.filter(d=>counts[d]!==1)
 if(bad.length){
  draw();notify('Stroke canceled. Keep D'+bad.join(', D')+' connected with at least one land block each.')
  return
 }
 remember();P.a=next;setLocks(ids,true);changed=true
 $('#notice').hidden=true;render()
}
