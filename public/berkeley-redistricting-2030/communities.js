let groupData={}
const ageLabels=['Under 18','Age 18–24','Age 25–54','Age 55+']
const isSurvey=()=>metric>=15
const isDisability=()=>metric===15
const geography=()=>isDisability()?'tract':'block group'
const groupKey=b=>groupData.byBlock[b.id].slice(0,isDisability()?11:12)
const groupValue=b=>metric>=20?mobilityValue(b):groupData[groupKey(b)][isDisability()?1:metric-15]
const groupTotal=b=>metric>=20?mobilityValue(b,true)[0]:groupData[groupKey(b)][0][0]
const groupName=b=>'Tract '+groupKey(b).slice(5,9)+(groupKey(b).slice(9,11)==='00'?'':'.'+groupKey(b).slice(9,11))+(isDisability()?'':' · BG '+groupKey(b)[11])
const estimateText=(v,m)=>fmt(v)+(m===null?'':' ± '+fmt(m))
function groupInfo(b){
 const [v,m]=groupValue(b)
 return '<b>'+groupName(b)+'</b><br>'+labels[metric]+'<br>'+estimateText(v,m)+' of '+fmt(groupTotal(b))+' · '+fraction(v,groupTotal(b))+'<br>'+cityPct(v)+' of '+fmt(cityTotal())+' citywide'
}
function communityGuide(){
 modal('Communities of interest','<p>Berkeley’s charter describes a contiguous population with common social and economic interests that would benefit from being represented together. Examples include neighbors using the same transit corridor, students in organized housing, and residents who share age-related needs.</p><p>California law also identifies shared public policy concerns, such as access to services. Residents who rely on accessible transit might describe a common route and explain how council decisions affect access. A demographic category alone does not establish the community’s boundaries.</p><p>Political parties, incumbents and candidates are excluded. This tool helps document local knowledge and does not submit a proposal to the city.</p><p><a target="_blank" href="https://berkeley.municipal.codes/Charter/9.5">Berkeley Charter §9.5</a> · <a target="_blank" href="https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=ELEC&sectionNum=21130.">California Elections Code §21130</a> · <a target="_blank" href="https://berkeleyca.gov/sites/default/files/2022-04/IRC%20Redistricting%20Community%20of%20Interest%20COI%20Form%20%28English%29.pdf">City community form</a></p><h3>Historical survey data</h3><p>These estimates describe conditions in 2015–2019. The map approximates historical boundaries by matching each 2020 block to the 2019 block group with the largest overlap in its corresponding tract. Selecting part of a survey area includes the entire area once.</p><p>2015–2019 ACS five-year estimates from <a target="_blank" href="https://data.census.gov/table/ACSDT5Y2019.B01001">B01001</a> (age) and <a target="_blank" href="https://data.census.gov/table/ACSDT5Y2019.B18101">B18101</a> (disability). Disability covers civilian noninstitutionalized residents with one or more reported difficulties in hearing, vision, cognition, mobility, self-care or independent living. Approximate 90% margins combine component margins in quadrature. Small-area estimates can be imprecise.</p><h3>Housing and transportation</h3><p>ACS 2015–2019 block groups. <a href="https://data.census.gov/table/ACSDT5Y2019.B11005" target="_blank">B11005</a> counts households with at least one person under age 18, regardless of relationship. <a href="https://data.census.gov/table/ACSDT5Y2019.B25003" target="_blank">B25003</a> counts occupied homes by tenure. <a href="https://data.census.gov/table/ACSDT5Y2019.B25044" target="_blank">B25044</a> counts vehicles available to households. <a href="https://data.census.gov/table/ACSDT5Y2019.B08301" target="_blank">B08301</a> measures how workers age 16+ usually got to work, including working from home. Bus and rail are subsets of transit. Rail is not specific to BART.</p><p>Overlay from <a href="https://mobilitydatabase.org/feeds/gtfs/mdb-2455" target="_blank">AC Transit via Mobility Database</a> (feed S1000256, Aug 2026–Apr 2027) and <a href="https://www.bart.gov/schedules/developers/gtfs" target="_blank">BART</a> (2026 stations). Includes limited-service routes. Check agencies for current service.</p><p>Citywide shares divide each area’s count by the sum across all Berkeley areas for that measure. Areas are counted once. This measures concentration by count, not density per square mile.</p>')
}
function connectedArea(area){
 const left=new Set(area),stack=[area[0]]
 if(!area.length)return false
 left.delete(area[0])
 while(stack.length)for(const j of B[stack.pop()].neighbors)if(left.delete(j))stack.push(j)
 return !left.size
}
function saveCommunity(index=-1){
 const original=P.communities?.[index]
 const area=original?original.area:P.area
 if(!area?.length||!connectedArea(area)){notify('Select one connected area sharing block edges.');return}
 form('<label>Name<input name="name" required pattern=".*\\S.*" maxlength="80" value="'+esc(original?.name||'')+'"></label><p>'+area.length+' connected blocks. Describe the shared interests, boundaries and how City Council decisions affect this area. Leave out personal information. Notes will be included in share links.</p><textarea class="wide" rows="5" name="note" maxlength="600" placeholder="What would residents benefit from having represented together?" required pattern=".*\\S.*">'+esc(original?.note||'')+'</textarea>','Describe a community',f=>{
  const note=f.get('note').trim()
  if(!note){$('textarea').focus();return}
  change(()=>{P.communities??=[];P.communities[index<0?P.communities.length:index]={name:f.get('name').trim(),area:area.slice(),note};selecting=false})
 })
}
function viewCommunity(i){
 const item=P.communities[i]
 modal(item.name,'<p style="white-space:pre-wrap;overflow-wrap:anywhere">'+esc(item.note)+'</p><button class="primary wide" onclick="selecting=false;change(()=>P.area=P.communities['+i+'].area.slice())">Show on map</button><button class="wide" onclick="saveCommunity('+i+')">Edit description</button><button class="wide danger" onclick="change(()=>P.communities.splice('+i+',1))">Remove from scenario</button>')
}
function savedCommunities(){
 return (P.communities||[]).map(({area,name},i)=>{
  const parts=[...new Set(area.map(j=>P.a[j]))].sort()
  return '<button class="wide choice" onclick="viewCommunity('+i+')"><span>'+esc(name)+'</span><small>'+(parts.length===1?'Together':'Split')+' · D'+parts.join(', D')+'</small></button>'
 }).join('')
}
function surveySummary(selected){
 const blocks=B.filter((b,i)=>!selected.size||selected.has(i))
 const groups=[...new Map(blocks.map(b=>[groupKey(b),b])).values()]
 let v=0,n=0
 for(let b of groups){v+=value(b);n+=denominator(b)}
 return '<h3 class="section">'+(selected.size?'Whole areas touching selection':'Berkeley')+'</h3>'+
 tenureSummary(groups)+'<p>'+fmt(v)+' of '+fmt(n)+' · '+fraction(v,n)+(selected.size?' · '+cityPct(v)+' of citywide group':'')+' across '+groups.length+' '+geography()+(groups.length===1?'':'s')+'. '+(selected.size?'These estimates include entire survey areas, even when only part is selected.':'')+'</p>'+
 '<details><summary>Estimates and 90% margins</summary><table><tr><th>Area</th><th>Estimate</th><th>Local</th><th>City</th></tr>'+groups.sort((a,b)=>cityMode?value(b)-value(a):groupKey(a).localeCompare(groupKey(b))).map(b=>'<tr><td>'+groupName(b).replace('Tract ','')+'</td><td>'+estimateText(...groupValue(b))+'</td><td>'+fraction(value(b),denominator(b))+'</td><td>'+cityPct(value(b))+'</td></tr>').join('')+'</table></details>'
}
function selectionSummary(area){
 const counts=new Map()
 for(const i of area)counts.set(P.a[i],(counts.get(P.a[i])||0)+B[i].p)
 return area.size?'<p>'+area.size+' selected blocks · 2020 residents by district<br>'+[...counts].map(([d,n])=>'D'+d+' · '+fmt(n)).join(' / ')+'</p><button class="wide" onclick="saveCommunity()">Save community</button>':''
}
