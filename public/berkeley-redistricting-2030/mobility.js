let mobility,network,routeChoice='',stationLayer=false,cityMode=false
const measures=[
 ['Owner-occupied homes',0,1],['Renter-occupied homes',0,2],
 ['No vehicle available',1,1],['Owners without a vehicle',1,2,4],['Renters without a vehicle',1,3,5],
 ['Public transportation',2,1],['Bus',2,2],['Subway or elevated rail',2,3],['Bicycle',2,4],['Walked',2,5],
 ['Drove alone',2,6],['Carpooled',2,7],['Worked from home',2,8],['Other rail or ferry',2,9],['Other means of travel',2,10],
 ['Households with children',3,1],['Households without children',3,2]
]
function mobilityValue(b,total=false){
 const [,table,col,base=0]=measures[metric-20]
 return mobility[groupKey(b)][table][total?base:col]
}
function measureBase(){
 if(metric<15)return metric>=9&&metric<=11?'housing units':'residents'
 if(metric===15)return 'civilian noninstitutionalized residents'
 if(metric<20)return 'residents'
 if(metric<=22)return 'occupied homes'
 if(metric===23)return 'owner households'
 if(metric>=35)return 'households'
 if(metric===24)return 'renter households'
 return 'workers age 16+ including people working from home'
}
const totalsByMetric=new Map()
function cityTotal(){
 if(!totalsByMetric.has(metric)){
  const entries=isSurvey()?[...new Map(B.map(b=>[groupKey(b),b])).values()]:B
  totalsByMetric.set(metric,entries.reduce((n,b)=>n+value(b),0))
 }
 return totalsByMetric.get(metric)
}
function cityPct(v){
 const total=cityTotal()
 if(!total)return '—'
 if(v&&100*v/total<.005)return '&lt;0.005%'
 return (100*v/total).toFixed(2)+'%'
}
function shareDetails(b){
 return fmt(value(b))+' of '+fmt(denominator(b))+' locally · '+fraction(value(b),denominator(b))+'<br>'+cityPct(value(b))+' of '+fmt(cityTotal())+' citywide'
}
function colorControls(){
 const geo=isSurvey()?geography():'block'
 const text=cityMode?'Each '+geo+' as a share of the citywide count for this measure ('+fmt(cityTotal())+'). Darker areas contain more of the group.':'Share of '+measureBase()+' in each '+geo+'.'
 const context=metric>=35?' A household counts once if anyone under 18 lives there.':metric>=25?' Usual travel to work during a period that includes COVID.':metric>=20&&metric<=21?' Vacant units excluded.':metric<8?' Race categories exclude Hispanic residents.':metric===13?' Excludes off-campus apartments.':''
 return '<div class="filters shareModes"><button aria-pressed="'+!cityMode+'" onclick="cityMode=false;render()">Local %</button><button aria-pressed="'+cityMode+'" onclick="cityMode=true;render()">% of citywide group</button></div>'+
 '<small>'+(isSurvey()?'2020–2024 ACS':'2020 Census')+' · '+text+context+'</small>'+
 mapKey(breaks(),'%','No population')
}
function transitControls(){
 const selected=network.buses.find(r=>r.id===routeChoice)
 return '<div class="transit"><select aria-label="AC Transit route" onchange="routeChoice=this.value;render()">'+
 '<option value="">AC Transit routes · Off</option><option value="all" '+(routeChoice==='all'?'selected':'')+'>All AC Transit routes</option>'+
 network.buses.map(r=>'<option value="'+esc(r.id)+'" '+(r===selected?'selected':'')+'>'+esc(r.id+' · '+r.name)+'</option>').join('')+'</select>'+
 '<label><input type="checkbox" '+(stationLayer?'checked':'')+' onchange="stationLayer=this.checked;render()"> BART stations</label></div>'+
 (routeChoice||stationLayer?'<small>2026 route data · '+(routeChoice?'Purple shows AC Transit. '+(selected?'Dots show bus stops. ':''):'')+(stationLayer?'Yellow circles mark BART stations. ':'')+'Routes do not measure ridership.</small>':'')
}
function drawTransit(c,k,stroke){
 if(routeChoice){
  const routes=network.buses.filter(r=>routeChoice==='all'||r.id===routeChoice)
  const width=routeChoice==='all'?1.6:3.3
  for(const [color,w] of [['#ffffffdd',width+2],['#632895',width]])for(const r of routes)stroke(r.line,color,w/k)
  if(routeChoice!=='all')for(const r of routes)for(const [x,y] of r.stops){
   c.beginPath();c.arc(x,y,3.1/k,0,Math.PI*2);c.fillStyle='white';c.fill();c.strokeStyle='#632895';c.lineWidth=1.6/k;c.stroke()
  }
 }
}
function stations(pos){
 return stationLayer?network.bart.map(([name,x,y])=>'<span class="station" style="'+pos(x,y)+'"><b>B</b><span>'+esc(name)+'</span></span>').join(''):''
}
function tenureSummary(groups){
 if(metric!==20&&metric!==21)return ''
 const owners=groups.reduce((n,b)=>n+mobility[groupKey(b)][0][1][0],0)
 const renters=groups.reduce((n,b)=>n+mobility[groupKey(b)][0][2][0],0)
 const total=owners+renters
 return '<div class="tenure"><div class="line"><span>Owner-occupied</span><b>'+fmt(owners)+' · '+fraction(owners,total)+'</b></div><div class="line"><span>Renter-occupied</span><b>'+fmt(renters)+' · '+fraction(renters,total)+'</b></div></div>'
}
const surveyOutlines=new Map()
function surveyGrid(){
 const key=geography()
 if(!surveyOutlines.has(key)){
  const line=new Path2D()
  for(const [a,b,i,j] of edges){
   if(j>=0&&groupKey(B[i])===groupKey(B[j]))continue
   line.moveTo(...a);line.lineTo(...b)
  }
  surveyOutlines.set(key,line)
 }
 return surveyOutlines.get(key)
}
