// Shared edges form the graph. A point contact never creates adjacency.
function components(a){
 const counts=Array(9).fill(0),seen=new Uint8Array(B.length)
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
 return districts.filter(d=>counts[d]!==1)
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
 return bad.length?'<p class="status warning">Saved plan needs repair in D'+bad.join(', D')+'. Reconnect each part or reset lines before export.</p><button onclick="resetMap()">Reset lines</button>':'<p class="note good">All 8 districts are contiguous.</p>'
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
 let area=new Set(P.area||[]),v=Array(9).fill(0),n=Array(9).fill(0),residents=0,ds=new Set()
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
 '<div class="section line"><button class="'+(selecting?'primary':'')+'" onclick="selecting=!selecting;render()">'+(selecting?'Finish selection':'Select blocks')+'</button><button '+(!area.size?'disabled':'')+' onclick="change(()=>P.area=[])">Clear</button></div>'+selectionSummary(area)
 if(populationView())return header+populationTable(area)
 if(isSurvey())return header+surveySummary(area)
 return header+'<h3 class="section">'+(area.size?area.size+' blocks in '+ds.size+' district'+(ds.size===1?'':'s'):'All Berkeley')+'</h3><small>'+fmt(residents)+' residents in 2020</small>'+
 '<table><tr><th>District</th><th>Count</th><th>Total '+unit+'</th><th>Local</th><th>City</th></tr>'+[...districts,0].filter(i=>!i||ds.has(i)).map(i=>'<tr><td>'+(i?'<i class="number" style="background:'+colors[i]+'"></i>D'+i:'Total')+'</td><td>'+fmt(v[i])+'</td><td>'+fmt(n[i])+'</td><td>'+fraction(v[i],n[i])+'</td><td>'+cityPct(v[i])+'</td></tr>').join('')+'</table><p>Counts follow edited boundaries. Housing assumptions do not change Census demographics.</p>'
}
function markBlock(i){
 if(i<0||B[i].water)return
 const area=new Set(P.area||[])
 const remove=members(i).every(j=>area.has(j))
 for(const j of members(i))if(remove)area.delete(j);else area.add(j)
 change(()=>P.area=[...area])
}
