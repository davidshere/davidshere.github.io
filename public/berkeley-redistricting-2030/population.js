const SQ_METERS_PER_MILE2=1609.344**2
let unitStamp=null,projected=false,counts=[],unitLand=[],unitCount=[]
const populationView=()=>panel===2&&metric<0
function refreshPopulation(){
 unitStamp=groupStamp
 counts=projected?calc(P).pops:B.map(b=>b.p)
 unitLand=units.map(indices=>indices.reduce((sum,i)=>sum+B[i].land,0))
 unitCount=units.map(indices=>indices.reduce((sum,i)=>sum+counts[i],0))
}
function density(count,land){return land>0?count*SQ_METERS_PER_MILE2/land:null}
function densityText(count,land){return land>0?fmt(Math.round(density(count,land))):'—'}
function popCuts(){return metric===-1?[40,80,120,200]:[5000,10000,15000,25000]}
function populationColor(i){
 const j=owner[i],n=unitCount[j]
 if(!n||!unitLand[j])return noData
 const v=metric===-1?n:density(n,unitLand[j])
 return ramp[popCuts().filter(t=>v>=t).length]
}
function populationInfo(i){
 const j=owner[i],n=unitCount[j],land=unitLand[j]
 return (projected?'2030 scenario':'2020 Census')+' · '+fmt(n)+' residents<br>'+densityText(n,land)+' residents / mi²<br>'+(land/4046.8564224).toFixed(2)+' land acres'+(members(j).length>1?' · grouped':'')
}
function openPopulation(m){
 dlg.close();metric=m;tab(2)
}
function populationControls(){
 const cuts=popCuts()
 return '<div class="filters shareModes"><button aria-pressed="'+!projected+'" onclick="projected=false;render()">2020 Census</button><button aria-pressed="'+projected+'" onclick="projected=true;render()">2030 scenario</button></div>'+
 '<small>'+(metric===-1?'Residents per map block':'Residents per square mile of land')+'</small>'+
 mapKey(cuts,'','Zero residents')
}
function populationTable(area){
 const land=Array(districts.length+1).fill(0),pop=Array(districts.length+1).fill(0),touched=new Set()
 B.forEach((b,i)=>{
  if(area.size&&!area.has(i))return
  const d=P.a[i];touched.add(d)
  for(const j of [0,d]){land[j]+=b.land;pop[j]+=counts[i]}
 })
 return '<h3 class="section">'+(area.size?'Selected blocks':'Berkeley')+' · '+(projected?'2030 scenario':'2020 Census')+'</h3>'+
 '<table><tr><th>District</th><th>Residents</th><th>Land mi²</th><th>People/mi²</th></tr>'+
 [...districts,0].filter(i=>!i||touched.has(i)).map(i=>'<tr><td>'+(i?'<i class="number" style="background:'+colors[i]+'"></i>D'+i:'Total')+'</td><td>'+fmt(pop[i])+'</td><td>'+(land[i]/SQ_METERS_PER_MILE2).toFixed(3)+'</td><td>'+densityText(pop[i],land[i])+'</td></tr>').join('')+'</table>'+
 '<p>Density uses <a href="https://www.census.gov/geographies/mapping-files/time-series/geo/tiger-line-file.2020.html" target="_blank">2020 Census land area</a>, excluding water. Totals include offshore residents. Grouped blocks combine land and residents. Tiny land areas can yield high densities.</p>'
}
function mapKey(cuts,suffix,empty){
 const display=n=>fmt(n)+suffix
 const labels=['Under '+display(cuts[0]),...cuts.slice(1).map((n,i)=>display(cuts[i])+' to &lt;'+display(n)),display(cuts[3])+' or more',empty]
 return '<div class="mapKey">'+labels.map((text,i)=>'<span id="range'+i+'"><i style="background:'+(ramp[i]||noData)+'"></i>'+text+'</span>').join('')+'</div>'
}
function highlightKey(i){
 if(panel!==2)return
 const color=i<0?null:populationView()?populationColor(i):shade(B[i])
 const active=color===noData?5:ramp.indexOf(color)
 for(let j=0;j<=5;j++){
  const el=$('#range'+j)
  if(el)el.className=active===j?'highlighted':''
 }
}
