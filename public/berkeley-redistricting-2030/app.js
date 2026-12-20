const $=s=>document.querySelector(s),canvas=$('canvas'),ctx=canvas.getContext('2d'),dlg=$('dialog'),icon=n=>'<i data-lucide="'+n+'"></i>',icons=()=>lucide.createIcons(),fmt=n=>n.toLocaleString('en-US'),pct=n=>(n>0?'+':'')+n.toFixed(1)+'%',esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
const colors=['','#2283da','#18a592','#f19039','#9764d8','#df647b','#73ac46','#d89c17','#5472cf'],fills=['','#85c5ff','#76d8c5','#ffbd83','#c5a4f3','#ffa0ae','#a9d889','#ffdc76','#9baff8']
const centers=[null,[315,416],[274,584],[480,690],[448,519],[430,241],[625,276],[621,497],[716,625]]
const city='https://berkeleyca.gov/your-government/our-work/capital-projects/'
const seed=[
['Berkeley Way & Hope Center',-122.27035,37.873,231,'2022-10','Opened · 89 homes at 2 people each and 53 supportive apartments at 1 each. Shelter beds excluded.',city+'berkeley-food-and-housing-project-bfhp-hope-center'],
['Anchor House',-122.2668,37.87275,772,'2024-08','Opened · Model assumes 772 transfer student residents. Reduce this for students relocating within Berkeley.','https://housing.berkeley.edu/explore-housing-options/apartments/anchor-house-apartments/'],
['BUSD workforce housing',-122.29265,37.87238,220,'2027-08','Possible · 1701 San Pablo Ave. City anticipates 2027. Assumes 110 homes at 2 residents each.',city+'berkeley-unified-school-district-busd-workforce-housing'],
['Judith E. Heumann House',-122.257,37.8657,1100,'2028-08','Possible · People’s Park. Assumes 1,100 student residents. Separate supportive housing excluded.','https://peoplesparkhousing.berkeley.edu/student-housing'],
['1740 San Pablo Ave',-122.29355,37.87196,108,'2029-10','Possible · 54 homes at 2 residents each. Timing is speculative.',city+'1740-san-pablo-avenue',false],
['North Berkeley BART',-122.283,37.8739,300,'2029-12','Possible · Illustrative first 150 of approximately 743 homes at 2 residents each. Timing and phase size are speculative.','https://www.bart.gov/about/business/tod/north-berkeley',false]]
let streets,B,base,edges=[],plans,idx=0,P,undo=[],redo=[],panel=0,tool='pan',target=1,show={'Check contiguity on release':true,Districts:true,'Block lines':true,'Fixed block outlines':true,'Group empty road strips':true,'Housing sites':true,'Place names':true,'Original boundaries':false},W,H,z=1,cx,cy,k,drag,hover=-1,changed,placing=false
const path=g=>{let p=new Path2D;for(let ring of g)ring.forEach(([x,y],i)=>i?p.lineTo(x,y):p.moveTo(x,y));return p}
const hit=(x,y)=>B.findIndex(b=>x>=b.l&&x<=b.r&&y>=b.t&&y<=b.b&&ctx.isPointInPath(b.path,x,y,'evenodd'))
const originalDistricts=districtList(8),clone=structuredClone
let districts=originalDistricts
colors.push('#8a5432','#b62e89','#187e9b','#607026','#6851ae','#ad3f29','#17734b','#46556a')
fills.push('#dcb59b','#f8acd8','#88dbe7','#d4de83','#b2a1ec','#fc968b','#83c7a6','#b5c2ce')
Promise.all(['blocks','base','streets','demo','inventory','groups19','mobility19','routes','land'].map(n=>fetch(n+'.json').then(r=>r.json()))).then(([blocks,map,names,demo,inventory,groups,transport,routes,land])=>{
 mobility=transport;network=routes
 network.buses.sort((a,b)=>a.id.localeCompare(b.id,'en',{numeric:true})).forEach(r=>r.line=path(r.paths))
 groupData=groups;streets=names;
 B=blocks;base=Object.fromEntries(Object.entries(map).map(([n,g])=>[n,path(g)]))
 let dict=new Map
 B.forEach((b,i)=>{
 b.land=land[b.id];b.c=demo[i];b.path=path(b.g);let x=b.g.flat().map(a=>a[0]),y=b.g.flat().map(a=>a[1]);b.l=Math.min(...x);b.r=Math.max(...x);b.t=Math.min(...y);b.b=Math.max(...y);b.water=b.id==='060014220001004';b.neighbors=[]
 if(!b.water)for(let ring of b.g)for(let j=1;j<ring.length;j++){let a=ring[j-1],c=ring[j];if(a[0]===c[0]&&a[1]===c[1])continue;let key=[a,c].sort().join();let e=dict.get(key);if(e&&e[2]===i)continue;if(e){e[3]=i;b.neighbors.push(e[2]);B[e[2]].neighbors.push(i)}else dict.set(key,[a,c,i,-1])}
 })
 edges=[...dict.values()]
 let projects=seed.map(([name,lon,lat,n,date,note,url,on=true])=>{let x=(lon+122.32)*1e4,y=(37.91-lat)*12670;return {name,x,y,i:hit(x,y),n,date,note,url,on}})
 let added=loadInventory(inventory)
 projects.push(...added);catalog=clone(projects)
 let init={name:'Housing growth',a:B.map(b=>b.d),projects,growth:originalDistricts.map(()=>0)}
 let baseline=clone(init);baseline.name='2020 baseline';baseline.projects.forEach(p=>p.on=false)
 let saved;try{saved=JSON.parse(localStorage.getItem('berkeley2030v1'))}catch{}
 let upgrade=saved&&saved.catalog!==2
 if(upgrade){
  for(let plan of saved.plans){
   let existing=new Set(plan.projects.map(p=>p.name.toLowerCase()))
   plan.projects.push(...clone(added).filter(p=>!existing.has(p.name.toLowerCase())).map(p=>({...p,on:false})))
  }
  init.name='Expanded housing growth';saved.plans.push(init)
 }
 plans=saved?.plans||[init,baseline];for(let plan of plans)plan.start??=startPoint(plan,!!saved&&plan!==init);idx=saved?.idx||0;P=plans[idx];districts=districtList(countOf(P.a));fit();render()
 if(upgrade)modal('Expanded housing inventory','<p>Your saved assumptions are unchanged. Additional projects are available in Housing, initially switched off in your saved plans.</p><button class="primary" onclick="choose(plans.length-1)">Open expanded housing growth</button><button onclick="dlg.close()">Stay on current plan</button>')
 if(!upgrade&&!location.hash.startsWith("#plan=")&&!guideHidden())guide()
 receiveLink();window.addEventListener('hashchange',receiveLink);new ResizeObserver(resize).observe($('#map'))
})
function resize(){W=canvas.clientWidth;H=canvas.clientHeight;let d=devicePixelRatio;canvas.width=W*d;canvas.height=H*d;k=Math.min(W/940,(H-118)/818)*z;draw()}
function fit(){cx=445;cy=441;z=1;resize()}
function zoom(f,x=W/2,y=H/2){let nz=Math.max(.75,Math.min(z*f,24));cx+=(x-W/2)/k*(1-z/nz);cy+=(y-H/2)/k*(1-z/nz);z=nz;resize()}
function enabled(p){return p.on&&p.date<'2030-04'&&p.date>'2020-04'}
function calc(plan){
 let pops=B.map((b,i)=>Math.round((plan.basePops?.[i]??b.p)*(1+plan.growth[b.d-1]/100))),totals=Array(countOf(plan.a)+1).fill(0)
 plan.projects.filter(enabled).forEach(p=>pops[p.i]+=p.n)
 pops.forEach((v,i)=>totals[plan.a[i]]+=v)
 let sum=totals.reduce((a,b)=>a+b),ideal=sum/(totals.length-1),d=totals.map(v=>100*(v/ideal-1)),spread=Math.max(...d.slice(1))-Math.min(...d.slice(1))
 return {sum,ideal,d,totals,pops,spread}
}
function draw(output,scale){
 prepareUnits()
 if(populationView()&&unitStamp!==groupStamp)refreshPopulation()
 let c=output||ctx,s=scale||devicePixelRatio;c.save();c.scale(s,s);c.fillStyle='#f0f1ed';c.fillRect(0,0,W,H);c.translate(W/2,H/2);c.scale(k,k);c.translate(-cx,-cy)
 const fill=(p,color)=>{c.fillStyle=color;c.fill(p,'evenodd')},stroke=(p,color,w)=>{c.strokeStyle=color;c.lineWidth=w;c.stroke(p)}
 fill(new Path2D('M 498 -900 L 509 -21 Q 607 105 692 114 L 750 287 L 721 349 L 808 464 L 909 520 L 821 598 L 975 779 L 981 900 L 1500 1100 L 1900 -1000 Z'),'#dcead6')
 fill(base.water,'#bdddec')
 stroke(base.roads,'#e1e3df',3.3);stroke(base.roads,'#fff',2.25);stroke(base.main,'#dadcd6',6);stroke(base.main,'#fffefa',4.7)
 c.lineJoin='round'
 B.forEach((b,i)=>{if(b.water)return;if(panel===2){fill(b.path,populationView()?populationColor(i):shade(b))}else if(show.Districts){c.globalAlpha=.86;fill(b.path,fills[P.a[i]]);c.globalAlpha=1}if(panel===2)stroke(b.path,populationView()?populationColor(i):shade(b),.8/k);else if(show.Districts)stroke(b.path,fills[P.a[i]],.8/k)})
 if(paintingArea()&&show['Block lines'])stroke(paintGeography().lines,'#ffffffee',1.5/k)
 else if(show['Block lines'])stroke(panel===2&&isSurvey()&&!selecting?surveyGrid():grid,'#ffffffbc',1/k)
 c.globalAlpha=panel===2?.18:.48;stroke(base.main,'#fff',2.2);c.globalAlpha=1
 function bounds(original){let lines=(original?originalDistricts:districts).map(()=>new Path2D)
 for(let [a,b,i,j] of edges){let u=original?B[i].d:P.a[i],v=j<0?0:original?B[j].d:P.a[j];if(u===v)continue
 let p=lines[u-1];p.moveTo(...a);p.lineTo(...b)}
 if(panel===2){
  if(original)c.setLineDash([6/k,5/k])
  for(const line of lines)stroke(line,original?'#41220d':'#ffffff',(original?3.4:3.8)/k)
  for(const line of lines)stroke(line,original?'#ff983c':'#19243b',(original?2:1.8)/k)
  c.setLineDash([]);return
 }
 if(original)c.setLineDash([4/k,3/k])
 lines.forEach((p,i)=>stroke(p,original?'#21324a':colors[i+1],(original?1.4:2)/k));c.setLineDash([])}
 if(panel===2&&P.area?.length){
 let selected=new Set(P.area)
 for(const i of new Set([...selected].map(j=>owner[j])))stroke(outlines[i],'#fff',5/k)
 for(const i of new Set([...selected].map(j=>owner[j])))stroke(outlines[i],'#df2166',2.6/k)
 }
 drawTransit(c,k,stroke)
 bounds(false);if(show['Original boundaries'])bounds(true)
 if(!output&&panel===0&&show['Fixed block outlines'])drawLocks(stroke)
 if(!output&&pendingStroke){
  c.globalAlpha=.8
  for(const j of pendingStroke){fill(B[j].path,colors[target]);stroke(B[j].path,'#ffffffaa',1/k)}
  c.globalAlpha=1
 }else if(!output&&hover>=0&&!B[hover].water&&paintingArea()){
  const {area,error}=areaMove(hover,target)
  c.globalAlpha=.53
  for(const j of area.blocks)fill(B[j].path,colors[target])
  c.globalAlpha=1
  stroke(area.outline,'white',5/k)
  if(error)c.setLineDash([6/k,4/k])
  stroke(area.outline,error?'#a21c32':'#142d4c',2.6/k)
  c.setLineDash([])
 }else if(!output&&hover>=0&&!B[hover].water&&tool==='paint'&&linkedTip(hover)){
  const {ids,error}=blockMove(hover,target)
  for(const j of ids){
   fill(B[j].path,colors[target])
   stroke(B[j].path,error?'#a21c32':'#142d4c',2/k)
  }
 }else if(!output&&hover>=0&&!B[hover].water){if(panel===2&&tool!=='paint')stroke(outlines[owner[hover]],'#fff',4/k);else for(const j of members(hover))fill(B[j].path,tool==='paint'?colors[target]:'#ffffff88');stroke(outlines[owner[hover]],'#142d4c',2/k)}
 function label(t,x,y,size=11,color='#647073',a=0){c.save();c.translate(x,y);c.rotate(a);c.scale(1/k,1/k);c.textAlign='center';c.font='600 '+size+'px Inter,sans-serif';c.fillStyle=color;c.strokeStyle=panel===2?'#ffffffed':'#ffffff9e';c.lineWidth=panel===2?3.2:2.4;c.strokeText(t,0,0);c.fillText(t,0,0);c.restore()}
 if(show['Place names']&&k>1.6){
 let used=[]
 for(let [t,x,y,a] of streets){
  if(Math.abs(x-cx)*k>W/2||Math.abs(y-cy)*k>H/2||used.some(([xx,yy])=>Math.hypot(x-xx,y-yy)*k<92))continue
  used.push([x,y]);label(t,x,y,11,'#465065',a)
 }
 }
 if(show['Place names']&&k<=1.6){
 if(k<.62){label('ALBANY',160,190,10);label('North Berkeley',472,339,9);label('UC Berkeley',670,446,9);label('South Berkeley',445,778,9);label('Claremont',792,739,9)}
 else{
 label('A L B A N Y',153,184,13);label('E M E R Y V I L L E',160,870,12);label('O A K L A N D',778,833,13);label('KENSINGTON',670,-15);label('Tilden Regional Park',852,164,12,'#668261');label('San Francisco Bay',-38,665,14,'#5d91a9',-1.23);label('Berkeley Marina',72,483,11);label('UC Berkeley',659,463,12,'#524927');label('Claremont',821,739);label('North Berkeley',485,348);label('West Berkeley',199,496);label('South Berkeley',451,770)
 if(k>.7){label('Solano Ave',368,179,10,'#655862',-.16);label('University Ave',332,505,10,'#475669',-.15);label('Ashby Ave',567,724,10,'#62585a',-.16);label('Berkeley Hills',650,194,11);label('Downtown',518,542,10);label('Elmwood',682,699,11)}
 }
 }
 c.restore()
 if(output){c.save();c.scale(s,s)}
 let pos=(x,y)=>'left:'+((x-cx)*k+W/2)+'px;top:'+((y-cy)*k+H/2)+'px'
 let html=''
 for(let d of districts){let [x,y]=districts.length===8&&P.a[hit(...centers[d])]===d?centers[d]:labelCenter(d);let i=hit(x,y);if(P.a[i]!==d){let b=B.filter((b,i)=>P.a[i]===d&&!b.water).sort((a,b)=>Math.hypot(a.l-x,a.t-y)-Math.hypot(b.l-x,b.t-y))[0];if(!b)continue;x=(b.l+b.r)/2;y=(b.t+b.b)/2}
 if(output){printMarker(c,x,y,colors[d],W<500?13:17,String(d));continue}
 html+='<div class="badge" style="'+pos(x,y)+';background:'+colors[d]+'">'+d+'</div>'}
 if(panel<2&&show['Housing sites']&&!placing)P.projects.forEach((p,i)=>{if(!enabled(p))return
 if(output)return printMarker(c,p.x,p.y,'#192f4a',k<2?5:12,k<2?'':'building')
 html+='<button class="pin '+(k<2?'dot':'')+'" style="'+pos(p.x,p.y)+'" title="'+esc(p.name)+'" onclick="project('+i+')">'+(k<2?'':icon('building-2'))+'</button>'})
 if(output){
  if(stationLayer)for(const [name,x,y] of network.bart)printMarker(c,x,y,'#ffdc68',10,'B',name)
  c.restore();return
 }
 $('#markers').innerHTML=html+stations(pos);lucide.createIcons({root:$('#markers')})
}
function mode(t,d=target){selecting=false;placing=false;tool=t;target=d;hover=-1;$('#tip').hidden=true;render()}
function tab(n){panel=n;selecting=false;placing=false;tool="pan";render();$("#content").scrollTop=0}
function save(){plans[idx]=P;try{localStorage.setItem('berkeley2030v1',JSON.stringify({plans,idx,catalog:2}));storageOK=true}catch{storageOK=false;$('.credit').textContent='Storage unavailable · Export to keep changes'}}
function remember(){undo.push(clone(P));if(undo.length>80)undo.shift();redo=[]}
function back(forward=false){let a=forward?redo:undo;if(!a.length)return;(forward?undo:redo).push(P);P=a.pop();render()}
function change(f){remember();f();dlg.close();render()}
function stats(a,b,c,d){return '<div class="stats"><div><small>'+a+'</small><strong>'+b+'</strong></div><div><small>'+c+'</small><strong>'+d+'</strong></div></div>'}
function render(){
 if(pendingStroke){pendingStroke=null;drag=null}
 if(populationView()){prepareUnits();refreshPopulation()}
 save();$('#scenario').innerHTML=icon('folder-open')+'<span>'+esc(P.name)+'</span>'+icon('chevron-down')
 $('#undo').disabled=!undo.length;$('#redo').disabled=!redo.length
 for(let t of ['pan','paint'])$('#'+t).className=t===tool?'active':''
 $('#districtTab').className=panel?'':'selected';$('#houseTab').className=panel===1?'selected':'';$('#peopleTab').className=panel===2?'selected':''
 canvas.style.cursor=selecting||placing||tool==='paint'?'crosshair':'grab'
 $('#hint').className=tool==='paint'?'float painting':'float'
 $('#markers').className=tool==='paint'?'painting':''
 $('#hint').innerHTML=selecting?'Click blocks to include or remove them <button class="plain" onclick="selecting=false;render()">Done</button>':placing?'Click a block to add a building <button class="plain" onclick="mode(\'pan\')">Cancel</button>':tool==='pan'?icon('mouse-pointer-2')+'Click a block to inspect or add a building':paintControls()
 let {sum,ideal,d,totals,spread}=calc(P),start=startStats(P),max=Math.max(5,...d.slice(1).map(Math.abs),...start.d.slice(1).map(Math.abs))
 $('#content').innerHTML=!panel?'<div class="line"><button class="plain countButton" title="Change number of districts" onclick="countDialog()">'+districts.length+' districts '+icon('chevron-down')+'</button><button class="plain" onclick="growth()">'+icon('sliders-horizontal')+' Growth</button></div><div class="rebalance"><button class="plain" onclick="rebalance()">'+icon('scale')+' Rebalance</button><small>'+fmt(P.locked?.length||0)+' fixed blocks</small></div>'+baselineNote()+stats('2030 population',fmt(sum),'Ideal per district',fmt(Math.round(ideal)))+
 '<div class="row head"><span>District</span><span>Population</span><span><i class="startKey"></i> Start / Now</span></div>'+districts.map(i=>'<button title="Paint District '+i+' · Start '+fmt(start.totals[i])+' ('+pct(start.d[i])+') · Now '+pct(d[i])+'" class="row '+(tool==='paint'&&target===i?'active':'')+'" onclick="mode(\'paint\','+i+')"><span><i class="number" style="background:'+colors[i]+'"></i>District '+i+'</span><span>'+fmt(totals[i])+'</span><span class="delta"><i class="bar"><b style="background:'+colors[i]+';width:'+Math.abs(d[i])*50/max+'%;'+(d[i]<0?'right':'left')+':50%"></b><i class="origin" style="left:'+(50+start.d[i]*50/max)+'%"></i></i><span>'+pct(d[i])+'</span></span></button>').join('')+
 '<div class="line balance" title="Highest minus lowest district deviation">Total deviation <span class="previous"><i class="startKey"></i> '+(P.start.legacy?'First saved':'Start')+' '+start.spread.toFixed(2)+'%</span><span class="status '+(spread>10?'warning':'')+'">'+spread.toFixed(2)+'%</span></div><p class="note">Paint to fix blocks for rebalancing. By default, each stroke must leave districts connected when you release.</p>'+connectivity():
 panel===2?people():housing()
 icons();draw()
}
function point(e){let r=canvas.getBoundingClientRect(),u=e.clientX-r.left,v=e.clientY-r.top,x=cx+(u-W/2)/k,y=cy+(v-H/2)/k;const raw=hit(x,y);return {x,y,u,v,raw,i:raw<0||placing||paintingArea()?raw:owner[raw]}}
canvas.onwheel=e=>{e.preventDefault();let {u,v}=point(e);$('#tip').hidden=true;zoom(Math.exp(-e.deltaY*.0014),u,v)}
function brush(i){
 if(i<0||B[i].water)return
 const group=paintingArea()
 const move=group?areaMove(i,target):blockMove(i,target)
 if(move.error)return notify(move.error)
 const ids=group?move.area.blocks:move.ids
 if(ids.every(j=>P.a[j]===target&&P.locked?.includes(j)))return
 if(!changed)remember()
 if(move.next)P.a=move.next
 else if(!group)assignUnit(i,target)
 setLocks(ids,true)
 $('#notice').hidden=true;changed=true;render()
 if(move.linked)notify('Moved '+linkedSummary(ids)+' to District '+target+'.')
 return true
}
canvas.onpointerdown=e=>{if(!P)return;drag=point(e);changed=false;canvas.setPointerCapture(e.pointerId);$('#tip').hidden=true;if(tool==='paint'&&!placing){
 if(e.shiftKey||show['Check contiguity on release']){pendingStroke=new Set();stagePaint(drag.i)}
 else brush(drag.i)
}}
canvas.onpointermove=e=>{if(!P)return;let p=point(e),{i,u,v}=p
 if(pendingStroke){stagePaint(i);return}
 if(drag){if(tool==='paint'&&!placing){
  if(!paintingArea()||paintGeography().byBlock[drag.i]!==paintGeography().byBlock[i]){
   drag=p;hover=i;if(!brush(i)&&paintingArea())draw()
  }
 }else{let dx=u-drag.u,dy=v-drag.v;if(changed||Math.hypot(dx,dy)>3){cx-=dx/k;cy-=dy/k;changed=true;drag=p;hover=-1;draw()}}return}
 if(hover!==i){hover=i;draw()}
 highlightKey(p.raw)
 let tip=$('#tip');tip.hidden=i<0||placing||e.pointerType==='touch';if(!tip.hidden){tip.style.left=Math.max(0,Math.min(W-235,u+14))+'px';tip.style.top=Math.max(0,Math.min(H-135,v+15))+'px';const linked=tool==='paint'&&!paintingArea()&&linkedTip(i)?blockMove(i,target):null
 tip.innerHTML=linked?.linked?'<b>'+linkedSummary(linked.ids)+'</b><br>'+(linked.error||'Move together to District '+target):paintingArea()?areaTip(i):panel===2&&isSurvey()?groupInfo(B[p.raw]):'<b>District '+P.a[i]+' · Block '+B[panel===2&&!populationView()?p.raw:i].id.slice(-4)+'</b><br>'+(populationView()?populationInfo(i):panel===2?esc(labels[metric])+'<br>'+shareDetails(B[p.raw]):fmt(calc(P).pops[i])+' projected residents')}
}
canvas.onpointerleave=()=>{highlightKey(-1);hover=-1;$('#tip').hidden=true;if(P)draw()}
canvas.onpointercancel=()=>{drag=null;if(pendingStroke){pendingStroke=null;draw()}}
canvas.onpointerup=e=>{let p=point(e);if(pendingStroke){stagePaint(p.i);finishPaint();return}if(drag&&!changed&&p.i>=0){if(selecting)markBlock(p.i);else if(placing){placing=false;render();project(-1,p)}else if(tool==='pan')inspect(p.i,p.raw,p)}drag=null}
function modal(name,body){$('#tip').hidden=true;$('#modal').innerHTML='<div class="line"><h2>'+esc(name)+'</h2><button title="Close" class="plain" onclick="dlg.close()">'+icon('x')+'</button></div>'+body;icons();dlg.showModal()}
function form(body,submit,fn){modal(submit,'<form>'+body+'<button class="wide primary">Save</button></form>');$('form').onsubmit=e=>{e.preventDefault();fn(new FormData(e.currentTarget))}}
function options(arr,sel){return arr.map((n,i)=>'<option value="'+i+'" '+(i===sel?'selected':'')+'>'+esc(n)+'</option>').join('')}
function inspect(i,raw=i,pt){let b=B[raw];form('<p>Census block '+b.id+'</p>'+unitNote(i)+linkedNote(i)+stats('2020 residents',fmt(b.p),'2030 estimate',fmt(calc(P).pops[raw]))+(populationView()?'<p>'+populationInfo(i)+'</p>':panel===2&&isSurvey()?'<p>2015–2019 ACS · '+groupInfo(B[raw])+'</p>':panel===2?'<p>2020 · '+labels[metric]+' · '+shareDetails(B[raw])+'</p>':'')+P.projects.map((p,j)=>p.i===raw?'<button type="button" class="wide" onclick="project('+j+')">'+esc(p.name)+(enabled(p)?' · +'+fmt(p.n):' · Off')+'</button>':'').join('')+
 (pt&&!b.water?'<button type="button" class="wide" onclick="project(-1,{i:'+raw+',x:'+pt.x+',y:'+pt.y+'})">+ Add building</button>':'')+(!b.water?'<label>Fix for rebalancing<input type="checkbox" name="fixed" '+(P.locked?.includes(raw)?'checked':'')+'></label>':'')+'<label>Assign to<select name="d">'+options(districts.map(i=>'District '+i),P.a[i]-1)+'</select></label>','District '+P.a[i]+' block',f=>saveBlockEdit(i,f))}
function layers(){modal('Map layers','<div class="line"><button onclick="openPopulation(-1)">Population count</button><button onclick="openPopulation(-2)">Population density</button></div>'+transitControls()+'<p>By default, you can paint across a temporary gap. Districts must be connected when you release. Turn off <b>Check contiguity on release</b> for immediate checks, or hold Shift to check a single stroke on release.</p><p>Grouping joins narrow, unpopulated road strips to neighboring blocks in the same district. Turn it off to edit original Census blocks. Sites with housing projects stay separate.</p>'+Object.keys(show).map(n=>'<label>'+n+'<input type="checkbox" '+(show[n]?'checked':'')+' onchange="show[\''+n+'\']=this.checked;draw()"></label>').join(''))}
function growth(){form('<p>Set background change from the '+(P.basePops?'imported CSV':'2020 Census')+' baseline by original district. Each block grows at that rate, rounded to whole residents. Housing additions are applied separately.</p>'+originalDistricts.map(d=>'<label>Original D'+d+' (%)<input name="'+d+'" type="number" required min="-90" max="300" step=".1" value="'+P.growth[d-1]+'"></label>').join(''),'Population assumptions',f=>change(()=>P.growth=originalDistricts.map(i=>+f.get(i))))}
function toggle(i){change(()=>P.projects[i].on=!P.projects[i].on)}
function place(){mode('pan');placing=true;render();$('#map').scrollIntoView({block:'nearest'})}
function project(i,pt){
 if(i<0&&B[pt.i].water)return notify('Choose a land block for the building.')
 let p=P.projects[i]||{i:pt.i,x:pt.x,y:pt.y,name:'',note:'Custom · User estimate',date:'2029-01',n:100,on:true}
 form('<p>District '+P.a[p.i]+' · Block '+B[p.i].id+'</p><input class="wide" aria-label="Name" name="name" required pattern=".*\\S.*" placeholder="Building name or address" maxlength="70" value="'+esc(p.name)+'"><p>'+p.note+' '+(p.url?'<a target="_blank" rel="noopener" href="'+p.url+'">Source ↗</a>':'')+'</p><label>Occupancy assumption<input type="month" name="date" required min="2020-05" max="2040-12" value="'+p.date+'"></label><label>Net new residents<input type="number" name="n" min="0" max="50000" value="'+p.n+'" required></label><label>Include in scenario<input type="checkbox" name="on" '+(p.on?'checked':'')+'></label><p>Enter people, not units. Subtract vacancies, displaced residents and moves within Berkeley. Dates from April 2030 onward are excluded.</p>'+(i>=0?'<button type="button" class="plain danger" onclick="change(()=>P.projects.splice('+i+',1))">Remove site</button>':''),i<0?'Add building':'Housing project',f=>change(()=>{P.projects[i<0?P.projects.length:i]={...p,name:f.get('name').trim(),date:f.get('date'),on:f.has('on'),n:+f.get('n')};panel=1;if(i<0){query='';filter='Custom';$('#content').scrollTop=0}}))
}
function choose(i){selecting=false;query='';filter='All';paintSize=15;idx=i;P=plans[i];districts=districtList(countOf(P.a));target=1;undo=[];redo=[];dlg.close();mode('pan')}
function scenarios(){modal('Scenarios','<p>Changes are saved automatically in this browser.</p>'+importControl()+plans.map((p,i)=>'<button class="wide choice" onclick="choose('+i+')">'+esc(p.name)+(i===idx?icon('check'):'')+'</button>').join('')+'<div class="line"><button onclick="newPlan(true)">Rename</button><button onclick="resetMap()">Reset lines</button><button class="danger" '+(plans.length===1?'disabled':'')+' onclick="removePlan()">Delete</button></div>')}
function resetMap(){
 if(districts.length!==8){modal('Regenerate district lines?','<p>Make a fresh connected draft using current population assumptions. Clear fixed blocks and keep the original starting balance.</p><button class="primary" onclick="change(()=>{P.a=districtDraft(P,districts.length);P.locked=[]})">Regenerate lines</button>');return}
 modal('Restore 2022 boundaries?','<p>Clear fixed blocks and keep population and housing assumptions.</p><button class="primary" onclick="change(()=>{P.a=B.map(b=>b.d);P.locked=[]})">Restore lines</button>')}
function removePlan(){modal('Delete this scenario?','<p>'+esc(P.name)+' will be permanently removed.</p><button class="danger" onclick="plans.splice(idx,1);choose(0)">Delete scenario</button>')}
function newPlan(rename=false){form('<label>Scenario name</label><input class="wide" name="name" required pattern=".*\\S.*" maxlength="48" value="'+esc(rename?P.name:'Scenario '+(plans.length+1))+'">'+(rename?'':'<label>Copy from<select name="from">'+options(plans.map(p=>p.name),idx)+'</select></label>'),rename?'Rename scenario':'New scenario',f=>{let name=f.get('name').trim();if(rename){P.name=name;dlg.close();render()}else{let base=plans[+f.get('from')];plans.push({...clone(base),name,start:startPoint(base)});choose(plans.length-1)}})}
function compare(j=plans.findIndex((_,i)=>i!==idx)){let a=calc(P),b=calc(j<0?{a:B.map(b=>b.d),projects:[],growth:originalDistricts.map(()=>0)}:plans[j])
modal('Compare scenarios','<p>Current plan · '+esc(P.name)+'</p><label>Compare to<select onchange="compare(+this.value)"><option value="-1" '+(j<0?'selected':'')+'>Original 2020 counts</option>'+options(plans.map(p=>p.name),j)+'</select></label>'+stats(districts.length+' districts · ideal',fmt(Math.round(a.ideal)),(b.totals.length-1)+' districts · ideal',fmt(Math.round(b.ideal)))+(districts.length!==b.totals.length-1?'<p>District numbers refer to different areas. Compare the city totals and deviation below.</p>':'')+'<table><tr><th>District</th><th>Current</th><th>Other</th><th>Change</th></tr>'+districtList(Math.max(a.totals.length,b.totals.length)-1).map(i=>'<tr><td>District '+i+'</td><td>'+(i<a.totals.length?fmt(a.totals[i]):'—')+'</td><td>'+(i<b.totals.length?fmt(b.totals[i]):'—')+'</td><td>'+(a.totals.length===b.totals.length?fmt(a.totals[i]-b.totals[i]):'—')+'</td></tr>').join('')+'<tr><th>Total</th><th>'+fmt(a.sum)+'</th><th>'+fmt(b.sum)+'</th><th>'+fmt(a.sum-b.sum)+'</th></tr></table>'+stats('Current deviation',a.spread.toFixed(2)+'%','Other deviation',b.spread.toFixed(2)+'%'))}
function download(file,data){let a=document.createElement('a');a.download='Berkeley-2030.'+file;a.href=URL.createObjectURL(new Blob([data]));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)}
function csv(){
 const a=calc(P),custom=B.map(()=>[])
 for(const {i,name,date,n,on,x,y,note} of P.projects){
  if(note==='Custom · User estimate')custom[i].push({name,date,n,on,x,y})
 }
 const cell=rows=>rows.length?'"'+JSON.stringify(rows).replaceAll('"','""')+'"':''
 download('csv','GEOID,OriginalDistrict,ScenarioDistrict,Population2020,Estimated2030,SelectedCommunity,HispanicAnyRace,NHWhite,NHBlack,NHAIAN,NHAsian,NHNHPI,NHOther,NHMultiracial,Adults,HousingUnits,Occupied,Vacant,GroupQuarters,CollegeHousing,CustomBuildings,DistrictCount,FixedBlock\n'+B.map((b,i)=>[b.id,b.d,P.a[i],b.p,a.pops[i],Number(!!P.area?.includes(i)),...b.c,cell(custom[i]),districts.length,Number(!!P.locked?.includes(i))].join(',')).join('\n'))}
function exportPlan(){if(invalid(P.a).length){modal('Disconnected districts','<p>Reconnect the land in D'+invalid(P.a).join(', D')+' or reset lines before exporting.</p><button onclick="resetMap()">Reset lines</button>'+importControl());return}modal('Import & export','<p>'+esc(P.name)+'</p><button class="wide" onclick="csv()">Census block assignments · CSV</button><button class="wide" onclick="downloadSnapshot()">Plan and assumptions · JSON</button><p>JSON restores the full scenario. CSV restores assignments, estimated counts, selected blocks and editable custom buildings.</p>'+importControl())}
function sources(){modal('Data & methodology','<h3>2020 baseline</h3><p>124,321 residents. <a href="https://www.census.gov/geographies/mapping-files/time-series/geo/tiger-line-file.html" target="_blank">Census TIGER/Line</a> 2020 blocks, POP20 from the 2023 release and California block assignments for place 06000. A 21-person offshore block is counted in D2. One empty water block is omitted.</p><h3>Districts</h3><p>Whole blocks assigned by largest overlap with <a href="https://www.arcgis.com/home/item.html?id=c6394ad81c7f47c9912412b88eee5bca" target="_blank">Berkeley’s 2022 map</a>. Counts can differ from the city’s adjusted figures. Moves must preserve all districts using shared land-block edges. Corner touches do not connect. Previously saved disconnected plans must be repaired before export. Streets and water from Census TIGER/Line. Labels, parks and site locations are approximate.</p><h3>Communities of interest</h3><p><a href="https://www2.census.gov/programs-surveys/decennial/2020/data/01-Redistricting_File--PL_94-171/California/" target="_blank">2020 Census PL 94-171</a> tables P2, P3, P5 and H1. Small block counts are subject to privacy protection. These statistics alone do not define a community.</p><h3>Housing inventory</h3><p><a href="https://data.ca.gov/dataset/housing-element-annual-progress-report-apr-data-by-jurisdiction-and-year" target="_blank">California HCD APR Table A2</a>, Berkeley through 2025. Selected sites with 10+ units, prioritizing reported readiness after Census Day, then permits since 2022, then entitlements since 2023. Repeated addresses consolidated. Sites can change or be canceled. Additional projects use city, BART and campus sources.</p><p>APR defaults use two residents per unit after reported removals. Permit and approval dates do not guarantee occupancy. The future dates are hypothetical. Adjust net residents for vacancies and relocations.</p><h3>Alternative district counts</h3><p>Drafts divide land blocks recursively. Each cut tests several directions and favors similar population per seat and fewer shared edges across the cut. Blocks connect along shared edges. The offshore population stays in District 2. The generator does not assess communities of interest or legal compliance. Background growth always follows the eight original districts.</p><h3>Starting balance</h3><p>The dark tick shows the original deviation from ideal for each district. Legacy plans use their first recorded balance. Save a copy preserves the markers. New scenario sets new markers.</p><h3>2030 estimates</h3><p>Background change defaults to zero. The housing scenario adds selected projects to 2020 counts. Occupancy dates and net growth are editable assumptions, not an official forecast or complete pipeline. Local moves may inflate totals. Check each project’s source in Housing.</p><p>Deviation is measured from the city population divided by the scenario’s district count. Total deviation is the highest minus the lowest district deviation. The 10% spread flag is a planning aid. No legal compliance assessment is provided.</p>')}
document.onkeydown=e=>{if(dlg.open)return;if(e.key==='Escape'){if(mapOnly())toggleMap();else mode('pan')};if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='z'){e.preventDefault();back(e.shiftKey)}}

const guideKey='berkeley2030.hideGuide'
function guideHidden(){
 try{return localStorage.getItem(guideKey)==='yes'}catch{return false}
}
function hideGuide(hide){
 try{localStorage.setItem(guideKey,hide?'yes':'no')}catch{notify('This browser could not save your preference.')}
}
function guide(){
 const base=B.reduce((n,b,i)=>n+(P.basePops?.[i]??b.p),0)
 const housing=P.projects.reduce((n,p)=>n+(enabled(p)?p.n:0),0)
 const total=calc(P).sum
 const row=(label,n,delta=false)=>'<div><span>'+label+'</span><b>'+(delta&&n>0?'+':'')+fmt(n)+'</b></div>'
 modal('How scenarios work',`<section class="guide">
 <p>Each scenario combines a population estimate with a district map. Moving a block changes district totals while the city total stays the same.</p>
 <div class="ledger"><strong>${esc(P.name)}</strong>
 ${row(P.basePops?'Imported CSV baseline':'2020 Census',base)}
 ${row('Background population change',total-base-housing,true)}
 ${row('Housing additions',housing,true)}
 ${row('2030 estimate',total)}</div>
 <p><b>Original 2020 counts</b> always use the census and Berkeley’s 2022 district lines. <b>2020 baseline</b> starts as an editable copy with all growth off.</p>
 <p><b>Housing growth</b> starts with selected buildings. In Housing, toggle projects or click a map block and choose <b>Add building</b>. Only net new residents in buildings occupied May 2020 through March 2030 count.</p>
 <p><b>Population growth</b> is a setting in every scenario. In Districts, choose <b>Growth</b> to adjust existing residents by original district. It starts at 0%. Leave out residents already counted in housing.</p>
 <p>Select a district and choose Block, Block group or Tract on the map. Painting uses 2020 Census boundaries. Painted blocks stay fixed when you use <b>Rebalance</b> to create a more equal copy. A dashed outline marks a move that would break contiguity or empty a district.</p><p>Click the district count in <b>Districts</b> to try a different council size. Use <b>New scenario</b> to try a copy. The dark ticks mark its starting balance. Reopen this guide with <b>Help</b>.</p>
 <label><input type="checkbox" ${guideHidden()?'checked':''} onchange="hideGuide(this.checked)"> Don’t show this again</label>
 <button class="wide primary" onclick="dlg.close()">Explore the map</button></section>`)
}

function mapOnly(){return document.documentElement.classList.contains('mapOnly')}
function setMapOnly(on){
 document.documentElement.classList.toggle('mapOnly',on)
 const button=$('#fullMap'),label=on?'Exit fullscreen':'Fullscreen'
 button.title=label
 button.setAttribute('aria-label',label)
 button.setAttribute('aria-pressed',String(on))
 button.innerHTML=icon(on?'shrink':'expand')+'<span>'+label+'</span>'
 icons()
 if(P)resize()
}
async function toggleMap(){
 if(mapOnly()){
  setMapOnly(false)
  if(document.fullscreenElement===document.documentElement)await document.exitFullscreen().catch(()=>{})
  return
 }
 if(P)mode('pan')
 setMapOnly(true)
 // The viewport layout also works in embedded browsers without fullscreen permission.
 try{await document.documentElement.requestFullscreen?.()}catch{}
}
document.onfullscreenchange=()=>{if(!document.fullscreenElement&&mapOnly())setMapOnly(false)}

function printMarker(c,x,y,color,r,text,station){
 c.save()
 c.translate((x-cx)*k+W/2,(y-cy)*k+H/2)
 c.beginPath();c.arc(0,0,r,0,Math.PI*2)
 c.fillStyle=color;c.fill();c.strokeStyle=station?'#14213c':'white';c.lineWidth=r<8?1:2;c.stroke()
 c.fillStyle=c.strokeStyle;c.textAlign='center';c.textBaseline='middle'
 c.font='bold '+(station?12:r)+'px Inter,sans-serif'
 if(text==='building'){
  c.lineWidth=1.4;c.strokeRect(-5,-7,10,14)
  for(let row=-5;row<5;row+=4)for(let col=-3;col<3;col+=4)c.fillRect(col,row,2,2)
 }else if(text)c.fillText(text,0,0)
 if(station){
  c.font='600 11px Inter,sans-serif';c.textAlign='left'
  c.fillStyle='#ffffffe6';c.fillRect(14,-9,c.measureText(station).width+8,18)
  c.fillStyle='#14213c';c.fillText(station,18,0)
 }
 c.restore()
}
function mapPNG(){
 if(!P)return
 const image=document.createElement('canvas')
 const scale=Math.min(2,6000/Math.max(W,H),Math.sqrt(15000000/(W*H)))
 image.width=Math.round(W*scale);image.height=Math.round(H*scale)
 const c=image.getContext('2d')
 if(!c)return notify('Unable to create an image. Try a smaller window.')
 draw(c,scale)
 const file='Berkeley-2030-'+P.name.replace(/[^a-z0-9_-]+/gi,'-')+'.png'
 image.toBlob(blob=>{
  if(!blob)return notify('Unable to save this map. Try a smaller window.')
  const link=document.createElement('a')
  link.download=file;link.href=URL.createObjectURL(blob);link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),30000)
 },'image/png')
}
