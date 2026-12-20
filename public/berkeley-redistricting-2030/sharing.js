// Format 1 references the original block order and the 83-site inventory.
let catalog=[],storageOK=true,incoming=null
function startPoint(plan,legacy=false){return {totals:calc(plan).totals.slice(1),legacy}}
function startStats(plan){
 const totals=[0,...plan.start.totals],ideal=totals.reduce((a,b)=>a+b)/(totals.length-1)
 const d=totals.map(v=>100*(v/ideal-1))
 return {totals,d,spread:Math.max(...d.slice(1))-Math.min(...d.slice(1))}
}
function encodePlan(p){
 const projects=p.projects.map(q=>{
  const id=catalog.findIndex(t=>t.i===q.i&&t.x===q.x&&t.y===q.y&&t.note===q.note)
  const ref=catalog[id]
  if(ref&&q.name===ref.name&&q.date===ref.date&&q.n===ref.n)return q.on?id:~id
  return [id,q.name,q.n,q.date,q.on,...(ref?[]:[q.i,q.x,q.y])]
 })
 const standard=countOf(p.a)===8
 const edits=standard?p.a.flatMap((d,i)=>B[i].d===d?[]:[i*10+d]):p.a.map(d=>d.toString(17)).join('')
 return [standard?1:2,p.name,edits,p.growth,p.area||[],projects,p.start.totals,p.start.legacy,p.communities||[],p.basePops||null,p.locked||[]]
}
function requireValid(ok){if(!ok)throw Error('Invalid plan')}
function decodePlan(raw){
 const [version,name,edits,growth,area,sites,totals,legacy,notes=[],basePops=null,locked=[]]=raw
 const validIndex=i=>Number.isInteger(i)&&i>=0&&i<B.length
 const title=(s,len)=>typeof s==='string'&&s.trim()&&s.length<=len
 const vector=(v,min,max,size=8)=>Array.isArray(v)&&v.length===size&&v.every(n=>Number.isFinite(n)&&n>=min&&n<=max)
 const n=version===1?8:totals?.length
 requireValid((version===1||version===2)&&allowedCount(n)&&title(name,48)&&vector(growth,-90,300)&&vector(totals,0,1e9,n)&&totals.some(n=>n>0)&&totals.every(Number.isInteger))
 requireValid(Array.isArray(area)&&area.every(validIndex)&&area.length<=B.length)
 let a=B.map(b=>b.d)
 if(version===2){
  requireValid(typeof edits==='string'&&edits.length===B.length&&/^[1-9a-g]+$/.test(edits))
  a=Array.from(edits,x=>parseInt(x,17))
  requireValid(a.every((d,i)=>!B[i].water||d===B[i].d))
 }else{
 requireValid(Array.isArray(edits)&&edits.length<=B.length)
 for(const e of edits){
  const i=Math.floor(e/10),d=e%10
  requireValid(Number.isInteger(e)&&validIndex(i)&&originalDistricts.includes(d)&&!B[i].water)
  a[i]=d
 }
 }
 requireValid(countOf(a)===n&&!invalid(a).length&&Array.isArray(sites)&&sites.length<=1500)
 const projects=sites.map(row=>{
  if(Number.isInteger(row)){
   const id=row>=0?row:-row-1
   requireValid(id<catalog.length)
   return {...catalog[id],on:row>=0}
  }
  const [id,name,n,date,on,i,x,y]=row
  requireValid(Number.isInteger(id)&&id>=-1&&id<catalog.length&&title(name,70)&&Number.isInteger(n)&&n>=0&&n<=50000&&typeof on==='boolean')
  requireValid(typeof date==='string'&&/^20\d\d-(0[1-9]|1[0-2])$/.test(date)&&date>='2020-05'&&date<='2040-12')
  if(id>=0)return {...catalog[id],name,n,date,on}
  requireValid(validIndex(i)&&Number.isFinite(x)&&Number.isFinite(y)&&hit(x,y)===i)
  return {name,n,date,on,i,x,y,note:'Custom · User estimate',url:''}
 })
 requireValid(Array.isArray(notes))
 const communities=notes.map(({name,note,area})=>{
  requireValid(title(name,80)&&title(note,600)&&Array.isArray(area)&&area.every(i=>validIndex(i)&&!B[i].water)&&connectedArea(area))
  return {name,note,area}
 })
 if(basePops!==null)requireValid(Array.isArray(basePops)&&basePops.length===B.length&&basePops.every(n=>Number.isInteger(n)&&n>=0)&&basePops.some(n=>n>0)&&basePops.reduce((a,b)=>a+b,0)<=1e9)
 requireValid(Array.isArray(locked)&&locked.length<=B.length&&locked.every(i=>validIndex(i)&&!B[i].water))
 return {name,a,growth,area,projects,communities,locked:[...new Set(locked)],...(basePops?{basePops}:{}),start:{totals,legacy:!!legacy}}
}
function planLink(p){
 const bytes=new TextEncoder().encode(JSON.stringify(encodePlan(p)))
 let binary=''
 for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.slice(i,i+8192))
 return location.href.split(/[?#]/)[0]+'#plan='+btoa(binary).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
}
function readLink(hash){
 requireValid(hash.startsWith('#plan=')&&hash.length<500000)
 const bin=atob(hash.slice(6).replaceAll('-','+').replaceAll('_','/'))
 return decodePlan(JSON.parse(new TextDecoder().decode(Uint8Array.from(bin,c=>c.charCodeAt(0)))))
}
function offerPlan(plan,detail=''){
 incoming=plan
 const r=calc(plan)
 modal(detail?'Import scenario':'Shared scenario','<h3>'+esc(plan.name)+' · '+countOf(plan.a)+' districts</h3>'+stats('2030 population',fmt(r.sum),'Total deviation',r.spread.toFixed(2)+'%')+
 '<p>'+(detail||'Open a separate copy in this browser. Your edits stay local and the original link stays unchanged.')+'</p><button class="primary wide" onclick="acceptPlan()">Open and save a copy</button><button class="wide" onclick="dlg.close()">Cancel</button>')
}
function acceptPlan(){
 if(!incoming)return
 plans.push(incoming);incoming=null;panel=0;choose(plans.length-1)
 notify(storageOK?'Copy saved in this browser.':'Opened in memory. Download a copy before leaving.')
}
function receiveLink(){
 if(!location.hash.startsWith('#plan='))return
 try{offerPlan(readLink(location.hash))}catch{badLink()}
 try{history.replaceState(null,'',location.href.split('#')[0])}catch{}
}
function badLink(){modal('Cannot open scenario','<p>This snapshot is incomplete, incompatible or has disconnected districts. Your saved plans are unchanged.</p>')}
async function copyLink(){
 const field=$('#shareLink')
 try{await navigator.clipboard.writeText(field.value);$('#copyBtn').textContent='Link copied'}catch{field.select();$('#copyBtn').textContent='Link selected · copy manually'}
}
function saveCopy(){
 form('<label for="copyName">Snapshot name</label><input class="wide" id="copyName" name="name" required maxlength="48" pattern=".*\\S.*" value="'+esc(P.name.slice(0,41)+' (copy)')+'"><p>The copy retains the original starting markers. Use New scenario to start a fresh comparison.</p>','Save a copy',f=>{
  plans.push({...clone(P),name:f.get('name').trim()});choose(plans.length-1)
  notify(storageOK?'Saved a copy in this browser.':'Storage unavailable. Download a snapshot.')
 })
}
function share(){
 const ok=!invalid(P.a).length
 modal('Save & share','<h3>'+esc(P.name)+'</h3><p>'+(storageOK?'Edits are saved automatically in this browser.':'Local storage unavailable. Download a snapshot before leaving.')+'</p>'+
 '<button class="wide" onclick="saveCopy()">Save a named copy</button>'+
 (ok?'<p>Anyone with this link can open a snapshot of the boundaries, housing, growth, community selections, notes and starting balance. Later edits won’t change it.</p><input id="shareLink" aria-label="Scenario link" readonly class="wide" onclick="this.select()"><button class="primary wide" id="copyBtn" onclick="copyLink()">Copy share link</button><button class="wide" onclick="downloadSnapshot()">Download scenario file</button>':'<p>Reconnect all districts before sharing.</p>')+
 importControl())
 if(ok)$('#shareLink').value=planLink(P)
}
function downloadSnapshot(){download('json',JSON.stringify({...P,blocks:B.map(b=>b.id),results:calc(P),snapshot:encodePlan(P)}))}
