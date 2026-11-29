'use strict';
(function(){
'use strict';
/* ---------- dates & formatting (local calendar dates as YYYY-MM-DD) ---------- */
const pad=n=>String(n).padStart(2,'0');
const ymd=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const today=()=>ymd(new Date());
const toUTC=s=>new Date(s+'T00:00:00Z');
const addDays=(s,n)=>{const d=toUTC(s);d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)};
const dow=s=>toUTC(s).getUTCDay();
const fmtD=(s,o)=>toUTC(s).toLocaleDateString('en-GB',Object.assign({timeZone:'UTC'},o||{weekday:'short',day:'numeric',month:'short'}));
const longD=s=>fmtD(s,{weekday:'long',day:'numeric',month:'long',year:'numeric'});
const rangeDays=(a,b)=>{const r=[];for(let d=a;d<=b;d=addDays(d,1))r.push(d);return r};
const monthStart=s=>s.slice(0,7)+'-01';
const monthEnd=s=>{const d=toUTC(monthStart(s));d.setUTCMonth(d.getUTCMonth()+1);d.setUTCDate(0);return d.toISOString().slice(0,10)};
const addMonths=(s,n)=>{const d=toUTC(monthStart(s));d.setUTCMonth(d.getUTCMonth()+n);return d.toISOString().slice(0,10)};
const mins=t=>{const [h,m]=t.split(':').map(Number);return h*60+m};
const hhmm=m=>{m=((Math.round(m)%1440)+1440)%1440;return pad(Math.floor(m/60))+':'+pad(m%60)};
const dur=m=>{m=Math.round(m||0);const h=Math.floor(m/60),r=m%60;return h?h+'h'+(r?' '+r+'m':''):r+'m'};
const hrs=m=>Math.round(m/6)/10;
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const clone=o=>JSON.parse(JSON.stringify(o));
const safeColor=c=>/^#[0-9a-f]{6}$/i.test(c)?c:'#7d8b93';
const num=(v,d,min,max)=>{const n=Number(v);return v===''||v==null||!isFinite(n)?d:Math.min(max,Math.max(min,n))};

const STATUS={NS:'Not Started',IP:'In Progress',C:'Completed',S:'Skipped'};
const PRIO={H:'High',M:'Medium',L:'Low'};
const DEF_CATS=[['office','Office Work','#2a78d6',1],['qa','Software Quality Assurance (QA)','#1baf7a',1],['learn','Learning & Skill Development','#c98500',1],['english','English Speaking Practice','#d6336c',1],['ielts','IELTS Preparation','#6a55c8',1],['code','Programming & Automation','#0b8a8f',1],['research','Research & Study','#8c6d46',1],['fitness','Exercise & Fitness','#eb6834',1],['personal','Personal Development','#4f8a10',1],['family','Family & Personal Time','#c45ab3',0],['other','Other','#7d8b93',0]];
const DEF_HABITS=['Wake up on time','Read for 30 minutes','Practice English for 30 minutes','Learn programming for 1 hour','Exercise','Complete daily office tasks','Review daily progress'];
function defaultMeta(){return{profile:{name:'',title:'',goal:''},settings:{goalPct:80,goalHours:6,weekStart:0,theme:'system',autoActual:true},
 categories:DEF_CATS.map(c=>({id:c[0],name:c[1],color:c[2],productive:!!c[3]})),
 habits:DEF_HABITS.map((n,i)=>({id:'h'+i,name:n,days:[0,1,2,3,4,5,6],start:today(),end:null}))}}
const emptyState=()=>({meta:defaultMeta(),days:{},weeks:{}});
let S=emptyState();
const peek=d=>S.days[d]||{activities:[],habits:{},review:null};
const dayRec=d=>S.days[d]||(S.days[d]={activities:[],habits:{},review:null});
const cat=id=>S.meta.categories.find(c=>c.id===id)||S.meta.categories.find(c=>c.id==='other');
const acts=d=>peek(d).activities;
const allActs=()=>Object.keys(S.days).sort().flatMap(d=>S.days[d].activities);
function findAct(id){for(const d in S.days){const a=S.days[d].activities.find(x=>x.id===id);if(a)return a}return null}
const byTime=(a,b)=>a.date.localeCompare(b.date)||(a.start||'99').localeCompare(b.start||'99')||a.name.localeCompare(b.name);

/* ---------- calculations ---------- */
const actualOf=(a,now)=>(a.actual||0)+(a.timerStart?Math.max(0,((now||Date.now())-a.timerStart)/60000):0);
const unfinished=a=>(a.status==='NS'||a.status==='IP')&&!a.carriedTo;
function stats(list){
 const r={total:list.length,C:0,IP:0,NS:0,S:0,carried:0,planned:0,donePlanned:0,actual:0,prodActual:0,prodPlanned:0};
 for(const a of list){
  const est=a.est||0,act=actualOf(a),p=cat(a.cat).productive;
  if(a.carriedTo&&a.status!=='C')r.carried++;else r[a.status]++;
  r.planned+=est;r.actual+=act;
  if(p){r.prodActual+=act;r.prodPlanned+=est}
  if(a.status==='C')r.donePlanned+=est;
 }
 r.pending=r.NS;
 r.pct=r.planned>0?Math.round(r.donePlanned/r.planned*100):(r.total?Math.round(list.filter(a=>a.status==='C').length/r.total*100):0);
 return r;
}
function goalState(d){
 const s=stats(acts(d)),g=S.meta.settings;
 if(!s.total)return{key:'none',label:'No plan yet',s};
 if(s.pct>=g.goalPct&&s.prodActual>=g.goalHours*60-0.5)return{key:'met',label:'Goal achieved',s};
 return d<today()?{key:'missed',label:'Goal missed',s}:{key:'open',label:d>today()?'Upcoming':'In progress',s};
}
function interval(a){if(!a.start||!a.end)return null;const s=mins(a.start);let e=mins(a.end);if(e<=s)e+=1440;return[s,e]}
/* ids of activities that overlap on date d, including overnight spill from the day before */
function overlaps(d){
 const items=[];
 for(const a of acts(d)){const i=interval(a);if(i&&a.status!=='S')items.push([a,i[0],i[1]])}
 for(const a of acts(addDays(d,-1))){const i=interval(a);if(i&&i[1]>1440&&a.status!=='S')items.push([a,0,i[1]-1440])}
 const pairs=[],ids=new Set();
 for(let x=0;x<items.length;x++)for(let y=x+1;y<items.length;y++){
  const A=items[x],B=items[y],m=Math.min(A[2],B[2])-Math.max(A[1],B[1]);
  if(m>0){pairs.push([A[0],B[0],m]);ids.add(A[0].id);ids.add(B[0].id)}
 }
 return{pairs,ids};
}
const weekStartOf=d=>addDays(d,-((dow(d)-S.meta.settings.weekStart+7)%7));
const weekDays=d=>{const s=weekStartOf(d);return rangeDays(s,addDays(s,6))};
const habitDone=(h,d)=>!!peek(d).habits[h.id];
const habitDue=(h,d)=>habitDone(h,d)||(d>=h.start&&(!h.end||d<h.end)&&h.days.includes(dow(d)));
/* completion over days that were scheduled and have already arrived */
function habitRate(h,days){let due=0,done=0;const t=today();for(const d of days){if(d>t||!habitDue(h,d))continue;due++;if(habitDone(h,d))done++}return{due,done,pct:due?Math.round(done/due*100):null}}
function habitsRate(days){let due=0,done=0;for(const h of S.meta.habits){const r=habitRate(h,days);due+=r.due;done+=r.done}return{due,done,pct:due?Math.round(done/due*100):null}}
function streak(h){
 let d=today(),n=0;if(!habitDone(h,d))d=addDays(d,-1);
 const first=Object.keys(S.days).sort()[0]||h.start,limit=first<h.start?first:h.start;
 while(d>=limit){if(habitDone(h,d))n++;else if(habitDue(h,d))break;d=addDays(d,-1)}
 return n;
}

/* ---------- persistence ---------- */
const LS='dat.v1';
const Store={mode:'loading',db:null,col:null,dirty:new Set(),inflight:null,timer:null,busy:false,error:'',pendKey:'',demo:false};
const lsGet=k=>{try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}};
const lsSet=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch(e){return false}};
const lsDel=k=>{try{localStorage.removeItem(k)}catch(e){}};
const docKey=k=>k==='meta'?'meta':k;
function docBody(k){
 if(k==='meta')return{k,u:Date.now(),meta:S.meta};
 if(k.startsWith('d-')){const r=S.days[k.slice(2)]||peek('');return{k,u:Date.now(),data:r}}
 return{k,u:Date.now(),data:S.weeks[k.slice(2)]}
}
function applyDoc(b){
 if(!b||!b.k)return;
 if(b.k==='meta'){const d=defaultMeta();S.meta=Object.assign(d,clone(b.meta));S.meta.settings=Object.assign(defaultMeta().settings,S.meta.settings);S.meta.profile=Object.assign(defaultMeta().profile,S.meta.profile)}
 else if(b.k.startsWith('d-'))S.days[b.k.slice(2)]=Object.assign({activities:[],habits:{},review:null},clone(b.data));
 else if(b.k.startsWith('w-'))S.weeks[b.k.slice(2)]=clone(b.data);
}
function localDump(){const o={meta:docBody('meta')};for(const d in S.days)o['d-'+d]=docBody('d-'+d);for(const w in S.weeks)o['w-'+w]=docBody('w-'+w);return o}
/* every change goes through save(): written at once in this browser, then synced */
function save(...keys){
 if(Store.demo)return;
 keys.forEach(k=>Store.dirty.add(docKey(k)));
 if(Store.mode==='local'){
  if(lsSet(LS,localDump())){Store.dirty.clear();Store.error=''}else Store.error='This browser is blocking storage. Export a backup before closing.';
  paintSync();return;
 }
 if(Store.mode!=='cloud')return;
 journal();paintSync();clearTimeout(Store.timer);Store.timer=setTimeout(flush,500);
}
function journal(){const o={},keys=new Set(Store.dirty);if(Store.inflight)keys.add(Store.inflight);keys.forEach(k=>o[k]=docBody(k));if(keys.size)lsSet(Store.pendKey,o);else lsDel(Store.pendKey)}
async function flush(){
 if(Store.busy||Store.mode!=='cloud')return;
 Store.busy=true;
 try{
  while(Store.dirty.size){
   const k=Store.dirty.values().next().value;Store.dirty.delete(k);Store.inflight=k;
   try{await Store.col.doc(k).set(clone(docBody(k)));Store.error='';Store.inflight=null}
   catch(e){
    Store.inflight=null;Store.dirty.add(k);
    Store.error=e&&e.code==='quota_exceeded'?'Storage is full. Export a backup.':e&&e.code==='invalid_argument'?'This change could not be saved. You may have view-only access.':'Not synced yet. Retrying.';
    clearTimeout(Store.timer);Store.timer=setTimeout(flush,6000);break;
   }
   journal();paintSync();
  }
 }finally{Store.busy=false;paintSync()}
}
async function readAll(){
 const out=[];let last='';
 for(;;){
  let q=Store.col.orderBy('k').limit(1000);if(last)q=Store.col.where('k','>',last).orderBy('k').limit(1000);
  const snap=await q.get();snap.docs.forEach(d=>out.push(d.data()));
  if(snap.size<1000)return out;last=out[out.length-1].k;
 }
}
const within=(p,ms)=>Promise.race([p,new Promise((_,no)=>setTimeout(()=>no(new Error('timeout')),ms))]);
async function initStore(){
 let db=null,user=null,id=null;
 if(window.HOSTED){
  if(!window.TrackerCloud)throw{userMessage:'The sign-in library did not load. Check your connection or ad blocker, then reload.'};
  const c=await window.TrackerCloud.ready();db=c.db;id=c.id;
 }else if(window.claude&&window.claude.use){
  try{db=await window.claude.use('db');user=await window.claude.use('user');id=user?await user.id():null}catch(e){}
 }
 if(db&&id){
  Store.db=db;Store.col=db.collection('data/users/'+id);Store.pendKey=LS+'.pending.'+id;
  const began=Date.now(),docs=await within(readAll(),20000);Store.lastSync=began; /* a failed read must never be followed by writes */
  S=emptyState();docs.forEach(applyDoc);
  const remote={};docs.forEach(d=>remote[d.k]=d.u||0);
  const pend=lsGet(Store.pendKey)||{};
  for(const k in pend)if((pend[k].u||0)>(remote[k]||0)){applyDoc(pend[k]);Store.dirty.add(k)}
  Store.mode='cloud';
  if(!remote.meta)save('meta');else if(Store.dirty.size)flush();else lsDel(Store.pendKey);
 }else{
  S=emptyState();const o=lsGet(LS);if(o)Object.values(o).forEach(applyDoc);
  Store.mode='local';if(!o)save('meta');
 }
}
/* pick up edits made on another device when this tab comes back into view */
async function refreshRemote(){
 if(Store.mode!=='cloud'||Store.demo||Store.dirty.size||Store.busy)return false;
 try{
  if(Store.col.changedSince){ /* read only recent changes to stay inside the free quota; the day of margin covers clock differences */
   const began=Date.now(),snap=await within(Store.col.changedSince(Store.lastSync-86400000),15000);
   if(Store.dirty.size||Store.busy)return false;
   snap.docs.forEach(d=>applyDoc(d.data()));Store.lastSync=began;return snap.size>0}
  const docs=await within(readAll(),15000);if(Store.dirty.size||Store.busy)return false;
  const n=emptyState(),old=S;S=n;docs.forEach(applyDoc);if(!docs.length)S=old;return true}catch(e){return false}
}

/* ---------- actions on data ---------- */
function stopTimer(a){if(!a.timerStart)return 0;const m=Math.max(0,(Date.now()-a.timerStart)/60000);a.actual=(a.actual||0)+m;a.timerStart=null;a.src='timer';return m}
function startTimer(a){
 for(const o of allActs())if(o.timerStart&&o.id!==a.id){stopTimer(o);save('d-'+o.date)}
 if(a.src==='assumed'){a.actual=null}
 a.status='IP';a.timerStart=Date.now();a.src='timer';save('d-'+a.date);
}
function setStatus(a,st){
 let note='';
 if(st==='IP'){if(a.date===today()){startTimer(a);return'Timer started'}a.status='IP'}
 else{
  const ran=stopTimer(a);a.status=st;
  if(ran>720)note='The timer ran for '+dur(ran)+'. Check the actual time.';
  if(st==='C'&&a.actual==null&&S.meta.settings.autoActual){a.actual=a.est||0;a.src='assumed';note='Actual time set to the planned '+dur(a.est)+'. Edit it if different.'}
  if(st!=='C'&&a.src==='assumed'){a.actual=null;a.src=null}
 }
 save('d-'+a.date);return note;
}
function removeAct(a){
 const r=dayRec(a.date);r.activities=r.activities.filter(x=>x.id!==a.id);
 const keys=['d-'+a.date];
 for(const o of allActs()){
  if(o.carriedTo===a.id){o.carriedTo=a.carriedTo||null;keys.push('d-'+o.date)}
  if(o.carriedFrom===a.id){o.carriedFrom=a.carriedFrom||null;keys.push('d-'+o.date)}
 }
 save(...keys);
}
function putAct(a){
 const old=findAct(a.id);
 if(old&&old.date!==a.date){const r=dayRec(old.date);r.activities=r.activities.filter(x=>x.id!==a.id);save('d-'+old.date)}
 const r=dayRec(a.date),i=r.activities.findIndex(x=>x.id===a.id);
 if(i<0)r.activities.push(a);else r.activities[i]=a;
 save('d-'+a.date);
}
const carryTarget=a=>{const n=addDays(a.date,1);return n<today()?today():n};
/* the original stays on its own date as history; a linked copy holds the remaining work */
function carry(a,to){
 if(!unfinished(a))return null;
 stopTimer(a);
 const left=Math.round((a.est||0)-(a.actual||0));
 const n={id:uid(),name:a.name,cat:a.cat,date:to||carryTarget(a),start:a.start,end:'',est:left>0?left:(a.est||30),actual:null,priority:a.priority,status:'NS',notes:a.notes,timerStart:null,src:null,carriedFrom:a.id,carriedTo:null};
 if(n.start)n.end=hhmm(mins(n.start)+n.est);
 a.carriedTo=n.id;putAct(n);save('d-'+a.date);return n;
}
/* ---------- UI state ---------- */
const PAGES=[['today','Today'],['schedule','Schedule'],['activities','Activities'],['habits','Habits'],['week','Weekly plan'],['review','Daily review'],['reports','Reports'],['profile','Profile'],['options','Settings']];
const UI={page:'today',sel:today(),lastToday:today(),view:'list',month:monthStart(today()),q:'',range:'day',fcat:'',fprio:'',fstat:'',sort:'time',period:'week',hidx:null};
const $=s=>document.querySelector(s);
const opt=(v,l,cur)=>'<option value="'+esc(v)+'"'+(String(v)===String(cur)?' selected':'')+'>'+esc(l)+'</option>';
const catOpts=cur=>S.meta.categories.map(c=>opt(c.id,c.name,cur)).join('');
const dot=c=>'<span class="dot" style="background:'+safeColor(c)+'"></span>';
const empty=t=>'<div class="empty">'+t+'</div>';
const btn=(act,label,cls,data)=>'<button type="button" class="'+(cls||'')+'" data-act="'+act+'"'+(data!=null?' data-id="'+esc(data)+'"':'')+'>'+label+'</button>';
const kpi=(l,v,sub,cls,id)=>'<div class="kpi"><span>'+l+'</span><b class="'+(cls||'')+'"'+(id?' id="'+id+'"':'')+'>'+v+'</b>'+(sub?'<small>'+sub+'</small>':'')+'</div>';
const progress=p=>'<div class="bar"><i style="width:'+Math.min(100,p||0)+'%"></i></div>';
function dateNav(step){return'<div class="row">'+btn('shift','‹','',-step)+'<input type="date" id="seldate" aria-label="Date" value="'+UI.sel+'">'+btn('shift','›','',step)+btn('gotoday','Today')+'</div>'}
const header=(t,sub,right)=>'<div class="top"><div><h1>'+t+'</h1>'+(sub?'<p>'+sub+'</p>':'')+'</div>'+(right||'')+'</div>';

function itemHTML(a,o){
 o=o||{};const c=cat(a.cat),running=!!a.timerStart,over=o.over&&o.over.has(a.id);
 const time=a.start?a.start+(a.end?'–'+a.end:''):'No set time';
 const act=actualOf(a);
 return'<div class="item'+(a.status==='C'?' done':'')+'">'+
 '<input type="checkbox" aria-label="Mark completed" data-chg="check" data-id="'+a.id+'"'+(a.status==='C'?' checked':'')+'>'+
 '<div class="body">'+btn('edit',esc(a.name),'title',a.id)+
 '<div class="meta">'+(o.date?'<span>'+fmtD(a.date)+'</span>':'')+'<span>'+time+'</span><span>'+dot(c.color)+esc(c.name)+'</span><span class="chip p-'+a.priority+'">'+PRIO[a.priority]+'</span>'+
 '<span>Plan '+dur(a.est)+'</span>'+(running?'<span class="live" data-live="'+a.id+'">'+clock(act)+'</span>':(a.actual!=null?'<span>Actual '+(a.src==='assumed'?'≈':'')+dur(act)+'</span>':''))+
 (over?'<span class="bad">Overlaps</span>':'')+(a.carriedTo?'<span>Carried forward →</span>':'')+(a.carriedFrom?'<span>↪ Carried over</span>':'')+'</div>'+
 (a.notes?'<div class="muted">'+esc(a.notes)+'</div>':'')+'</div>'+
 '<div class="acts">'+(a.date===today()&&a.status!=='C'&&a.status!=='S'?btn('timer',running?'⏸ Pause':'▶ Start','sm',a.id):'')+
 '<select class="status" data-chg="status" data-id="'+a.id+'" aria-label="Status">'+Object.keys(STATUS).map(k=>opt(k,STATUS[k],a.status)).join('')+'</select>'+
 (unfinished(a)&&a.date<=today()?btn('carry','→ '+(carryTarget(a)===today()?'Today':carryTarget(a)===addDays(today(),1)?'Tomorrow':fmtD(carryTarget(a),{day:'numeric',month:'short'})),'sm',a.id):'')+
 btn('edit','Edit','sm ghost',a.id)+btn('del','Delete','sm ghost danger',a.id)+'</div></div>';
}
const clock=m=>{const s=Math.floor(m*60);return Math.floor(s/3600)+':'+pad(Math.floor(s/60)%60)+':'+pad(s%60)};
const listHTML=(l,o,none)=>l.length?l.map(a=>itemHTML(a,o)).join(''):empty(none);

function quickAdd(date){return'<form class="quick" data-form="quick" data-date="'+date+'"><input id="qname" required maxlength="140" placeholder="What will you do? Press Enter to add" aria-label="Activity name"><select id="qcat" aria-label="Category">'+catOpts(lsGet(LS+'.lastcat')||'office')+'</select><input type="time" id="qstart" aria-label="Start time"><input type="number" id="qdur" min="1" max="1440" value="30" aria-label="Planned minutes" title="Planned minutes"><button class="primary">Add</button></form>'}
function ribbon(d){
 const b=acts(d).map(a=>{const i=interval(a);if(!i)return'';return'<i title="'+esc(a.name+' '+a.start+'–'+a.end)+'" style="left:'+(i[0]/14.4)+'%;width:'+((Math.min(1440,i[1])-i[0])/14.4)+'%;background:'+safeColor(cat(a.cat).color)+'"></i>'}).join('');
 const n=new Date();
 return'<div class="ribbon" role="img" aria-label="Planned time across the day">'+b+(d===today()?'<i class="now" style="left:'+((n.getHours()*60+n.getMinutes())/14.4)+'%"></i>':'')+'</div><div class="hours"><span>00</span><span>06</span><span>12</span><span>18</span><span>24</span></div>';
}

const V={};
V.today=()=>{
 const d=today(),l=acts(d).slice().sort(byTime),g=goalState(d),s=g.s,o=overlaps(d),set=S.meta.settings;
 const old=allActs().filter(a=>a.date<d&&unfinished(a)),aim=S.meta.profile.goal;
 const hab=S.meta.habits.filter(h=>habitDue(h,d)),hdone=hab.filter(h=>habitDone(h,d)).length;
 return header(fmtD(d,{weekday:'long'})+', '+fmtD(d,{day:'numeric',month:'long',year:'numeric'}),(profileName()?'Hello, '+esc(profileName().split(' ')[0])+'. ':'')+'Your plan and progress for today',btn('add','+ New activity','primary',d))+
 (old.length?'<div class="banner"><span><b>'+old.length+'</b> unfinished from earlier days.</span><span class="row">'+btn('showold','Review them','sm')+btn('carryold','Move all to today','sm primary')+'</span></div>':'')+
 (aim&&!Store.demo?'<p class="muted" style="overflow-wrap:anywhere;margin-top:-8px"><b>My main goal:</b> '+esc(aim)+'</p>':'')+
 '<div class="stack"><div class="kpis">'+
 kpi('Planned activities',s.total,dur(s.planned)+' planned')+kpi('Completed',s.C,'','good')+kpi('Pending',s.pending,(s.S?s.S+' skipped':'')+(s.carried?' '+s.carried+' carried':''))+kpi('In progress',s.IP,'')+
 kpi('Productivity',s.pct+'%',dur(s.donePlanned)+' of '+dur(s.planned)+' done')+kpi('Productive hours','<span id="kprod">'+dur(s.prodActual)+'</span>','Target '+set.goalHours+'h')+
 kpi('Habits today',hdone+'/'+hab.length,'')+kpi('Daily goal',g.key==='met'?'✓ Met':g.key==='missed'?'Missed':g.key==='none'?'—':'Open',g.label,g.key==='met'?'good':'')+'</div>'+
 '<div class="card"><div class="head"><h2>Daily goal</h2><span class="muted">Need '+set.goalPct+'% productivity and '+set.goalHours+' productive hours</span></div><div class="cols"><div>Productivity '+s.pct+'% / '+set.goalPct+'%'+progress(set.goalPct?s.pct/set.goalPct*100:100)+'</div><div>Productive time '+dur(s.prodActual)+' / '+set.goalHours+'h'+progress(set.goalHours?s.prodActual/(set.goalHours*60)*100:100)+'</div></div><div style="margin-top:14px">'+ribbon(d)+'</div></div>'+
 '<div class="card"><h2>Quick add</h2>'+quickAdd(d)+'</div>'+
 '<div class="cols"><div class="card"><div class="head"><h2>Today’s activities</h2>'+(o.pairs.length?'<span class="bad">'+o.pairs.length+' time overlap'+(o.pairs.length>1?'s':'')+'</span>':'')+'</div>'+listHTML(l,{over:o.ids},'Nothing planned yet. Type your first activity in Quick add.')+'</div>'+
 '<div class="stack"><div class="card"><div class="head"><h2>Habits</h2>'+btn('nav','Weekly view','sm','habits')+'</div>'+(hab.length?hab.map(h=>'<label class="item"><input type="checkbox" data-chg="habit" data-id="'+h.id+'" data-date="'+d+'"'+(habitDone(h,d)?' checked':'')+'><span class="body">'+esc(h.name)+'</span></label>').join(''):empty('No habits due today.'))+'</div>'+
 '<div class="card"><h2>End of day</h2><p class="muted">'+(peek(d).review?'Today’s review has been started.':'Take five minutes to record what worked and what to change tomorrow.')+'</p>'+btn('openreview',peek(d).review?'Open review':'Write today’s review','',d)+'</div></div></div></div>';
};

V.schedule=()=>{
 const d=UI.sel,l=acts(d).slice().sort(byTime),o=overlaps(d),s=stats(l);
 const timed=l.filter(a=>interval(a)),untimed=l.filter(a=>!interval(a));
 let tl=empty('Add a start and end time to see activities on the timeline.');
 if(timed.length){
  const iv=timed.map(interval);
  const lo=Math.floor(Math.min(...iv.map(i=>i[0]))/60),hi=Math.min(24,Math.ceil(Math.max(...iv.map(i=>Math.min(1440,i[1])))/60));
  const H=64,height=Math.max(1,hi-lo)*H;
  /* lanes: blocks that collide visually sit side by side */
  let groups=[],cur=null;
  timed.map(a=>{const i=interval(a),top=(i[0]/60-lo)*H,h=Math.max(38,(Math.min(1440,i[1])-i[0])/60*H-2);return{a,top,h}}).sort((x,y)=>x.top-y.top).forEach(b=>{
   if(!cur||b.top>=cur.end){cur={end:0,lanes:[],items:[]};groups.push(cur)}
   let n=cur.lanes.findIndex(e=>b.top>=e);if(n<0){n=cur.lanes.length;cur.lanes.push(0)}
   cur.lanes[n]=b.top+b.h;cur.end=Math.max(cur.end,b.top+b.h);b.lane=n;cur.items.push(b);
  });
  let blocks='';
  groups.forEach(g=>g.items.forEach(b=>{const a=b.a,w=100/g.lanes.length;
   blocks+='<button class="block'+(o.ids.has(a.id)?' over':'')+(a.status==='C'?' done':'')+'" data-act="edit" data-id="'+a.id+'" style="top:'+b.top+'px;height:'+b.h+'px;left:calc('+(b.lane*w)+'% + 2px);width:calc('+w+'% - 4px);border-left-color:'+safeColor(cat(a.cat).color)+'"><b>'+(a.status==='C'?'✓ ':a.status==='IP'?'▶ ':a.status==='S'?'⊘ ':'')+esc(a.name)+'</b><br>'+a.start+'–'+a.end+' · plan '+dur(a.est)+' · actual '+(a.actual!=null||a.timerStart?dur(actualOf(a)):'—')+'</button>'}));
  let lines='';for(let h=lo;h<=hi;h++)lines+='<div class="hline" style="top:'+((h-lo)*H)+'px">'+pad(h%24)+':00</div>';
  const n=new Date(),nm=n.getHours()*60+n.getMinutes();
  tl='<div class="timeline" style="height:'+(height+18)+'px">'+lines+'<div class="blocks">'+blocks+'</div>'+(d===today()&&nm>=lo*60&&nm<=hi*60?'<div class="nowline" style="top:'+((nm/60-lo)*H)+'px"></div>':'')+'</div>';
 }
 const open=l.filter(unfinished);
 return header('Daily schedule',longD(d),dateNav(1))+'<div class="stack">'+
 '<div class="kpis">'+kpi('Planned time',dur(s.planned))+kpi('Actual time',dur(s.actual))+kpi('Difference',(s.actual-s.planned>0?'+':s.actual-s.planned<0?'−':'')+dur(Math.abs(s.actual-s.planned)),'Actual minus planned')+kpi('Overlaps',o.pairs.length,'',o.pairs.length?'bad':'')+'</div>'+
 (o.pairs.length?'<div class="card"><h2>Overlapping activities</h2>'+o.pairs.map(p=>'<div class="item"><span class="body"><b>'+esc(p[0].name)+'</b> and <b>'+esc(p[1].name)+'</b> overlap by '+dur(p[2])+'</span></div>').join('')+'</div>':'')+
 '<div class="cols"><div class="card"><div class="head"><h2>Timeline</h2>'+btn('add','+ Add','sm primary',d)+'</div>'+tl+(untimed.length?'<h3 style="margin-top:12px">Without a time</h3>'+listHTML(untimed,{},''):'')+'</div>'+
 '<div class="stack"><div class="card"><div class="head"><h2>Unfinished ('+open.length+')</h2>'+(open.length&&d<=today()?btn('carryday','Carry all forward','sm',d):'')+'</div>'+listHTML(open,{over:o.ids},'No unfinished tasks on this day.')+'</div>'+
 '<div class="card"><h2>Planned vs actual</h2>'+(l.length?'<div class="scroll"><table><tr><th>Activity</th><th>Planned</th><th>Actual</th><th>Status</th></tr>'+l.map(a=>'<tr><td>'+esc(a.name)+'</td><td>'+dur(a.est)+'</td><td>'+(a.actual!=null||a.timerStart?(a.src==='assumed'?'≈':'')+dur(actualOf(a)):'—')+'</td><td>'+STATUS[a.status]+(a.carriedTo?' · carried forward':'')+'</td></tr>').join('')+'</table></div>':empty('No activities.'))+'</div></div></div></div>';
};

function filtered(){
 let l=allActs();
 if(UI.range==='day')l=acts(UI.sel).slice();
 else if(UI.range==='week'){const w=weekDays(UI.sel);l=l.filter(a=>a.date>=w[0]&&a.date<=w[6])}
 else if(UI.range==='month')l=l.filter(a=>a.date.slice(0,7)===UI.sel.slice(0,7));
 const q=UI.q.trim().toLowerCase();
 l=l.filter(a=>(!q||(a.name+' '+(a.notes||'')+' '+cat(a.cat).name).toLowerCase().includes(q))&&(!UI.fcat||a.cat===UI.fcat)&&(!UI.fprio||a.priority===UI.fprio)&&(!UI.fstat||(UI.fstat==='open'?unfinished(a):a.status===UI.fstat)));
 const rank={H:0,M:1,L:2},sorts={time:byTime,newest:(a,b)=>byTime(b,a),priority:(a,b)=>rank[a.priority]-rank[b.priority]||byTime(a,b),name:(a,b)=>a.name.localeCompare(b.name),duration:(a,b)=>b.est-a.est,status:(a,b)=>a.status.localeCompare(b.status)||byTime(a,b)};
 return l.sort(sorts[UI.sort]);
}
function resultsHTML(){const l=filtered();return'<p class="muted">'+l.length+' activit'+(l.length===1?'y':'ies')+' · '+dur(stats(l).planned)+' planned · '+dur(stats(l).actual)+' actual'+(l.length>200?' · showing the first 200, narrow the filters to see others':'')+'</p>'+listHTML(l.slice(0,200),{date:UI.range!=='day'},'No activities match. Change the filters or add one.')}
function calendarHTML(){
 const m=UI.month,start=weekStartOf(m),end=addDays(weekStartOf(monthEnd(m)),6);
 return'<div class="head"><h2>'+fmtD(m,{month:'long',year:'numeric'})+'</h2><div class="row">'+btn('month','‹','sm',-1)+btn('month','›','sm',1)+'</div></div><div class="cal">'+
 weekDays(start).map(d=>'<div class="dow">'+fmtD(d,{weekday:'short'})+'</div>').join('')+
 rangeDays(start,end).map(d=>{const l=acts(d).slice().sort(byTime);return'<button class="day'+(d.slice(0,7)!==m.slice(0,7)?' other':'')+(d===today()?' today':'')+(d===UI.sel?' sel':'')+'" data-act="pickday" data-id="'+d+'" aria-label="'+longD(d)+', '+l.length+' activities"><b>'+Number(d.slice(8))+'</b>'+l.slice(0,3).map(a=>'<span class="ev" style="--c:'+safeColor(cat(a.cat).color)+';border-color:'+safeColor(cat(a.cat).color)+';background-color:transparent;box-shadow:inset 0 0 0 20px '+safeColor(cat(a.cat).color)+'22">'+esc(a.name)+'</span>').join('')+(l.length>3?'<small class="muted">+'+(l.length-3)+'</small>':'')+'</button>'}).join('')+'</div>';
}
V.activities=()=>{
 const top=header('Activities','Search and edit any date, past or future','<div class="row"><div class="tabs">'+['list','calendar'].map(v=>'<button data-act="view" data-id="'+v+'" aria-pressed="'+(UI.view===v)+'">'+(v==='list'?'List':'Calendar')+'</button>').join('')+'</div>'+btn('add','+ New activity','primary',UI.sel)+'</div>');
 if(UI.view==='calendar')return top+'<div class="stack"><div class="card">'+calendarHTML()+'</div><div class="card"><div class="head"><h2>'+longD(UI.sel)+'</h2>'+btn('add','+ Add on this day','sm',UI.sel)+'</div>'+listHTML(acts(UI.sel).slice().sort(byTime),{over:overlaps(UI.sel).ids},'No activities on this day.')+'</div></div>';
 const sel=(k,lbl,opts)=>'<select data-chg="filter" data-id="'+k+'" aria-label="'+lbl+'">'+opts+'</select>';
 return top+'<div class="stack"><div class="card stack"><div class="filters"><input type="search" id="search" placeholder="Search name, notes or category" value="'+esc(UI.q)+'" aria-label="Search">'+
 sel('range','Date range',opt('day','Selected day',UI.range)+opt('week','Selected week',UI.range)+opt('month','Selected month',UI.range)+opt('all','All history',UI.range))+
 sel('fcat','Category',opt('','All categories',UI.fcat)+catOpts(UI.fcat))+
 sel('fprio','Priority',opt('','All priorities',UI.fprio)+Object.keys(PRIO).map(k=>opt(k,PRIO[k],UI.fprio)).join(''))+
 sel('fstat','Status',opt('','All statuses',UI.fstat)+opt('open','Unfinished',UI.fstat)+Object.keys(STATUS).map(k=>opt(k,STATUS[k],UI.fstat)).join(''))+
 sel('sort','Sort by',[['time','Oldest first'],['newest','Newest first'],['priority','Priority'],['name','Name'],['duration','Longest'],['status','Status']].map(x=>opt(x[0],x[1],UI.sort)).join(''))+
 '</div>'+(UI.range!=='all'?dateNav(1):'')+'</div><div class="card" id="results">'+resultsHTML()+'</div></div>';
};

V.habits=()=>{
 const w=weekDays(UI.sel),hs=S.meta.habits.filter(h=>w.some(d=>habitDue(h,d))||!h.end),r=habitsRate(w),t=today();
 const trend=[];for(let i=7;i>=0;i--){const wd=weekDays(addDays(w[0],-7*i));trend.push({label:fmtD(wd[0],{day:'numeric',month:'short'}),v:[habitsRate(wd).pct||0]})}
 return header('Habit tracker','Week of '+fmtD(w[0])+' to '+fmtD(w[6]),dateNav(7))+'<div class="stack"><div class="card"><div class="head"><h2>Weekly completion: '+(r.pct==null?'—':r.pct+'%')+'</h2><span class="muted">'+r.done+' of '+r.due+' scheduled check-ins so far</span></div>'+progress(r.pct)+
 '<div class="scroll"><table class="habits"><tr><th>Habit</th>'+w.map(d=>'<th>'+fmtD(d,{weekday:'narrow'})+'<br>'+Number(d.slice(8))+'</th>').join('')+'<th>Week</th><th class="xs">Streak</th></tr>'+
 hs.map(h=>{const x=habitRate(h,w);return'<tr><td>'+btn('habitedit',esc(h.name),'title',h.id)+'</td>'+w.map(d=>'<td><input type="checkbox" data-chg="habit" data-id="'+h.id+'" data-date="'+d+'" aria-label="'+esc(h.name)+' on '+fmtD(d)+'"'+(habitDone(h,d)?' checked':'')+(d>t||(h.end&&d>=h.end&&!habitDone(h,d))?' disabled':'')+(!h.days.includes(dow(d))?' title="Not scheduled on this day" style="opacity:.4"':'')+'></td>').join('')+'<td><b>'+(x.pct==null?'—':x.pct+'%')+'</b></td><td class="xs">'+streak(h)+'</td></tr>'}).join('')+'</table></div></div>'+
 '<div class="card"><h2>Add a habit</h2><form class="row" data-form="habit"><input id="hname" class="grow" required maxlength="100" placeholder="For example: Revise 20 IELTS words" aria-label="Habit name"><button class="primary">Add habit</button></form><p class="muted">Select a habit’s name to rename it, choose its weekdays or stop tracking it. Faded boxes are unscheduled days. Ticking one counts as extra credit.</p></div>'+
 '<div class="card"><h2>Consistency, last 8 weeks</h2>'+barChart(trend,[{name:'Habit completion',color:'var(--accent)'}],{max:100,unit:'%'})+'</div></div>';
};

const weekRec=k=>S.weeks[k]||(S.weeks[k]={goals:[],achievements:''});
const peekWeek=k=>S.weeks[k]||{goals:[],achievements:''};
V.week=()=>{
 const w=weekDays(UI.sel),k=w[0],rec=peekWeek(k),l=w.flatMap(d=>acts(d)).sort(byTime),s=stats(l),t=today();
 const gd=rec.goals.filter(g=>g.done).length;
 const open=l.filter(a=>unfinished(a)&&a.date<t),up=l.filter(a=>unfinished(a)&&a.date>=t),done=l.filter(a=>a.status==='C');
 return header('Weekly plan',fmtD(w[0])+' to '+fmtD(w[6]),dateNav(7))+'<div class="stack"><div class="kpis">'+kpi('Weekly goals',gd+'/'+rec.goals.length,'achieved')+kpi('Tasks completed',s.C+'/'+s.total)+kpi('Weekly productivity',s.pct+'%')+kpi('Productive hours',dur(s.prodActual))+'</div>'+
 '<div class="cols"><div class="card"><div class="head"><h2>Weekly goals</h2>'+(rec.goals.some(g=>!g.done&&!g.moved)?btn('goalcarry','Copy open goals to next week','sm',k):'')+'</div>'+
 (rec.goals.length?rec.goals.map(g=>'<div class="item'+(g.done?' done':'')+'"><input type="checkbox" data-chg="goal" data-id="'+g.id+'" aria-label="Goal achieved"'+(g.done?' checked':'')+'><span class="body">'+esc(g.text)+(g.moved?' <small class="muted">(copied to next week)</small>':'')+'</span>'+btn('goaldel','Remove','sm ghost danger',g.id)+'</div>').join(''):empty('No goals for this week yet.'))+
 '<form class="row" data-form="goal"><input id="gtext" class="grow" required maxlength="200" placeholder="For example: Finish 3 IELTS mock tests" aria-label="New weekly goal"><button class="primary">Add goal</button></form></div>'+
 '<div class="card"><h2>Achievements this week</h2><textarea id="ach" rows="5" data-inp="ach" placeholder="Record wins and progress worth remembering" aria-label="Achievements">'+esc(rec.achievements)+'</textarea><p class="muted">'+done.length+' completed activities this week.</p>'+(done.length?'<details><summary>Show completed activities</summary><ul>'+done.map(a=>'<li>'+esc(a.name)+' <span class="muted">('+fmtD(a.date)+')</span></li>').join('')+'</ul></details>':'')+'</div></div>'+
 '<div class="card"><div class="head"><h2>Days</h2>'+btn('add','+ Add upcoming task','sm primary',w.find(d=>d>t)||(w[6]<t?addDays(t,1):w[6]))+'</div><div class="scroll"><table><tr><th>Day</th><th>Tasks</th><th>Done</th><th>Planned</th><th>Productivity</th><th></th></tr>'+w.map(d=>{const x=stats(acts(d));return'<tr><td>'+(d===t?'<b>':'')+fmtD(d)+(d===t?'</b>':'')+'</td><td>'+x.total+'</td><td>'+x.C+'</td><td>'+dur(x.planned)+'</td><td>'+(x.total?x.pct+'%':'—')+'</td><td class="row">'+btn('openday','Open','sm',d)+btn('add','Add','sm ghost',d)+'</td></tr>'}).join('')+'</table></div></div>'+
 '<div class="cols"><div class="card"><div class="head"><h2>Unfinished from past days ('+open.length+')</h2>'+(open.length?btn('carryweek','Carry all forward','sm',k):'')+'</div>'+listHTML(open,{date:true},'Nothing left behind.')+'</div><div class="card"><h2>Still to do ('+up.length+')</h2>'+listHTML(up,{date:true},'No upcoming tasks this week.')+'</div></div></div>';
};

const QUESTIONS=[['done','What did I accomplish today?'],['failed','What did I fail to complete?'],['learned','What did I learn today?'],['problems','What problems did I face?'],['improve','What can I improve tomorrow?']];
V.review=()=>{
 const d=UI.sel,r=peek(d).review||{},s=stats(acts(d)),prev=peek(addDays(d,-1)).review;
 const hist=Object.keys(S.days).filter(k=>S.days[k].review).sort().reverse().slice(0,60);
 return header('End-of-day review',longD(d),dateNav(1))+'<div class="stack">'+
 (prev&&prev.improve?'<div class="banner"><span><b>Yesterday you planned to improve:</b> '+esc(prev.improve)+'</span></div>':'')+
 '<div class="kpis">'+kpi('Productivity',s.pct+'%')+kpi('Completed',s.C+'/'+s.total)+kpi('Productive hours',dur(s.prodActual))+kpi('Rating',r.rating?r.rating+'/10':'—')+'</div>'+
 '<div class="card stack">'+QUESTIONS.map(q=>'<label class="f">'+q[1]+'<textarea id="rv-'+q[0]+'" rows="3" data-inp="review" data-id="'+q[0]+'" data-date="'+d+'">'+esc(r[q[0]]||'')+'</textarea></label>'+(q[0]==='done'||q[0]==='failed'?'<div style="margin-top:-8px">'+btn('fill','Fill from today’s records','sm',q[0])+'</div>':'')).join('')+
 '<div><h3>My overall daily rating (1–10)</h3><div class="ratings">'+[1,2,3,4,5,6,7,8,9,10].map(n=>'<button data-act="rate" data-id="'+n+'" class="'+(r.rating===n?'on':'')+'" aria-pressed="'+(r.rating===n)+'">'+n+'</button>').join('')+'</div></div><p class="muted">Your answers save as you type.</p></div>'+
 '<div class="card"><h2>Past reviews</h2>'+(hist.length?'<div class="scroll"><table><tr><th>Date</th><th>Rating</th><th>Productivity</th><th></th></tr>'+hist.map(k=>'<tr><td>'+fmtD(k)+'</td><td>'+(S.days[k].review.rating||'—')+'</td><td>'+stats(acts(k)).pct+'%</td><td>'+btn('openreview','Open','sm',k)+'</td></tr>').join('')+'</table></div>':empty('Your saved reviews will appear here.'))+'</div></div>';
};
/* ---------- charts (inline SVG, hover titles + data tables) ---------- */
function barChart(rows,series,o){
 o=o||{};const W=Math.max(300,Math.min(760,(window.innerWidth||800)-(window.innerWidth>1050?720:window.innerWidth>760?300:70))),H=200,L=34,B=20,T=12,n=rows.length;
 const totals=rows.map(r=>o.stack?r.v.reduce((a,b)=>a+b,0):Math.max(0,...r.v));
 let max=o.max||Math.max(1,...totals);if(!o.max){const step=max<=4?1:max<=10?2:max<=20?5:Math.ceil(max/40)*10;max=Math.ceil(max/step)*step}
 const y=v=>T+(H-T-B)*(1-v/max),gw=(W-L)/n;
 let g='';const ticks=max<=4?max:4;
 for(let i=0;i<=ticks;i++){const v=max*i/ticks;g+='<line class="grid" x1="'+L+'" x2="'+W+'" y1="'+y(v)+'" y2="'+y(v)+'"/><text x="'+(L-5)+'" y="'+(y(v)+4)+'" text-anchor="end">'+(Math.round(v*10)/10)+'</text>'}
 const every=Math.ceil(n/(W/52));
 rows.forEach((r,i)=>{
  const x0=L+i*gw,bw=o.stack?Math.min(28,gw*.68):Math.min(24,(gw*.72)/series.length),start=x0+(gw-(o.stack?bw:bw*series.length))/2;let acc=0;
  r.v.forEach((v,j)=>{if(v<=0)return;const base=o.stack?acc:0,top=y(base+v),h=Math.max(1,y(base)-top-(o.stack&&acc?1:0));acc+=v;
   g+='<rect x="'+(start+(o.stack?0:j*bw))+'" y="'+top+'" width="'+Math.max(1,bw-(o.stack?0:Math.min(2,bw*.2)))+'" height="'+h+'" rx="'+Math.min(2,bw/3)+'" style="fill:'+series[j].color+'"><title>'+esc(r.label+' · '+series[j].name+': '+v+(o.unit||''))+'</title></rect>'});
  if(i%every===0)g+='<text x="'+(x0+gw/2)+'" y="'+(H-4)+'" text-anchor="middle">'+esc(r.short||r.label)+'</text>';
 });
 return'<div class="chart">'+(series.length>1?'<div class="legend">'+series.map(s=>'<span><span class="dot" style="background:'+s.color+'"></span>'+s.name+'</span>').join('')+'</div>':'')+'<svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+esc(series.map(s=>s.name).join(', '))+' by period">'+g+'</svg></div>';
}
function hBars(rows,none){
 if(!rows.length)return empty(none);
 const max=Math.max(...rows.map(r=>r.v),1);
 return rows.map(r=>'<div class="hbar"><span>'+(r.color?dot(r.color):'')+esc(r.label)+'</span><div class="bar"><i style="width:'+(r.v/(r.max||max)*100)+'%;background:'+(r.color?safeColor(r.color):'var(--accent)')+'"></i></div><b>'+r.text+'</b></div>').join('');
}
function periodDays(){return UI.period==='day'?[UI.sel]:UI.period==='week'?weekDays(UI.sel):rangeDays(monthStart(UI.sel),monthEnd(UI.sel))}
function categoryRows(l){
 return S.meta.categories.map(c=>{const x=l.filter(a=>cat(a.cat).id===c.id);return{c,n:x.length,planned:x.reduce((t,a)=>t+a.est,0),actual:x.reduce((t,a)=>t+actualOf(a),0)}}).filter(r=>r.n);
}
function summarise(days){
 const l=days.flatMap(d=>acts(d)),s=stats(l),planned=days.filter(d=>acts(d).length);
 const met=days.filter(d=>d<=today()&&goalState(d).key==='met').length;
 const ratings=days.map(d=>peek(d).review&&peek(d).review.rating).filter(Boolean);
 return{l,s,activeDays:planned.length,met,habit:habitsRate(days),rating:ratings.length?(ratings.reduce((a,b)=>a+b,0)/ratings.length).toFixed(1):null};
}
function insights(days,x){
 const out=[],past=days.filter(d=>d<=today()&&acts(d).length);
 if(past.length>1){const best=past.reduce((a,b)=>stats(acts(b)).pct>stats(acts(a)).pct?b:a);out.push('Strongest day: '+fmtD(best)+' at '+stats(acts(best)).pct+'% productivity.')}
 const timed=x.l.filter(a=>a.status==='C'&&a.actual!=null&&a.src!=='assumed'&&a.est>0);
 if(timed.length){const e=timed.reduce((t,a)=>t+a.est,0),ac=timed.reduce((t,a)=>t+a.actual,0),p=Math.round((ac/e-1)*100);out.push('Across '+timed.length+' completed task'+(timed.length>1?'s':'')+' with logged time, you used '+(Math.abs(p)<5?'about what you planned.':Math.abs(p)+'% '+(p>0?'more':'less')+' time than planned.'))}
 const assumed=x.l.filter(a=>a.src==='assumed').length;
 if(assumed)out.push(assumed+' completed task'+(assumed>1?'s use':' uses')+' the planned time as actual time. Use the timer or edit them for better accuracy.');
 const miss={};x.l.filter(a=>a.date<today()&&a.status!=='C').forEach(a=>miss[a.cat]=(miss[a.cat]||0)+1);
 const m=Object.keys(miss).sort((a,b)=>miss[b]-miss[a])[0];
 if(m)out.push('Most often left incomplete: '+cat(m).name+' ('+miss[m]+').');
 const hb=S.meta.habits.map(h=>({h,r:habitRate(h,days)})).filter(o=>o.r.due>=3).sort((a,b)=>a.r.pct-b.r.pct)[0];
 if(hb&&hb.r.pct<70)out.push('Habit needing attention: '+hb.h.name+' ('+hb.r.pct+'%).');
 return out;
}
V.reports=()=>{
 const days=periodDays(),x=summarise(days),s=x.s,p=UI.period;
 const title=p==='day'?longD(UI.sel):p==='week'?fmtD(days[0])+' to '+fmtD(days[6]):fmtD(UI.sel,{month:'long',year:'numeric'});
 const lab=d=>({label:fmtD(d),short:p==='month'?String(Number(d.slice(8))):fmtD(d,{weekday:'short'})});
 const chartDays=p==='day'?weekDays(UI.sel):days;
 const rows=f=>chartDays.map(d=>Object.assign(lab(d),{v:f(stats(acts(d)),d)}));
 const cr=categoryRows(x.l),totalAct=cr.reduce((t,r)=>t+r.actual,0);
 const sched=cr.slice().sort((a,b)=>b.actual-a.actual||b.planned-a.planned);
 const ins=insights(days,x);
 let weekly='';
 if(p==='month'){const wk={};days.forEach(d=>(wk[weekStartOf(d)]=wk[weekStartOf(d)]||[]).push(d));
  weekly='<div class="card"><h2>Week by week</h2><div class="scroll"><table><tr><th>Week (days in month)</th><th>Completed</th><th>Productivity</th><th>Productive time</th><th>Habits</th></tr>'+Object.values(wk).map(ds=>{const y=summarise(ds);return'<tr><td>'+fmtD(ds[0],{day:'numeric',month:'short'})+' – '+fmtD(ds[ds.length-1],{day:'numeric',month:'short'})+'</td><td>'+y.s.C+'/'+y.s.total+'</td><td>'+(y.s.total?y.s.pct+'%':'—')+'</td><td>'+dur(y.s.prodActual)+'</td><td>'+(y.habit.pct==null?'—':y.habit.pct+'%')+'</td></tr>'}).join('')+'</table></div></div>'}
 const ctx=p==='day'?'<p class="muted">Charts show the whole week for context.</p>':'';
 return header('Reports & analytics',title,'<div class="tabs">'+[['day','Daily'],['week','Weekly'],['month','Monthly']].map(t=>'<button data-act="period" data-id="'+t[0]+'" aria-pressed="'+(p===t[0])+'">'+t[1]+'</button>').join('')+'</div>')+
 '<div class="stack"><div class="row between">'+(p==='month'?'<div class="row">'+btn('rmonth','‹','',-1)+'<b>'+title+'</b>'+btn('rmonth','›','',1)+btn('gotoday','This month')+'</div>':dateNav(p==='week'?7:1))+'<div class="row">'+btn('csv','Export CSV')+btn('xlsx','Export Excel','primary')+'</div></div>'+
 '<div class="kpis">'+kpi('Productivity',s.pct+'%',dur(s.donePlanned)+' of '+dur(s.planned))+kpi('Completed',s.C+'/'+s.total,s.pending+' pending, '+s.IP+' in progress')+kpi('Productive hours',dur(s.prodActual),'Planned '+dur(s.prodPlanned))+
 (p==='day'?kpi('Daily goal',goalState(UI.sel).label,''):kpi('Goal days',x.met+'/'+x.activeDays,'met of days with a plan'))+
 kpi('Habit consistency',x.habit.pct==null?'—':x.habit.pct+'%',x.habit.done+' of '+x.habit.due)+kpi('Average rating',x.rating?x.rating+'/10':'—','')+kpi('All actual time',dur(s.actual),'every category')+kpi('Skipped / carried',s.S+' / '+s.carried,'')+'</div>'+
 (ins.length?'<div class="card"><h2>What the records show</h2><ul>'+ins.map(i=>'<li>'+esc(i)+'</li>').join('')+'</ul></div>':'')+ctx+
 '<div class="cols"><div class="card"><h2>Daily productivity (%)</h2>'+barChart(rows(y=>[y.pct]),[{name:'Productivity',color:'var(--accent)'}],{max:100,unit:'%'})+'</div>'+
 '<div class="card"><h2>Planned vs actual working hours</h2>'+barChart(rows(y=>[hrs(y.prodPlanned),hrs(y.prodActual)]),[{name:'Planned',color:'var(--s1)'},{name:'Actual',color:'var(--s2)'}],{unit:'h'})+'</div>'+
 '<div class="card"><h2>Completed vs pending (tasks)</h2>'+barChart(rows(y=>[y.C,y.IP,y.NS,y.S,y.carried]),[['Completed','done'],['In progress','prog'],['Pending','todo'],['Skipped','skip'],['Carried forward','carry']].map(a=>({name:a[0],color:'var(--c-'+a[1]+')'})),{stack:true})+'</div>'+
 '<div class="card"><h2>Time by category (actual)</h2>'+hBars(sched.map(r=>({label:r.c.name,color:r.c.color,v:r.actual,text:dur(r.actual)+(totalAct?' · '+Math.round(r.actual/totalAct*100)+'%':'')})),'No activities in this period.')+'</div>'+
 '<div class="card"><h2>Category details</h2>'+(cr.length?'<div class="scroll"><table><tr><th>Category</th><th>Tasks</th><th>Planned</th><th>Actual</th></tr>'+sched.map(r=>'<tr><td>'+dot(r.c.color)+esc(r.c.name)+'</td><td>'+r.n+'</td><td>'+dur(r.planned)+'</td><td>'+dur(r.actual)+'</td></tr>').join('')+'</table></div>':empty('No activities in this period.'))+'</div>'+
 '<div class="card"><h2>Habit consistency</h2>'+hBars(S.meta.habits.map(h=>({h,r:habitRate(h,days)})).filter(o=>o.r.due).map(o=>({label:o.h.name,v:o.r.pct,max:100,text:o.r.pct+'% ('+o.r.done+'/'+o.r.due+')'})),'No habits were due in this period.')+'</div></div>'+weekly+
 (p==='day'?'<div class="card"><h2>Activity record</h2>'+listHTML(acts(UI.sel).slice().sort(byTime),{},'No activities recorded on this day.')+'</div>':'')+
 '<details class="card"><summary>Daily figures as a table</summary><div class="scroll"><table><tr><th>Date</th><th>Done</th><th>Pending</th><th>Productivity</th><th>Planned work</th><th>Actual work</th></tr>'+chartDays.map(d=>{const y=stats(acts(d));return'<tr><td>'+fmtD(d)+'</td><td>'+y.C+'</td><td>'+y.pending+'</td><td>'+(y.total?y.pct+'%':'—')+'</td><td>'+dur(y.prodPlanned)+'</td><td>'+dur(y.prodActual)+'</td></tr>'}).join('')+'</table></div></details>'+
 '<p class="muted">Productivity = planned minutes of completed activities ÷ all planned minutes, including skipped and carried ones. Working hours count only categories marked productive in Settings. A carried task counts in the plan of each day it was scheduled. Habit rates count scheduled days up to today.</p></div>';
};

/* ---------- export: CSV and a real .xlsx workbook ---------- */
const round=m=>Math.round(m*100)/100;
function activityRows(l){return[['Date','Day','Activity','Category','Start','End','Planned (min)','Actual (min)','Actual source','Priority','Status','Carried forward','Notes']].concat(l.map(a=>[a.date,fmtD(a.date,{weekday:'long'}),a.name,cat(a.cat).name,a.start||'',a.end||'',a.est,a.actual!=null||a.timerStart?round(actualOf(a)):'',a.actual!=null||a.timerStart?(a.src||'manual'):'',PRIO[a.priority],STATUS[a.status],a.carriedTo?'Yes':'',a.notes||'']))}
function reportSheets(days){
 const l=days.flatMap(d=>acts(d)).sort(byTime),hs=S.meta.habits;
 const daily=[['Date','Planned tasks','Completed','Pending','In progress','Skipped','Carried forward','Productivity %','Planned hours','Actual hours','Planned working hours','Productive hours','Goal','Habits done','Habits due','Rating']].concat(days.map(d=>{const g=goalState(d),s=g.s,h=habitsRate([d]);return[d,s.total,s.C,s.pending,s.IP,s.S,s.carried,s.total?s.pct:'',round(s.planned/60),round(s.actual/60),round(s.prodPlanned/60),round(s.prodActual/60),g.label,h.done,h.due,(peek(d).review&&peek(d).review.rating)||'']}));
 const cats=[['Category','Tasks','Planned hours','Actual hours']].concat(categoryRows(l).map(r=>[r.c.name,r.n,round(r.planned/60),round(r.actual/60)]));
 const habits=[['Habit','Done','Due','Consistency %'].concat(days)].concat(hs.map(h=>{const r=habitRate(h,days);return[h.name,r.done,r.due,r.pct==null?'':r.pct].concat(days.map(d=>habitDone(h,d)?'Yes':''))}));
 const reviews=[['Date','Rating'].concat(QUESTIONS.map(q=>q[1]))].concat(days.filter(d=>peek(d).review).map(d=>{const r=peek(d).review;return[d,r.rating||''].concat(QUESTIONS.map(q=>r[q[0]]||''))}));
 const wk=[...new Set(days.map(weekStartOf))];
 const goals=[['Week starting','Goal','Achieved','Week achievements']].concat(wk.flatMap(k=>{const r=peekWeek(k);const g=r.goals.map((g,i)=>[k,g.text,g.done?'Yes':'No',i?'':r.achievements]);return g.length?g:(r.achievements?[[k,'','',r.achievements]]:[])}));
 return[['Daily summary',daily],['Activities',activityRows(l)],['Categories',cats],['Habits',habits],['Reviews',reviews],['Weekly goals',goals]];
}
function toCSV(rows){return'\ufeff'+rows.map(r=>r.map(v=>{let s=String(v==null?'':v);if(typeof v==='string'&&/^[=+\-@\t\r]/.test(s))s="'"+s;return/[",\n\r]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s}).join(',')).join('\r\n')}
const CRC=(()=>{const t=[];for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})();
const crc32=b=>{let c=0xffffffff;for(let i=0;i<b.length;i++)c=CRC[(c^b[i])&255]^(c>>>8);return(c^0xffffffff)>>>0};
function zip(files){
 const enc=new TextEncoder(),parts=[],cen=[];let off=0;
 const u=(n,len)=>{const a=[];for(let i=0;i<len;i++)a.push((n>>>(8*i))&255);return a};
 for(const[name,text]of files){
  const nm=enc.encode(name),data=enc.encode(text),crc=crc32(data);
  const common=[...u(20,2),...u(0x800,2),...u(0,2),...u(0,2),...u(33,2),...u(crc,4),...u(data.length,4),...u(data.length,4),...u(nm.length,2),...u(0,2)];
  const loc=new Uint8Array([...u(0x04034b50,4),...common]);parts.push(loc,nm,data);
  cen.push(new Uint8Array([...u(0x02014b50,4),...u(20,2),...common,...u(0,2),...u(0,2),...u(0,2),...u(0,4),...u(off,4)]),nm);
  off+=loc.length+nm.length+data.length;
 }
 const size=cen.reduce((t,a)=>t+a.length,0);
 return new Blob([...parts,...cen,new Uint8Array([...u(0x06054b50,4),...u(0,4),...u(files.length,2),...u(files.length,2),...u(size,4),...u(off,4),...u(0,2)])],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
}
const xml=s=>esc(String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ud800-\udfff\ufffe\uffff]/gu,''));
const colName=i=>(i>=26?colName(Math.floor(i/26)-1):'')+String.fromCharCode(65+i%26);
function makeXLSX(sheets){
 const NS='http://schemas.openxmlformats.org/spreadsheetml/2006/main',R='http://schemas.openxmlformats.org/officeDocument/2006/relationships',head='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
 const files=[['[Content_Types].xml',head+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'+sheets.map((s,i)=>'<Override PartName="/xl/worksheets/sheet'+(i+1)+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('')+'</Types>'],
 ['_rels/.rels',head+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="'+R+'/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
 ['xl/workbook.xml',head+'<workbook xmlns="'+NS+'" xmlns:r="'+R+'"><sheets>'+sheets.map((s,i)=>'<sheet name="'+xml(s[0])+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>').join('')+'</sheets></workbook>'],
 ['xl/_rels/workbook.xml.rels',head+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+sheets.map((s,i)=>'<Relationship Id="rId'+(i+1)+'" Type="'+R+'/worksheet" Target="worksheets/sheet'+(i+1)+'.xml"/>').join('')+'<Relationship Id="rId'+(sheets.length+1)+'" Type="'+R+'/styles" Target="styles.xml"/></Relationships>'],
 ['xl/styles.xml',head+'<styleSheet xmlns="'+NS+'"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="2"><xf xfId="0"/><xf xfId="0" fontId="1" applyFont="1"/></cellXfs></styleSheet>']];
 sheets.forEach((s,i)=>{const rows=s[1],n=rows[0].length;
  files.push(['xl/worksheets/sheet'+(i+1)+'.xml',head+'<worksheet xmlns="'+NS+'"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>'+rows[0].map((h,c)=>'<col min="'+(c+1)+'" max="'+(c+1)+'" width="'+Math.min(50,Math.max(12,...rows.slice(0,300).map(r=>String(r[c]==null?'':r[c]).length+2)))+'" customWidth="1"/>').join('')+'</cols><sheetData>'+
  rows.map((r,y)=>'<row r="'+(y+1)+'">'+r.map((v,c)=>{const ref=colName(c)+(y+1),st=y?'':' s="1"';return typeof v==='number'?'<c r="'+ref+'"'+st+'><v>'+v+'</v></c>':'<c r="'+ref+'"'+st+' t="inlineStr"><is><t xml:space="preserve">'+xml(String(v==null?'':v).slice(0,32000))+'</t></is></c>'}).join('')+'</row>').join('')+'</sheetData><autoFilter ref="A1:'+colName(n-1)+rows.length+'"/></worksheet>']);
 });
 return zip(files);
}
async function saveFile(filename,data){
 if(window.claude&&window.claude.use){
  const dl=await window.claude.use('downloads');
  if(!dl){toast('Downloads aren’t available in this view. Open the page in a browser.');return}
  try{await dl.save({filename,data});toast('Saved '+filename)}catch(e){if(!e||e.code!=='declined')toast('The file could not be saved ('+((e&&e.code)||'unavailable')+').')}
  return;
 }
 const url=URL.createObjectURL(data instanceof Blob?data:new Blob([data])),a=document.createElement('a');
 a.href=url;a.download=filename;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
}
const allDates=()=>{const k=Object.keys(S.days).concat(today()).sort();return rangeDays(k[0],k[k.length-1])};
/* ---------- profile & account ---------- */
const account=()=>window.HOSTED&&window.TrackerCloud?window.TrackerCloud.user():null;
const profileName=()=>(!Store.demo&&(S.meta.profile.name||(account()&&account().name)))||'';
function avatar(size){
 const u=account(),n=profileName()||(u&&u.email)||'Me';
 const initials=n.trim().split(/\s+/).slice(0,2).map(w=>Array.from(w)[0]||'').join('').toUpperCase();
 const photo=u&&!Store.demo&&/^https:\/\//.test(u.photo)?'<img src="'+esc(u.photo)+'" alt="" referrerpolicy="no-referrer">':'';
 return'<span class="avatar" style="width:'+size+'px;height:'+size+'px;font-size:'+Math.round(size*.36)+'px" aria-hidden="true">'+esc(initials)+photo+'</span>';
}
/* a photo that fails to load is removed so the initials show */
document.addEventListener('error',e=>{if(e.target.tagName==='IMG'&&e.target.parentElement.classList.contains('avatar'))e.target.remove()},true);
function accountChip(){
 const u=account();
 return'<button type="button" class="chipuser" data-act="nav" data-id="profile" aria-label="Open your profile">'+avatar(34)+'<span class="who"><b>'+esc(profileName()||'Your profile')+'</b><small>'+esc(Store.demo?'Sample data':u?u.email:'')+'</small></span></button>';
}
V.profile=()=>{
 const u=account(),p=S.meta.profile,l=allActs(),s=stats(l);
 const tracked=Object.keys(S.days).filter(d=>acts(d).length||Object.keys(peek(d).habits).length||peek(d).review);
 const reviews=tracked.filter(d=>peek(d).review).length;
 const since=u&&u.created&&!Store.demo?ymd(new Date(u.created)):'';
 return header('Profile','Your details and progress so far')+'<div class="stack">'+
 '<div class="card row">'+avatar(64)+'<div class="grow" style="overflow-wrap:anywhere"><h2>'+esc(profileName()||'Add your name')+'</h2>'+(p.title?'<div>'+esc(p.title)+'</div>':'')+(u&&!Store.demo?'<div class="muted">'+esc(u.email)+'</div>':'')+(since?'<div class="muted">Member since '+fmtD(since,{day:'numeric',month:'long',year:'numeric'})+'</div>':'')+'</div>'+(u?btn('signout','Sign out','danger'):'')+'</div>'+
 '<div class="kpis">'+kpi('Days tracked',tracked.length)+kpi('Tasks completed',s.C,'of '+s.total+' recorded')+kpi('Productive time',dur(s.prodActual),'all history')+kpi('Daily reviews',reviews)+'</div>'+
 '<div class="cols"><div class="card"><h2>Edit profile</h2><form data-form="profile" class="stack">'+
 '<label class="f">Display name<input id="pf-name" maxlength="60" value="'+esc(p.name)+'" placeholder="'+esc((u&&!Store.demo&&u.name)||'Your name')+'"></label>'+
 '<label class="f">Job title or role<input id="pf-title" maxlength="80" value="'+esc(p.title)+'" placeholder="For example: QA Engineer"></label>'+
 '<label class="f">My main goal<textarea id="pf-goal" rows="3" maxlength="500" placeholder="What are you working toward?">'+esc(p.goal)+'</textarea></label>'+
 '<div><button class="primary">Save profile</button></div></form></div>'+
 '<div class="card stack"><h2>Account</h2>'+(u?'<p class="muted">You sign in with Google. Your name and photo start from your Google account. Changing the display name here does not change your Google account.</p><p class="muted">On a shared computer, sign out of this app and also sign out of Google in the browser.</p><div class="row">'+btn('signout','Sign out','danger')+btn('nav','Settings and backup','','options')+'</div>':'<p class="muted">This copy has no sign-in. Account options appear on your hosted site.</p><div>'+btn('nav','Settings and backup','','options')+'</div>')+'</div></div></div>';
};
async function leave(){
 try{await window.TrackerCloud.signOut()}catch(e){toast('Sign out failed. Try again.')}
}
async function signOutFlow(){
 const waiting=()=>Store.dirty.size||Store.busy;
 if(waiting()&&navigator.onLine){clearTimeout(Store.timer);flush();for(let i=0;i<30&&waiting();i++)await new Promise(r=>setTimeout(r,100))}
 const ask=()=>confirmBox(waiting()?'Some changes have not reached the database yet. They stay in this browser and sync when you sign in here again with the same account. Sign out anyway?':'Sign out of your account on this device?',waiting()?'Sign out anyway':'Sign out',leave);
 ask();
}
/* ---------- settings ---------- */
V.options=()=>{
 const g=S.meta.settings;
 return header('Settings','Goals, categories, appearance and your data')+'<div class="stack"><div class="cols">'+
 '<div class="card stack"><h2>Goals and preferences</h2><div class="form">'+
 '<label class="f">Daily productivity target (%)<input type="number" min="1" max="100" data-chg="setting" data-id="goalPct" value="'+g.goalPct+'"></label>'+
 '<label class="f">Daily productive hours target<input type="number" min="0" max="24" step="0.5" data-chg="setting" data-id="goalHours" value="'+g.goalHours+'"></label>'+
 '<label class="f">Week starts on<select data-chg="setting" data-id="weekStart">'+opt(6,'Saturday',g.weekStart)+opt(0,'Sunday',g.weekStart)+opt(1,'Monday',g.weekStart)+'</select></label>'+
 '<label class="f">Appearance<select data-chg="setting" data-id="theme">'+opt('system','Match device',g.theme)+opt('light','Light',g.theme)+opt('dark','Dark',g.theme)+'</select></label></div>'+
 '<label class="row"><input type="checkbox" data-chg="setting" data-id="autoActual"'+(g.autoActual?' checked':'')+'><span class="grow">When I complete a task with no logged time, use the planned time as actual (marked ≈)</span></label></div>'+
 '<div class="card stack"><h2>Your data</h2><p class="muted">'+(window.HOSTED?'Records are saved to your Firebase database. Signed in as '+esc(window.TrackerCloud.email())+'.':Store.mode==='cloud'?'Records are saved to this page’s database in your private user space.':'Records are saved in this browser only. Clearing site data erases them, so download a backup regularly.')+' '+allActs().length+' activities stored.</p><div class="row">'+btn('allxlsx','Export all history (Excel)')+btn('allcsv','All activities (CSV)')+btn('backup','Download backup (JSON)','primary')+(window.HOSTED?btn('signout','Sign out'):'')+'</div><label class="f">Restore from a backup<input type="file" id="restore" accept=".json,application/json"></label>'+(Store.demo?'':'<div>'+btn('demo','Preview with sample data','sm')+'<p class="muted">Sample data is never saved.</p></div>')+'</div></div>'+
 '<div class="card"><h2>Categories</h2><p class="muted">“Productive” categories count toward productive and working hours. You can delete any category except “Other”, which is the fallback.</p><div>'+S.meta.categories.map(c=>'<div class="catrow"><input type="color" data-chg="cat" data-id="'+c.id+'" data-f="color" value="'+safeColor(c.color)+'" aria-label="Colour of '+esc(c.name)+'"><input class="catname" data-chg="cat" data-id="'+c.id+'" data-f="name" value="'+esc(c.name)+'" maxlength="60" aria-label="Category name"><label class="row"><input type="checkbox" data-chg="cat" data-id="'+c.id+'" data-f="productive"'+(c.productive?' checked':'')+'>Productive</label>'+(c.id==='other'?'<small class="muted catend">Required</small>':btn('catdel','Delete','sm danger catend',c.id))+'</div>').join('')+'</div>'+
 (missingDefaults().length?'<div style="margin-top:10px">'+btn('catrestore','Restore deleted default categories ('+missingDefaults().length+')','sm')+'</div>':'')+
 '<form class="row" data-form="cat" style="margin-top:10px"><input id="cname" class="grow" required maxlength="60" placeholder="New category name" aria-label="New category name"><input type="color" id="ccolor" value="#3d7ea6" aria-label="Colour"><label class="row"><input type="checkbox" id="cprod" checked>Productive</label><button class="primary">Create category</button></form></div></div>';
};

/* defaults that were deleted and whose name has not been reused */
const missingDefaults=()=>DEF_CATS.filter(d=>!S.meta.categories.some(c=>c.id===d[0]||c.name.toLowerCase()===d[1].toLowerCase()));
function categoryDelete(id){
 const c=S.meta.categories.find(x=>x.id===id);if(!c||id==='other')return;
 const used=allActs().filter(a=>a.cat===id);
 openModal('<h2>Delete category</h2><p style="overflow-wrap:anywhere">Delete <b>'+esc(c.name)+'</b>?</p>'+
  (used.length?'<label class="f">Move its '+used.length+' activit'+(used.length===1?'y':'ies')+' to<select id="catmove">'+S.meta.categories.filter(x=>x.id!==id).map(x=>opt(x.id,x.name,'other')).join('')+'</select></label><p class="muted">Past records and reports will show the new category. Productive hours can change if the two categories are set differently.</p>':'<p class="muted">No activities use this category.</p>')+
  '<div class="row" style="justify-content:flex-end">'+btn('close','Cancel')+'<button type="button" class="primary" id="yes">Delete category</button></div>');
 $('#yes').onclick=()=>{
  const to=used.length?$('#catmove').value:'other',keys=new Set(['meta']);
  allActs().filter(a=>a.cat===id).forEach(a=>{a.cat=to;keys.add('d-'+a.date)});
  S.meta.categories=S.meta.categories.filter(x=>x.id!==id);
  if(UI.fcat===id)UI.fcat='';
  save(...keys);closeModal();render();toast('Category deleted');
 };
}

/* ---------- rendering ---------- */
const hostTheme=document.documentElement.getAttribute('data-theme');
function applyTheme(){const t=S.meta.settings.theme,el=document.documentElement;if(t==='system'){if(hostTheme)el.setAttribute('data-theme',hostTheme);else el.removeAttribute('data-theme')}else el.setAttribute('data-theme',t)}
const isDark=()=>{const a=document.documentElement.getAttribute('data-theme');return a?a==='dark':matchMedia('(prefers-color-scheme: dark)').matches};
function paintSync(){
 const e=$('#sync');if(!e)return;
 e.textContent=Store.demo?'Sample data (not saved)':Store.mode==='cloud'&&!navigator.onLine?'Offline. Changes are kept on this device.':Store.error?Store.error:Store.mode==='cloud'?(Store.dirty.size||Store.busy?'Saving…':'✓ All changes saved'):'✓ Saved in this browser';
 e.className='sync'+(Store.error?' bad':'');
}
function renderNav(){
 const item=p=>'<button class="nav" data-act="nav" data-id="'+p[0]+'"'+(UI.page===p[0]?' aria-current="page"':'')+'>'+p[1]+'</button>';
 $('#side').innerHTML='<div class="brand">Daily Activity Tracker</div>'+accountChip()+PAGES.map(item).join('')+btn('theme',isDark()?'☀ Light mode':'☾ Dark mode','nav')+(account()?btn('signout','Sign out','nav danger'):'')+'<div id="sync"></div>';
 const tab=(id,l)=>'<button data-act="nav" data-id="'+id+'"'+(UI.page===id?' aria-current="page"':'')+'>'+l+'</button>';
 $('#tabbar').innerHTML=tab('today','Today')+tab('schedule','Schedule')+btn('add','+ Add','primary',UI.page==='today'?today():UI.sel)+tab('habits','Habits')+btn('more','More');
}
function render(){
 const a=document.activeElement,keep=a&&a.id&&$('#main').contains(a)?a.id:null;
 renderNav();
 const banners=(Store.demo?'<div class="banner"><span><b>Sample data.</b> Explore freely. Nothing here is saved.</span>'+btn('exitdemo','Return to my records','primary sm')+'</div>':'')+
  (!Store.demo&&Store.mode==='local'?'<div class="banner"><span>Saved in this browser only. Download backups from Settings.</span></div>':'')+
  (Store.error?'<div class="banner"><span class="bad">'+esc(Store.error)+'</span></div>':'')+
  (!Store.demo&&UI.page==='today'&&!allActs().length?'<div class="banner"><span>New here? Add an activity below, or look around with sample data first.</span>'+btn('demo','Preview sample data','sm')+'</div>':'');
 $('#main').innerHTML='<div class="mobilebar">'+accountChip()+'</div>'+banners+V[UI.page]();
 paintSync();if(keep&&document.getElementById(keep))document.getElementById(keep).focus({preventScroll:true});
}
function go(p){UI.page=p;closeModal();try{history.replaceState(null,'','#'+p)}catch(e){}render();window.scrollTo(0,0)}
let toastT;
function toast(msg,label,fn){
 const t=$('#toast');t.innerHTML='<div class="toast"><span>'+esc(msg)+'</span>'+(label?'<button type="button">'+esc(label)+'</button>':'')+'</div>';
 if(label)t.querySelector('button').onclick=()=>{t.innerHTML='';fn()};
 clearTimeout(toastT);toastT=setTimeout(()=>t.innerHTML='',label?7000:4000);
}
let lastFocus=null;
function openModal(html){if(!$('#modal').innerHTML)lastFocus=document.activeElement;$('#modal').innerHTML='<div class="overlay"><div class="modal" role="dialog" aria-modal="true">'+html+'</div></div>';const f=$('#modal [autofocus]')||$('#modal button,#modal input');if(f)f.focus()}
function closeModal(){if(!$('#modal').innerHTML)return;$('#modal').innerHTML='';if(lastFocus&&lastFocus.isConnected)lastFocus.focus({preventScroll:true})}
function confirmBox(msg,yes,fn){openModal('<h2>Please confirm</h2><p>'+esc(msg)+'</p><div class="row" style="justify-content:flex-end">'+btn('close','Cancel')+'<button class="primary" id="yes">'+esc(yes)+'</button></div>');$('#yes').onclick=()=>{closeModal();fn()}}

function editor(a,date){
 const n=!a;a=a||{id:'',name:'',cat:lsGet(LS+'.lastcat')||'office',date,start:'',end:'',est:30,actual:null,priority:'M',status:'NS',notes:''};
 const actual=a.actual!=null||a.timerStart?Math.round(actualOf(a)):'';
 openModal('<h2>'+(n?'New activity':'Edit activity')+'</h2><form data-form="act" data-id="'+a.id+'" data-actual="'+actual+'" class="form" style="margin-top:12px">'+
 '<label class="f wide">Activity name<input id="f-name" required maxlength="140" value="'+esc(a.name)+'" autofocus></label>'+
 '<label class="f">Category<select id="f-cat">'+catOpts(a.cat)+'</select></label><label class="f">Date<input type="date" id="f-date" required value="'+a.date+'"></label>'+
 '<label class="f">Start time<input type="time" id="f-start" value="'+(a.start||'')+'"></label><label class="f">End time<input type="time" id="f-end" value="'+(a.end||'')+'"></label>'+
 '<label class="f">Estimated duration (minutes)<input type="number" id="f-est" min="1" max="1440" required value="'+a.est+'"></label><label class="f">Actual duration (minutes)<input type="number" id="f-actual" min="0" max="2880" step="1" value="'+actual+'" placeholder="Not logged"></label>'+
 '<label class="f">Priority<select id="f-prio">'+Object.keys(PRIO).map(k=>opt(k,PRIO[k],a.priority)).join('')+'</select></label><label class="f">Status<select id="f-status">'+Object.keys(STATUS).map(k=>opt(k,STATUS[k],a.status)).join('')+'</select></label>'+
 '<label class="f wide">Notes or remarks<textarea id="f-notes" rows="3" maxlength="2000">'+esc(a.notes||'')+'</textarea></label>'+
 (n?'<label class="f wide">Also repeat on the following days (0 = this date only)<input type="number" id="f-repeat" min="0" max="30" value="0"></label>':'')+
 '<p class="wide muted" id="f-hint" style="margin:0"></p><div class="wide row between"><span>'+(n?'':btn('del','Delete','danger',a.id)+' '+btn('dup','Duplicate','',a.id))+'</span><span class="row">'+btn('close','Cancel')+'<button class="primary">Save activity</button></span></div></form>');
 hint();
}
/* warn about clashes and overnight entries before saving */
function hint(){
 const h=$('#f-hint');if(!h)return;const s=$('#f-start').value,e=$('#f-end').value,d=$('#f-date').value,id=$('[data-form=act]').dataset.id,msg=[];
 if(s&&e&&d){const a=interval({start:s,end:e});if(e<=s)msg.push('Ends the next day ('+dur(a[1]-a[0])+').');
  const hits=[];for(const[off,day]of[[0,d],[-1440,addDays(d,-1)],[1440,addDays(d,1)]])for(const o of acts(day)){const i=interval(o);if(o.id!==id&&o.status!=='S'&&i&&Math.min(a[1],i[1]+off)>Math.max(a[0],i[0]+off))hits.push(o.name)}
  if(hits.length)msg.push('⚠ Overlaps with: '+hits.join(', ')+'.')}
 h.textContent=msg.join(' ');
}
function submitAct(f){
 const v=i=>{const e=$('#f-'+i);return e?e.value:''},old=f.dataset.id?findAct(f.dataset.id):null;
 const name=v('name').trim();if(!name||!v('date'))return toast('Add a name and a date.');
 const a=old?clone(old):{id:uid(),actual:null,src:null,timerStart:null,status:'NS',carriedFrom:null,carriedTo:null};
 Object.assign(a,{name,cat:v('cat'),date:v('date'),start:v('start'),end:v('end'),est:Math.round(num(v('est'),30,1,1440)),priority:v('prio'),notes:v('notes').trim()});
 if(a.start&&!a.end)a.end=hhmm(mins(a.start)+a.est);
 if(!a.start)a.end='';
 const typed=v('actual');
 const changedActual=typed!==f.dataset.actual;
 if(changedActual){a.timerStart=null;a.actual=typed===''?null:num(typed,0,0,2880);a.src=typed===''?null:'manual'}
 const st=v('status'),prev=a.status,repeat=old?0:Math.round(num(v('repeat'),0,0,30));
 putAct(a);
 let note='';
 if(st!==prev){
  if(changedActual&&st==='IP'){a.status='IP';save('d-'+a.date)}else note=setStatus(a,st);
 }else if(a.timerStart&&a.date!==today()){stopTimer(a);save('d-'+a.date)}
 for(let i=1;i<=repeat;i++)putAct(Object.assign(clone(a),{id:uid(),date:addDays(a.date,i),status:'NS',actual:null,src:null,timerStart:null}));
 lsSet(LS+'.lastcat',a.cat);closeModal();render();toast(note||(repeat?'Added on '+(repeat+1)+' days':'Activity saved'));
}
function habitEditor(h){
 openModal('<h2>Edit habit</h2><form data-form="habitedit" data-id="'+h.id+'" class="stack"><label class="f">Name<input id="he-name" required maxlength="100" value="'+esc(h.name)+'"></label><div><h3>Scheduled days</h3><div class="row">'+[0,1,2,3,4,5,6].map(i=>'<label class="row"><input type="checkbox" class="he-day" value="'+i+'"'+(h.days.includes(i)?' checked':'')+'>'+['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][i]+'</label>').join('')+'</div></div><div class="row between">'+(h.end?btn('habitresume','Resume tracking','',h.id):btn('habitstop','Stop tracking','danger',h.id))+'<span class="row">'+btn('close','Cancel')+'<button class="primary">Save habit</button></span></div></form>');
}
function doDelete(a){
 const snapshot=clone(a),links=allActs().filter(o=>o.carriedTo===a.id||o.carriedFrom===a.id).map(o=>({id:o.id,to:o.carriedTo,from:o.carriedFrom}));
 removeAct(a);closeModal();render();
 toast('Deleted “'+snapshot.name+'”','Undo',()=>{putAct(snapshot);links.forEach(l=>{const o=findAct(l.id);if(o){o.carriedTo=l.to;o.carriedFrom=l.from;save('d-'+o.date)}});render()});
}
function carryMany(l,to){let n=0;l.forEach(a=>{if(carry(a,to))n++});render();toast(n+' task'+(n===1?'':'s')+' carried forward')}

/* ---------- sample preview ---------- */
let realState=null;
function startDemo(){
 realState=S;Store.demo=true;S=emptyState();S.meta.settings=clone(realState.meta.settings);
 const plan=[['Sprint test execution','qa','09:00',120,'H'],['Team stand-up and email','office','11:00',60,'M'],['Playwright automation practice','code','14:00',60,'M'],['IELTS reading mock','ielts','19:00',60,'H'],['English speaking practice','english','20:00',30,'M'],['Evening walk','fitness','21:00',30,'L']];
 S.meta.habits.forEach(h=>h.start=addDays(today(),-20));
 for(let i=20;i>=0;i--){const d=addDays(today(),-i),r=dayRec(d);
  plan.forEach((p,j)=>{const k=(i*7+j*3)%10,st=i?(k<7?'C':k<8?'S':'NS'):(j<2?'C':j===2?'IP':'NS');r.activities.push({id:'x'+i+'_'+j,name:p[0],cat:p[1],date:d,start:p[2],end:hhmm(mins(p[2])+p[3]),est:p[3],actual:st==='C'?Math.round(p[3]*(.8+k/16)):st==='IP'?25:null,src:st==='C'||st==='IP'?'manual':null,priority:p[4],status:st,notes:'',timerStart:null})});
  S.meta.habits.forEach((h,j)=>{if((i*3+j*5)%7<5&&(i||j<3))r.habits[h.id]=true});
  if(i&&i%2)r.review={done:'Finished the planned test cycle.',failed:'',learned:'A new locator strategy.',problems:'Meetings ran long.',improve:'Start the hardest task first.',rating:5+(i%5)};
 }
 S.weeks[weekStartOf(today())]={goals:[{id:'g1',text:'Complete 2 IELTS mock tests',done:true},{id:'g2',text:'Automate the login regression suite',done:false}],achievements:'Cleared the QA backlog for this sprint.'};
 UI.sel=today();go('today');
}

/* ---------- events ---------- */
const A={
 nav:id=>go(id),close:()=>closeModal(),
 more:()=>openModal('<h2>All sections</h2><div class="stack" style="margin-top:12px">'+PAGES.map(p=>btn('nav',p[1],'',p[0])).join('')+btn('theme',isDark()?'☀ Light mode':'☾ Dark mode')+(account()?btn('signout','Sign out','danger'):'')+btn('close','Close','ghost')+'</div>'),
 theme:()=>{S.meta.settings.theme=isDark()?'light':'dark';save('meta');applyTheme();closeModal();render()},
 add:id=>editor(null,id||today()),
 edit:id=>{const a=findAct(id);if(a)editor(a)},
 del:id=>{const a=findAct(id);if(a)doDelete(a)},
 dup:id=>{const a=findAct(id);if(!a)return;putAct(Object.assign(clone(a),{id:uid(),status:'NS',actual:null,src:null,timerStart:null,carriedFrom:null,carriedTo:null}));closeModal();render();toast('Duplicated')},
 timer:id=>{const a=findAct(id);if(!a)return;if(a.timerStart){stopTimer(a);save('d-'+a.date)}else startTimer(a);render()},
 carry:id=>{const a=findAct(id);if(!a)return;const n=carry(a);render();if(n)toast('Carried to '+fmtD(n.date),'Undo',()=>{const c=findAct(n.id);if(c){removeAct(c);render()}})},
 carryday:d=>carryMany(acts(d).filter(unfinished)),
 carryweek:k=>carryMany(weekDays(k).filter(d=>d<today()).flatMap(d=>acts(d).filter(unfinished))),
 carryold:()=>{const l=allActs().filter(a=>a.date<today()&&unfinished(a));confirmBox('Move the remaining work of '+l.length+' unfinished tasks to today? The original records stay on their dates.','Move to today',()=>carryMany(l,today()))},
 showold:()=>{Object.assign(UI,{view:'list',range:'all',fstat:'open',q:'',fcat:'',fprio:'',sort:'newest'});go('activities')},
 shift:n=>{UI.sel=addDays(UI.sel,Number(n));UI.month=monthStart(UI.sel);render()},
 gotoday:()=>{UI.sel=today();UI.month=monthStart(today());render()},
 view:v=>{UI.view=v;UI.month=monthStart(UI.sel);render()},
 month:n=>{UI.month=addMonths(UI.month,Number(n));render()},
 rmonth:n=>{UI.sel=addMonths(UI.sel,Number(n));render()},
 pickday:d=>{UI.sel=d;UI.month=monthStart(d);render()},
 openday:d=>{UI.sel=d;go('schedule')},
 openreview:d=>{UI.sel=d;go('review')},
 period:p=>{UI.period=p;render()},
 rate:n=>{const r=dayRec(UI.sel);r.review=r.review||{};r.review.rating=r.review.rating===Number(n)?null:Number(n);save('d-'+UI.sel);render()},
 fill:k=>{const l=acts(UI.sel).filter(a=>k==='done'?a.status==='C':a.status!=='C');if(!l.length)return toast('No matching activities on this day.');const el=$('#rv-'+k),text=l.map(a=>'• '+a.name).filter(t=>!el.value.includes(t)).join('\n');el.value=[el.value.trim(),text].filter(Boolean).join('\n');el.dispatchEvent(new Event('input',{bubbles:true}))},
 goaldel:id=>{const k=weekStartOf(UI.sel),r=weekRec(k),i=r.goals.findIndex(g=>g.id===id),g=r.goals[i];r.goals.splice(i,1);save('w-'+k);render();toast('Goal removed','Undo',()=>{r.goals.splice(i,0,g);save('w-'+k);render()})},
 goalcarry:k=>{const next=addDays(k,7),src=weekRec(k),dst=weekRec(next);let n=0;src.goals.filter(g=>!g.done&&!g.moved).forEach(g=>{dst.goals.push({id:uid(),text:g.text,done:false});g.moved=true;n++});save('w-'+k,'w-'+next);render();toast(n+' goal'+(n===1?'':'s')+' copied to next week')},
 habitedit:id=>habitEditor(S.meta.habits.find(h=>h.id===id)),
 habitstop:id=>{S.meta.habits.find(h=>h.id===id).end=today();save('meta');closeModal();render();toast('Stopped. Past records are kept.')},
 habitresume:id=>{S.meta.habits.find(h=>h.id===id).end=null;save('meta');closeModal();render()},
 catdel:id=>categoryDelete(id),
 catrestore:()=>{const add=missingDefaults();add.forEach(d=>S.meta.categories.splice(S.meta.categories.length-1,0,{id:d[0],name:d[1],color:d[2],productive:!!d[3]}));save('meta');render();toast(add.length+' categor'+(add.length===1?'y':'ies')+' restored')},
 csv:()=>{const d=periodDays();saveFile('activities_'+d[0]+'_to_'+d[d.length-1]+'.csv',toCSV(activityRows(d.flatMap(x=>acts(x)).sort(byTime))))},
 xlsx:()=>{const d=periodDays();saveFile('report_'+d[0]+'_to_'+d[d.length-1]+'.xlsx',makeXLSX(reportSheets(d)))},
 allxlsx:()=>saveFile('activity_history_'+today()+'.xlsx',makeXLSX(reportSheets(allDates()))),
 allcsv:()=>saveFile('all_activities_'+today()+'.csv',toCSV(activityRows(allActs().sort(byTime)))),
 backup:()=>saveFile('tracker_backup_'+today()+'.json',JSON.stringify({app:'daily-activity-tracker',version:1,docs:localDump()})),
 demo:()=>startDemo(),
 signout:()=>signOutFlow(),
 exitdemo:()=>{S=realState;realState=null;Store.demo=false;UI.sel=today();applyTheme();go('today')}
};
document.addEventListener('click',e=>{
 if(e.target.classList.contains('overlay'))return closeModal();
 const b=e.target.closest('[data-act]');if(b&&A[b.dataset.act])A[b.dataset.act](b.dataset.id);
});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeModal()});
document.addEventListener('submit',e=>{
 e.preventDefault();const f=e.target,k=f.dataset.form;
 if(k==='act')submitAct(f);
 if(k==='profile'){S.meta.profile={name:$('#pf-name').value.trim(),title:$('#pf-title').value.trim(),goal:$('#pf-goal').value.trim()};save('meta');render();toast('Profile saved')}
 if(k==='quick'){const name=$('#qname').value.trim();if(!name)return;const est=Math.round(num($('#qdur').value,30,1,1440)),start=$('#qstart').value;
  putAct({id:uid(),name,cat:$('#qcat').value,date:f.dataset.date,start,end:start?hhmm(mins(start)+est):'',est,actual:null,src:null,priority:'M',status:'NS',notes:'',timerStart:null,carriedFrom:null,carriedTo:null});
  lsSet(LS+'.lastcat',$('#qcat').value);$('#qname').value='';render();$('#qname').focus()}
 if(k==='habit'){const n=$('#hname').value.trim();if(!n)return;S.meta.habits.push({id:uid(),name:n,days:[0,1,2,3,4,5,6],start:today(),end:null});save('meta');$('#hname').value='';render()}
 if(k==='habitedit'){const h=S.meta.habits.find(h=>h.id===f.dataset.id),days=[...f.querySelectorAll('.he-day:checked')].map(x=>Number(x.value)),n=$('#he-name').value.trim();if(!n||!days.length)return toast('Give the habit a name and at least one day.');h.name=n;h.days=days;save('meta');closeModal();render()}
 if(k==='goal'){const t=$('#gtext').value.trim();if(!t)return;const wk=weekStartOf(UI.sel);weekRec(wk).goals.push({id:uid(),text:t,done:false});save('w-'+wk);$('#gtext').value='';render()}
 if(k==='cat'){const n=$('#cname').value.trim();if(!n)return;if(S.meta.categories.some(c=>c.name.toLowerCase()===n.toLowerCase()))return toast('A category with that name already exists.');S.meta.categories.push({id:'c'+uid(),name:n,color:safeColor($('#ccolor').value),productive:$('#cprod').checked});save('meta');$('#cname').value='';render();toast('Category created')}
});
document.addEventListener('change',e=>{
 const t=e.target,k=t.dataset.chg,id=t.dataset.id;
 if(t.id==='seldate'){if(t.value){UI.sel=t.value;UI.month=monthStart(t.value);render()}return}
 if(t.id==='restore'){restore(t.files[0]);t.value='';return}
 if(k==='check'||k==='status'){const a=findAct(id);if(!a)return;const note=setStatus(a,k==='check'?(t.checked?'C':'NS'):t.value);render();if(note)toast(note,'Edit',()=>editor(findAct(id)))}
 if(k==='habit'){const d=t.dataset.date,r=dayRec(d);if(t.checked){r.habits[id]=true}else delete r.habits[id];save('d-'+d);render()}
 if(k==='goal'){const wk=weekStartOf(UI.sel);weekRec(wk).goals.find(g=>g.id===id).done=t.checked;save('w-'+wk);render()}
 if(k==='filter'){UI[id]=t.value;render()}
 if(k==='setting'){const g=S.meta.settings;g[id]=id==='autoActual'?t.checked:id==='theme'?t.value:num(t.value,g[id],id==='goalPct'?1:0,id==='goalPct'?100:id==='goalHours'?24:6);save('meta');applyTheme();render()}
 if(k==='cat'){const c=S.meta.categories.find(c=>c.id===id),f=t.dataset.f;if(f==='productive')c.productive=t.checked;else if(f==='color')c.color=safeColor(t.value);else if(t.value.trim())c.name=t.value.trim();save('meta');render()}
});
document.addEventListener('input',e=>{
 const t=e.target;
 if(t.id==='search'){UI.q=t.value;$('#results').innerHTML=resultsHTML()}
 if(t.dataset.inp==='review'){const d=t.dataset.date,r=dayRec(d);r.review=r.review||{};r.review[t.dataset.id]=t.value;save('d-'+d)}
 if(t.dataset.inp==='ach'){const wk=weekStartOf(UI.sel);weekRec(wk).achievements=t.value;save('w-'+wk)}
 if(['f-start','f-end','f-est','f-date'].includes(t.id)){
  const s=$('#f-start').value,en=$('#f-end'),est=$('#f-est');
  if(t.id==='f-end'&&s&&en.value){const i=interval({start:s,end:en.value});est.value=i[1]-i[0]}
  if(t.id==='f-start'&&s&&est.value)en.value=hhmm(mins(s)+Number(est.value));
  hint();
 }
});
/* restore merges: items in the backup replace the same day or week; others are kept */
function restore(file){
 if(!file)return;if(Store.demo)return toast('Leave the sample preview first.');
 const rd=new FileReader();
 rd.onload=()=>{
  let docs;try{const j=JSON.parse(rd.result);if(j.app!=='daily-activity-tracker')throw 0;docs=Object.values(j.docs);
   const ok=docs.every(b=>b&&(b.k==='meta'?b.meta&&Array.isArray(b.meta.categories)&&Array.isArray(b.meta.habits):/^d-\d{4}-\d\d-\d\d$/.test(b.k)?b.data&&Array.isArray(b.data.activities)&&b.data.activities.every(a=>/^[\w-]+$/.test(a.id)&&PRIO[a.priority]&&STATUS[a.status]&&/^(\d\d:\d\d)?$/.test(a.start||'')&&/^(\d\d:\d\d)?$/.test(a.end||'')&&/^\d{4}-\d\d-\d\d$/.test(a.date)):/^w-\d{4}-\d\d-\d\d$/.test(b.k)&&b.data&&Array.isArray(b.data.goals)));
   const m=docs.find(b=>b.k==='meta');
   if(!ok||(m&&!(m.meta.categories.every(c=>/^[\w-]+$/.test(c.id))&&m.meta.habits.every(h=>/^[\w-]+$/.test(h.id)&&Array.isArray(h.days)))))throw 0;
  }catch(e){return toast('That file is not a valid tracker backup.')}
  confirmBox('Restore '+docs.length+' records? Days and weeks in the backup replace the same ones here, and the backup’s settings and categories apply. Other records are kept.','Restore',()=>{const mine=clone(S.meta.profile);docs.forEach(applyDoc);if(mine.name||mine.title||mine.goal)S.meta.profile=mine;save(...docs.map(b=>b.k));applyTheme();render();toast('Backup restored')});
 };
 rd.readAsText(file);
}

/* ---------- clock: live timers, midnight rollover ---------- */
let ticks=0;
setInterval(()=>{
 if(Store.mode==='loading'||Store.mode==='error')return;
 document.querySelectorAll('[data-live]').forEach(e=>{const a=findAct(e.dataset.live);if(a)e.textContent=clock(actualOf(a))});
 const k=$('#kprod');if(k)k.textContent=dur(stats(acts(today())).prodActual);
 if(UI.lastToday!==today()){if(UI.sel===UI.lastToday)UI.sel=today();UI.lastToday=today();if(!$('#modal').innerHTML)render()}
 else if(++ticks%60===0&&!$('#modal').innerHTML&&!/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)&&(UI.page==='today'||UI.page==='schedule'))render();
},1000);
document.addEventListener('visibilitychange',async()=>{
 if(document.visibilityState==='hidden'){if(Store.dirty.size){clearTimeout(Store.timer);flush()}return}
 if(await refreshRemote()&&!$('#modal').innerHTML&&!/^(TEXTAREA|INPUT)$/.test(document.activeElement.tagName)){applyTheme();render()}
});
window.addEventListener('online',()=>{paintSync();flush()});window.addEventListener('offline',paintSync);
window.addEventListener('hashchange',()=>{const p=location.hash.slice(1);if(V[p]&&p!==UI.page){UI.page=p;render()}});
let rz;window.addEventListener('resize',()=>{clearTimeout(rz);rz=setTimeout(()=>{if((UI.page==='reports'||UI.page==='habits')&&!$('#modal').innerHTML)render()},250)});
(async()=>{
 try{await initStore()}catch(e){Store.mode='error';$('#main').innerHTML='<div class="card"><h2>Your records could not be loaded</h2><p>Nothing has been changed. '+esc((e&&e.userMessage)||'Check your connection, then reload the page.')+'</p>'+(window.HOSTED&&window.TrackerCloud?'<button type="button" id="switch">Sign out and use another account</button>':'')+'</div>';const sw=$('#switch');if(sw)sw.onclick=()=>window.TrackerCloud.signOut();return}
 const p=location.hash.slice(1);if(V[p])UI.page=p;
 applyTheme();render();
})();

})();
