let trends=[],focusTract=null,sortBy='delta'
const signed=v=>(v>0?'+':'')+fmt(v)
function prepareTrends(rows){
 trends=rows.map(t=>{
  const delta=t.after-t.before,rate=delta/t.before*100,margin=Math.hypot(t.m1,t.m2)
  const color=rate<-10?'#a43824':rate<-5?'#df8052':rate<-2?'#f8cba4':rate<=2?'#f1eee5':rate<=5?'#a7ddd7':rate<=10?'#45aaa3':'#08726c'
  return {...t,rate,delta,color,margin,clear:Math.abs(delta)>margin}
 })
 for(const b of B)b.trend=trends.find(t=>t.tracts.includes(b.id.slice(0,11)))
}
function trendSummary(t){
 return '<b>Tract '+t.id+'</b><br>'+fmt(t.before)+' → '+fmt(t.after)+'<br>'+signed(t.delta)+' ('+pct(t.rate)+')'
}
function trendDetails(t){
 return '<div class="trendCard"><div class="line"><h3>Tract '+t.id+'</h3><button class="plain" onclick="pickTract(null)">Clear</button></div>'+
 '<table><tr><td>2015–2019</td><td>'+fmt(t.before)+' ± '+fmt(t.m1)+'</td></tr><tr><td>2020–2024</td><td>'+fmt(t.after)+' ± '+fmt(Math.round(t.m2))+'</td></tr><tr><th>Change</th><th>'+signed(t.delta)+' ('+pct(t.rate)+')</th></tr></table>'+
 '<p>Approximate 90% margin for change is ±'+fmt(Math.round(t.margin))+'. '+(t.clear?'The difference exceeds this margin.':'The direction of change is uncertain.')+'</p>'+
 '<small>'+(t.id==='4229'?'Combines 4229.01 and 4229.02. ':t.id==='4226'?'Now tract 9821. ':'')+(t.overlap<100?'Boundaries shifted. Shared land covers '+t.overlap.toFixed(1)+'% of the combined footprint.':'Land boundaries match.')+'</small></div>'
}
function pickTract(id){
 focusTract=trends.find(t=>t.id===id)||null
 render();$('#content').scrollTop=0
}
function trendPanel(){
 const rows=trends.slice().sort((a,b)=>sortBy==='id'?a.id.localeCompare(b.id):b[sortBy]-a[sortBy])
 return '<div class="line"><h2>Population change</h2><button class="plain" onclick="trendNotes()">Methods</button></div>'+
 '<p>ACS five-year estimates by census tract</p>'+
 (focusTract?trendDetails(focusTract):stats('2015–2019','121,485','2020–2024','120,257')+'<div class="line"><strong>Berkeley</strong><strong>−1,228 (−1.0%)</strong></div>')+
 '<div class="trendScale"></div><div class="line"><small>Below −10%</small><small>±2%</small><small>Above +10%</small></div>'+
 '<p>Color shows estimated change. Most differences fall within sampling uncertainty. Select a tract for margins of error.</p>'+
 '<select aria-label="Sort tracts" onchange="sortBy=this.value;render()">'+[['delta','Resident change'],['rate','Percent change'],['id','Tract number']].map(([v,l])=>'<option value="'+v+'" '+(v===sortBy?'selected':'')+'>'+l+'</option>').join('')+'</select>'+
 '<div class="row head"><span>Tract</span><span>Change</span><span>Percent</span></div>'+
 rows.map(t=>'<button class="row '+(t===focusTract?'active':'')+'" onclick="pickTract(\''+t.id+'\')"><span><i class="number" style="background:'+t.color+'"></i>'+t.id+'</span><span>'+signed(t.delta)+'</span><span>'+pct(t.rate)+'</span></button>').join('')
}
function trendNotes(){
 modal('ACS population change','<p>Two nonoverlapping five-year survey periods. Results describe whole tracts, not individual blocks. This layer does not modify 2030 estimates.</p><p>Using the Census tract relationship file, we combined 4229.01 and 4229.02 to match 4229 and linked 4226 to 9821. The map uses 2020 boundaries. Published totals are retained for minor boundary shifts, which can affect comparisons. Select a tract for land overlap.</p><p>Margins use the square root of the sum of squared 90% margins for combined estimates and differences. They exclude uncertainty from boundary changes.</p><p>Colors break at −10%, −5%, −2%, +2%, +5% and +10%.</p><a target="_blank" href="https://www2.census.gov/programs-surveys/acs/summary_file/">ACS B01003 summary files</a> · <a target="_blank" href="https://www2.census.gov/geo/docs/maps-data/data/rel2020/tract/tab20_tract20_tract10_st06.txt">Tract relationships</a>')
}
function trendLines(c,k,stroke){
 const outlines=new Path2D(),selected=new Path2D()
 for(const [a,b,i,j] of edges){
  const left=B[i].trend,right=B[j]?.trend
  if(left===right)continue
  const p=focusTract&&(left===focusTract||right===focusTract)?selected:outlines
  p.moveTo(...a);p.lineTo(...b)
 }
 stroke(outlines,'#ffffff',1.6/k);stroke(selected,'#102f56',3/k)
}
