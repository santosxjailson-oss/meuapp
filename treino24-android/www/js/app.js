'use strict';
const DB_NAME='treino24_v2';
const DB_VERSION=2;
const APP_VERSION='2.7.0';
const BACKUP_FORMAT_VERSION=2;
const LEGACY_KEY='treino6m_v1';
const STORE_NAMES=['settings','programBlocks','exercises','workouts','workoutExercises','sets','bodyMeasurements','exerciseProgress'];
const SNAPSHOT_STORE='backupSnapshots';
let pendingImport=null;
let db=null;
let currentScreen='home';
let selectedBlock=1;
let historyStatus='all';
let historyType='all';
let historyPeriod='all';
let progressExerciseName='';
let activeWorkoutId=null;
let restTimer={remaining:0,total:0,interval:null,running:false};
const setSaveTimers=new Map();

const PROGRAM=[
 {id:'b1',number:1,startWeek:1,endWeek:4,title:'Base de hipertrofia',cardio:'12–15 min moderado',A:[['Supino reto barra',4,'6–8'],['Puxada frontal',3,'8–10'],['Supino inclinado halteres',3,'8–10'],['Remada baixa',3,'10–12'],['Rosca direta barra',3,'8–10'],['Rosca martelo',2,'10–12'],['Abdômen máquina',3,'12–15']],B:[['Agachamento livre',4,'6–8'],['Leg press',3,'10–12'],['Cadeira extensora',3,'12–15'],['Mesa flexora',3,'10–12'],['Desenvolvimento halteres',3,'8–10'],['Elevação lateral',3,'12–15'],['Tríceps corda',3,'10–12']]},
 {id:'b2',number:2,startWeek:5,endWeek:8,title:'Aumento de volume',cardio:'15 min moderado',A:[['Supino inclinado barra',4,'8–10'],['Crucifixo máquina',3,'12–15'],['Remada articulada',4,'8–10'],['Pulldown pegada neutra',3,'10–12'],['Rosca Scott',3,'10–12'],['Rosca inclinada',3,'10–12'],['Abdominal infra',3,'15–20']],B:[['Hack squat',4,'8–10'],['Leg press pés baixos',3,'10–12'],['Afundo com halteres',3,'10/cada'],['Cadeira extensora',3,'15'],['Flexora sentada',3,'10–12'],['Elevação lateral',3,'12–15'],['Tríceps francês',3,'10–12']]},
 {id:'b3',number:3,startWeek:9,endWeek:12,title:'Intensidade',cardio:'15–18 min',A:[['Supino reto halteres',4,'6–8'],['Supino inclinado máquina',3,'8–10'],['Barra fixa / puxada',3,'6–10'],['Remada cavalinho',3,'8–10'],['Rosca direta EZ',4,'8–10'],['Rosca cabo',2,'12–15']],B:[['Agachamento frontal / Hack',4,'6–8'],['Leg press',4,'8–10'],['Extensora',3,'12'],['Stiff',3,'8–10'],['Desenvolvimento máquina',3,'8–10'],['Elevação lateral',3,'15']]},
 {id:'b4',number:4,startWeek:13,endWeek:16,title:'Hipertrofia metabólica',cardio:'15–18 min',A:[['Supino máquina',3,'10–12'],['Puxada aberta',3,'10–12'],['Supino inclinado halteres',3,'10–12'],['Remada máquina',3,'10–12'],['Rosca Scott',3,'12'],['Rosca martelo',3,'12'],['Abdominal cabo',3,'15']],B:[['Hack squat',4,'10'],['Flexora',4,'10–12'],['Leg press',3,'12'],['Extensora',3,'15'],['Passada',2,'12/cada'],['Elevação lateral',3,'15'],['Tríceps corda',3,'12–15']]},
 {id:'b5',number:5,startWeek:17,endWeek:20,title:'Força + manutenção muscular',cardio:'15–20 min moderado',A:[['Supino reto',4,'5–6'],['Supino inclinado',3,'6–8'],['Remada curvada / máquina',4,'6–8'],['Puxada neutra',3,'8'],['Rosca direta',4,'6–8'],['Rosca martelo',2,'10']],B:[['Agachamento',4,'5–6'],['Leg press',3,'8'],['Extensora',3,'10–12'],['Stiff',3,'6–8'],['Flexora',3,'10'],['Desenvolvimento',3,'6–8'],['Elevação lateral',2,'15']]},
 {id:'b6',number:6,startWeek:21,endWeek:24,title:'Definição / alta densidade',cardio:'18–20 min',A:[['Supino inclinado máquina',3,'10–12'],['Supino reto halteres',3,'10–12'],['Puxada frontal',3,'10–12'],['Remada baixa',3,'10–12'],['Crucifixo cabo',2,'15'],['Rosca Scott',3,'10–12'],['Rosca cabo',2,'15'],['Abdômen',3,'15–20']],B:[['Hack squat',4,'8–10'],['Leg press',3,'12'],['Afundo',3,'10/cada'],['Extensora',3,'15'],['Flexora',3,'12'],['Elevação lateral',3,'15'],['Tríceps corda',2,'15']]}
];

const todayISO=()=>new Date().toISOString().slice(0,10);
const uid=(p='id')=>`${p}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2,8)}`;
const escapeHtml=s=>String(s??'').replace(/[&<>'"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]));
const parseDate=s=>new Date(`${s}T12:00:00`);
const fmtDate=s=>parseDate(s).toLocaleDateString('pt-BR',{day:'2-digit',month:'short'}).replace('.','');
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));

function openDB(){return new Promise((resolve,reject)=>{const req=indexedDB.open(DB_NAME,DB_VERSION);req.onupgradeneeded=e=>{const d=e.target.result;
 if(!d.objectStoreNames.contains('settings'))d.createObjectStore('settings',{keyPath:'key'});
 if(!d.objectStoreNames.contains('programBlocks'))d.createObjectStore('programBlocks',{keyPath:'id'});
 if(!d.objectStoreNames.contains('exercises')){const s=d.createObjectStore('exercises',{keyPath:'id'});s.createIndex('blockType',['blockId','workoutType'],{unique:false});}
 if(!d.objectStoreNames.contains('workouts')){const s=d.createObjectStore('workouts',{keyPath:'id'});s.createIndex('date','date',{unique:false});s.createIndex('status','status',{unique:false});}
 if(!d.objectStoreNames.contains('workoutExercises')){const s=d.createObjectStore('workoutExercises',{keyPath:'id'});s.createIndex('workoutId','workoutId',{unique:false});}
 if(!d.objectStoreNames.contains('sets')){const s=d.createObjectStore('sets',{keyPath:'id'});s.createIndex('workoutId','workoutId',{unique:false});s.createIndex('exerciseId','exerciseId',{unique:false});}
 if(!d.objectStoreNames.contains('bodyMeasurements')){const s=d.createObjectStore('bodyMeasurements',{keyPath:'id'});s.createIndex('date','date',{unique:false});}
 if(!d.objectStoreNames.contains('exerciseProgress')){const s=d.createObjectStore('exerciseProgress',{keyPath:'id'});s.createIndex('exerciseId','exerciseId',{unique:false});}
 if(!d.objectStoreNames.contains(SNAPSHOT_STORE)){const s=d.createObjectStore(SNAPSHOT_STORE,{keyPath:'id'});s.createIndex('createdAt','createdAt',{unique:false});s.createIndex('reason','reason',{unique:false});}
 };req.onsuccess=()=>{db=req.result;resolve(db)};req.onerror=()=>reject(req.error);});}
function tx(store,mode='readonly'){return db.transaction(store,mode).objectStore(store)}
function get(store,key){return new Promise((res,rej)=>{const r=tx(store).get(key);r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)})}
function getAll(store){return new Promise((res,rej)=>{const r=tx(store).getAll();r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)})}
function put(store,value){return new Promise((res,rej)=>{const r=tx(store,'readwrite').put(value);r.onsuccess=()=>res(value);r.onerror=()=>rej(r.error)})}
function bulkPut(store,values){return new Promise((res,rej)=>{const t=db.transaction(store,'readwrite'),s=t.objectStore(store);values.forEach(v=>s.put(v));t.oncomplete=()=>res();t.onerror=()=>rej(t.error)})}
function clearStore(store){return new Promise((res,rej)=>{const r=tx(store,'readwrite').clear();r.onsuccess=()=>res();r.onerror=()=>rej(r.error)})}
function deleteRecord(store,key){return new Promise((res,rej)=>{const r=tx(store,'readwrite').delete(key);r.onsuccess=()=>res();r.onerror=()=>rej(r.error)})}
function replaceDataStoresAtomically(stores){return new Promise((res,rej)=>{const t=db.transaction(STORE_NAMES,'readwrite');for(const name of STORE_NAMES){const s=t.objectStore(name);s.clear();for(const row of (Array.isArray(stores?.[name])?stores[name]:[]))s.put(row)}t.oncomplete=()=>res();t.onerror=()=>rej(t.error);t.onabort=()=>rej(t.error||new Error('Transação cancelada'))})}
function indexAll(store,index,key){return new Promise((res,rej)=>{const r=tx(store).index(index).getAll(key);r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)})}

async function ensureSeed(){
 const seeded=await get('settings','seeded');
 if(!seeded){
  const start=todayISO();
  await bulkPut('settings',[{key:'seeded',value:true},{key:'startDate',value:start},{key:'restDefault',value:75},{key:'goalWeight',value:78},{key:'goalWaist',value:''},{key:'profileName',value:'Jal'}]);
  await bulkPut('programBlocks',PROGRAM.map(b=>({id:b.id,number:b.number,startWeek:b.startWeek,endWeek:b.endWeek,title:b.title,cardio:b.cardio})));
  const exercises=[];PROGRAM.forEach(b=>['A','B'].forEach(type=>b[type].forEach((e,order)=>exercises.push({id:`${b.id}_${type}_${order+1}`,blockId:b.id,workoutType:type,order:order+1,name:e[0],targetSets:Number(e[1]),targetReps:String(e[2]),active:true}))));
  await bulkPut('exercises',exercises);
 }
 if(!(await get('settings','progressUpperPct')))await put('settings',{key:'progressUpperPct',value:2.5});
 if(!(await get('settings','progressLowerPct')))await put('settings',{key:'progressLowerPct',value:5});
 await put('settings',{key:'appVersion',value:APP_VERSION});
 await put('settings',{key:'schemaVersion',value:DB_VERSION});
 await migrateLegacy();
}

async function migrateLegacy(){
 const migrated=await get('settings','legacyMigrated'); if(migrated)return;
 let raw=null;try{raw=localStorage.getItem(LEGACY_KEY)}catch(_){ }
 if(raw){try{const legacy=JSON.parse(raw);
   if(legacy.settings?.startDate)await put('settings',{key:'startDate',value:legacy.settings.startDate});
   if(legacy.settings?.restDefault)await put('settings',{key:'restDefault',value:Number(legacy.settings.restDefault)});
   const measures=(legacy.measures||[]).map((m,i)=>({id:`legacy_measure_${i}_${m.date||todayISO()}`,date:m.date||todayISO(),weight:m.weight||'',waist:m.waist||'',bodyFat:'',note:m.note||'',source:'legacy'}));
   if(measures.length)await bulkPut('bodyMeasurements',measures);
   const workouts=[];Object.values(legacy.workouts||{}).forEach((w,i)=>workouts.push({id:`legacy_workout_${i}_${w.date||todayISO()}`,date:w.date||todayISO(),week:weekFromDate(w.date||todayISO(),legacy.settings?.startDate||todayISO()),blockNumber:blockFromWeek(weekFromDate(w.date||todayISO(),legacy.settings?.startDate||todayISO())),type:w.type||'A',status:w.done?'completed':'draft',durationMin:null,cardioDone:!!w.cardioDone,notes:w.notes||'',source:'legacy'}));
   if(workouts.length)await bulkPut('workouts',workouts);
 }catch(e){console.warn('Falha ao migrar dados antigos',e)}}
 await put('settings',{key:'legacyMigrated',value:true});
}

async function setting(key,fallback=''){const r=await get('settings',key);return r?.value??fallback}
async function setSetting(key,value){return put('settings',{key,value})}
function daysBetween(a,b){return Math.floor((parseDate(a)-parseDate(b))/86400000)}
function weekFromDate(date,start){return clamp(Math.floor(daysBetween(date,start)/7)+1,1,24)}
function blockFromWeek(week){return clamp(Math.ceil(week/4),1,6)}
function blockInfo(n){return PROGRAM.find(b=>b.number===n)||PROGRAM[0]}
async function currentProgramInfo(date=todayISO()){
 const start=await setting('startDate',todayISO());const week=weekFromDate(date,start);const blockNumber=blockFromWeek(week);const draft=await draftWorkoutForDate(date);const last=await lastCompletedWorkout();const type=draft?.type||(last?.type==='A'?'B':'A');return{start,week:draft?.week||week,blockNumber:draft?.blockNumber||blockNumber,type,block:blockInfo(draft?.blockNumber||blockNumber),draft};
}
async function lastCompletedWorkout(){const all=(await getAll('workouts')).sort((a,b)=>(b.completedAt||b.date||'').localeCompare(a.completedAt||a.date||''));return all.find(w=>w.status==='completed')||null}
async function draftWorkoutForDate(date=todayISO()){const all=await getAll('workouts');return all.find(w=>w.date===date&&w.status==='draft')||null}
async function workoutCount(){const all=await getAll('workouts');return all.filter(w=>w.status==='completed').length}
async function currentWeekWorkouts(){const start=await setting('startDate',todayISO());const info=await currentProgramInfo();const all=await getAll('workouts');return all.filter(w=>weekFromDate(w.date,start)===info.week&&w.status==='completed')}
async function exercisesFor(blockNumber,type){return indexAll('exercises','blockType',[`b${blockNumber}`,type]).then(xs=>xs.sort((a,b)=>a.order-b.order))}

function iconCheck(ok){return ok?'✓':'·'}
function toast(msg){const t=document.getElementById('toast');t.textContent=msg;t.classList.add('show');clearTimeout(toast._t);toast._t=setTimeout(()=>t.classList.remove('show'),1900)}
function setDateLabel(){document.getElementById('dateLabel').textContent=new Date().toLocaleDateString('pt-BR',{weekday:'long',day:'2-digit',month:'long'}).replace(/^./,c=>c.toUpperCase())}

async function renderHome(){
 const el=document.getElementById('screen-home');const info=await currentProgramInfo();const exs=await exercisesFor(info.blockNumber,info.type);const count=await workoutCount();const weekDone=await currentWeekWorkouts();
 const weekPct=Math.min(100,Math.round((weekDone.length/5)*100));
 const weekdays=['SEG','TER','QUA','QUI','SEX'];const startOfWeek=new Date();const dow=(startOfWeek.getDay()+6)%7;startOfWeek.setDate(startOfWeek.getDate()-dow);
 const days=weekdays.map((d,i)=>{const dt=new Date(startOfWeek);dt.setDate(startOfWeek.getDate()+i);const iso=dt.toISOString().slice(0,10);const done=weekDone.some(w=>w.date===iso);const isToday=iso===todayISO();return `<div class="day ${done?'done':''} ${isToday?'today':''}"><span>${d}</span><b>${dt.getDate()}</b><span>${done?'✓':' '}</span></div>`}).join('');
 let draftProgress='';if(info.draft){const ds=(await indexAll('sets','workoutId',info.draft.id)).filter(x=>x.completed);const total=exs.reduce((a,x)=>a+x.targetSets,0);draftProgress=`<div class="small muted" style="margin-top:9px">Em andamento · ${ds.length}/${total} séries concluídas</div>`}
 el.innerHTML=`
 <div class="card hero">
  <div class="row between"><div><div class="eyebrow">Semana ${info.week} de 24 · Bloco ${info.blockNumber}</div><h1>Treino ${info.type}</h1><div class="muted">${escapeHtml(info.block.title)}</div></div><span class="badge ${info.draft?'orange':''}">${info.draft?'Em andamento':`${info.block.startWeek}–${info.block.endWeek}`}</span></div>
  <div style="height:14px"></div><div class="row between small"><span class="muted">Progresso da semana</span><b>${weekDone.length}/5 treinos</b></div><div class="progress" style="margin-top:7px"><span style="width:${weekPct}%"></span></div>
  <div class="kpis"><div class="kpi"><strong>${count}</strong><span>treinos concluídos</span></div><div class="kpi"><strong>${exs.length}</strong><span>exercícios hoje</span></div><div class="kpi"><strong>${info.block.cardio.match(/\d+/)?.[0]||'15'}m</strong><span>cardio previsto</span></div></div>${draftProgress}
  <button class="primary" style="width:100%;margin-top:14px" onclick="startOrResumeWorkout()">${info.draft?'Retomar treino':'Iniciar treino'}</button>
 </div>
 <div class="card"><div class="section-head"><h2>Esta semana</h2><span class="badge green">${weekPct}%</span></div><div class="day-strip">${days}</div></div>
 <div class="card"><div class="section-head"><h2>Prévia do treino</h2><button onclick="switchScreen('plan')">Ver plano</button></div>${exs.slice(0,5).map((x,i)=>`<div class="exercise-preview"><div class="num">${i+1}</div><div class="grow"><b>${escapeHtml(x.name)}</b><span>${x.targetSets} séries · ${escapeHtml(x.targetReps)} reps</span></div></div>`).join('')}${exs.length>5?`<div class="small muted" style="padding-top:10px">+ ${exs.length-5} exercício(s)</div>`:''}</div>`;
}

async function renderHistory(){
 const el=document.getElementById('screen-history');let all=(await getAll('workouts')).sort((a,b)=>(b.startedAt||b.date||'').localeCompare(a.startedAt||a.date||''));
 const completed=all.filter(x=>x.status==='completed');const periodStart=historyPeriodStart(historyPeriod);
 let filtered=all.filter(w=>(historyStatus==='all'||w.status===historyStatus)&&(historyType==='all'||w.type===historyType)&&(!periodStart||w.date>=periodStart));
 const totalVolume=completed.reduce((a,w)=>a+(Number(w.volume)||0),0);const durationRows=completed.filter(w=>Number(w.durationMin)>0);const avgDuration=durationRows.length?Math.round(durationRows.reduce((a,w)=>a+Number(w.durationMin),0)/durationRows.length):0;const cardio=completed.reduce((a,w)=>a+(Number(w.cardioMinutes)||0),0);
 el.innerHTML=`
 <div class="card"><div class="section-head"><h2>Resumo</h2><span class="badge">${completed.length} concluídos</span></div><div class="summary-grid"><div class="summary-box"><strong>${completed.length}</strong><span>treinos concluídos</span></div><div class="summary-box"><strong>${avgDuration||'—'}${avgDuration?'m':''}</strong><span>duração média</span></div><div class="summary-box"><strong>${Math.round(totalVolume/1000).toLocaleString('pt-BR')}t</strong><span>volume acumulado</span></div><div class="summary-box"><strong>${cardio}m</strong><span>cardio registrado</span></div></div></div>
 <div class="card"><div class="section-head"><h2>Histórico</h2><span class="small muted">${filtered.length} registro(s)</span></div>
 <div class="filter-row">${[['all','Todos'],['completed','Concluídos'],['draft','Rascunhos']].map(x=>`<button class="chip ${historyStatus===x[0]?'active':''}" onclick="changeHistoryFilter('status','${x[0]}')">${x[1]}</button>`).join('')}</div>
 <div class="filter-row">${[['all','A + B'],['A','Treino A'],['B','Treino B']].map(x=>`<button class="chip ${historyType===x[0]?'active':''}" onclick="changeHistoryFilter('type','${x[0]}')">${x[1]}</button>`).join('')}</div>
 <div class="filter-row">${[['all','Todo período'],['7','7 dias'],['30','30 dias'],['90','90 dias']].map(x=>`<button class="chip ${historyPeriod===x[0]?'active':''}" onclick="changeHistoryFilter('period','${x[0]}')">${x[1]}</button>`).join('')}</div>
 <div style="height:7px"></div>
 ${filtered.length?filtered.map(w=>`<div class="history-row clickable" onclick="openWorkoutHistory('${w.id}')"><div class="row between"><div><b>${fmtDate(w.date)} · Treino ${w.type}</b><div class="small muted">Semana ${w.week||'—'} · Bloco ${w.blockNumber||'—'}${w.durationMin?` · ${w.durationMin} min`:''}${w.source==='legacy'?' · importado':''}</div></div><span class="badge ${w.status==='completed'?'green':'orange'}">${w.status==='completed'?'Concluído':'Rascunho'}</span></div>${w.status==='completed'?`<div class="small muted" style="margin-top:6px">${w.completedSets||0} séries · ${Math.round(w.volume||0).toLocaleString('pt-BR')} kg${w.cardioMinutes?` · ${w.cardioMinutes} min cardio`:''}${w.feeling?` · esforço ${w.feeling}/5`:''}</div>`:''}${w.notes?`<div class="small muted" style="margin-top:5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escapeHtml(w.notes)}</div>`:''}</div>`).join(''):`<div class="empty"><strong>Nenhum treino neste filtro</strong>Altere os filtros ou registre um novo treino.</div>`}</div>`
}

async function renderProgress(){
 const el=document.getElementById('screen-progress');const ms=(await getAll('bodyMeasurements')).sort((a,b)=>(a.date||'').localeCompare(b.date||''));const workouts=(await getAll('workouts')).filter(w=>w.status==='completed').sort((a,b)=>(a.date||'').localeCompare(b.date||''));const start=await setting('startDate',todayISO());
 const last=ms.at(-1),first=ms[0];const weightPts=ms.filter(x=>x.weight).map(x=>({date:x.date,value:Number(x.weight)}));const waistPts=ms.filter(x=>x.waist).map(x=>({date:x.date,value:Number(x.waist)}));
 const byWeek={};for(const w of workouts){const wk=weekKey(w.date,start);const r=byWeek[wk]??={week:wk,count:0,volume:0,cardio:0};r.count++;r.volume+=Number(w.volume)||0;r.cardio+=Number(w.cardioMinutes)||0}const weekRows=Object.values(byWeek).sort((a,b)=>a.week-b.week);
 const last30=workouts.filter(w=>w.date>=dateDaysAgo(29));const adherence=Math.min(100,Math.round((last30.length/20)*100));
 const exGrouped=await exerciseNameProgress();const names=Object.keys(exGrouped).sort((a,b)=>a.localeCompare(b,'pt-BR'));if(!progressExerciseName||!exGrouped[progressExerciseName])progressExerciseName=names.find(n=>/supino reto/i.test(n))||names[0]||'';const exPoints=(exGrouped[progressExerciseName]||[]).map(p=>({date:p.date,value:Number(p.maxWeight)||0})).filter(p=>p.value>0);const exFirst=exPoints[0],exLast=exPoints.at(-1);
 el.innerHTML=`
 <div class="card"><div class="section-head"><h2>Evolução corporal</h2><button onclick="openMeasureSheet()">+ Registrar</button></div><div class="kpis"><div class="kpi"><strong>${last?.weight?fmtNum(last.weight):'—'}</strong><span>peso atual · kg</span></div><div class="kpi"><strong>${last?.waist?fmtNum(last.waist):'—'}</strong><span>cintura · cm</span></div><div class="kpi"><strong>${workouts.length}</strong><span>treinos concluídos</span></div></div><div class="metric-tabs"><div class="metric-tab active"><b>Peso</b><span>${deltaText(last?.weight,first?.weight,' kg',true)} desde o início</span></div><div class="metric-tab active"><b>Cintura</b><span>${deltaText(last?.waist,first?.waist,' cm',true)} desde o início</span></div><div class="metric-tab active"><b>Últimos 30 dias</b><span>${last30.length} treinos</span></div><div class="metric-tab active"><b>Consistência</b><span>${adherence}% da meta</span></div></div></div>
 <div class="card"><div class="section-head"><h2>Peso</h2><span class="small muted">${weightPts.length} registros</span></div>${svgLineChart(weightPts,{unit:' kg',inverse:true})}</div>
 <div class="card"><div class="section-head"><h2>Cintura</h2><span class="small muted">${waistPts.length} registros</span></div>${svgLineChart(waistPts,{unit:' cm',inverse:true})}</div>
 <div class="card"><div class="section-head"><h2>Frequência semanal</h2><span class="badge green">meta 5×</span></div>${weekBarChart(weekRows.map(r=>({label:`S${r.week}`,value:r.count,labelValue:`${r.count}x`})),10)}</div>
 <div class="card"><div class="section-head"><h2>Volume semanal</h2><span class="small muted">kg movimentados</span></div>${weekBarChart(weekRows.map(r=>({label:`S${r.week}`,value:r.volume,labelValue:r.volume>=1000?`${(r.volume/1000).toFixed(1).replace('.',',')}t`:Math.round(r.volume)})),10)}</div>
 <div class="card"><div class="section-head"><h2>Progressão inteligente</h2><span class="badge green">Fase 6</span></div><div class="small muted">No treino, cada exercício recebe uma recomendação automática: subir, manter, consolidar ou reduzir levemente a carga. A decisão usa a faixa de repetições, número de séries concluídas e RIR da sessão anterior.</div></div>
 <div class="card"><div class="section-head"><h2>Progressão de carga</h2><span class="small muted">melhor carga por sessão</span></div>${names.length?`<select class="select-clean" onchange="progressExerciseName=this.value;renderProgress()">${names.map(n=>`<option value="${escapeHtml(n)}" ${n===progressExerciseName?'selected':''}>${escapeHtml(n)}</option>`).join('')}</select><div class="row between" style="margin-top:10px"><span class="small muted">Primeiro → atual</span>${exFirst&&exLast?deltaText(exLast.value,exFirst.value,' kg'): '<span class="delta neutral">—</span>'}</div>${svgLineChart(exPoints,{unit:' kg'})}`:`<div class="chart-empty">A progressão de carga aparecerá após concluir séries com peso registrado.</div>`}</div>
 <div class="card"><div class="section-head"><h2>Registros corporais</h2><span class="small muted">mais recentes</span></div>${ms.length?[...ms].reverse().slice(0,8).map(m=>`<div class="history-row"><div class="row between"><b>${fmtDate(m.date)}</b><span class="small muted">${m.weight||'—'} kg · ${m.waist||'—'} cm</span></div>${m.note?`<div class="small muted">${escapeHtml(m.note)}</div>`:''}</div>`).join(''):`<div class="empty"><strong>Comece pela linha de base</strong>Registre peso e cintura para acompanhar a evolução ao longo das 24 semanas.</div>`}</div>`
}

async function renderPlan(){const el=document.getElementById('screen-plan');const info=await currentProgramInfo();if(!selectedBlock)selectedBlock=info.blockNumber;const b=blockInfo(selectedBlock);const A=await exercisesFor(b.number,'A'),B=await exercisesFor(b.number,'B');
 el.innerHTML=`<div class="card"><div class="section-head"><h2>Plano de 24 semanas</h2><span class="badge">6 blocos</span></div><div class="toolbar">${PROGRAM.map(x=>`<button class="chip ${x.number===selectedBlock?'active':''}" onclick="selectBlock(${x.number})">Sem. ${x.startWeek}–${x.endWeek}</button>`).join('')}</div></div>
 <div class="card"><div class="row between"><div><div class="eyebrow">Bloco ${b.number}</div><h2 style="margin:4px 0 3px">${escapeHtml(b.title)}</h2><div class="small muted">Cardio: ${escapeHtml(b.cardio)}</div></div>${b.number===info.blockNumber?'<span class="badge green">Atual</span>':''}</div></div>
 <div class="card"><div class="section-head"><h2>Treino A</h2><span class="small muted">${A.length} exercícios</span></div>${A.map((x,i)=>`<div class="exercise-preview"><div class="num">${i+1}</div><div class="grow"><b>${escapeHtml(x.name)}</b><span>${x.targetSets} séries · ${escapeHtml(x.targetReps)} reps</span></div></div>`).join('')}</div>
 <div class="card"><div class="section-head"><h2>Treino B</h2><span class="small muted">${B.length} exercícios</span></div>${B.map((x,i)=>`<div class="exercise-preview"><div class="num">${i+1}</div><div class="grow"><b>${escapeHtml(x.name)}</b><span>${x.targetSets} séries · ${escapeHtml(x.targetReps)} reps</span></div></div>`).join('')}</div>`}


function isNativePlatform(){try{return !!window.Capacitor?.isNativePlatform?.()}catch(_){return false}}
async function sha256Text(text){
 if(!globalThis.crypto?.subtle)return null;
 const buf=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text));
 return [...new Uint8Array(buf)].map(b=>b.toString(16).padStart(2,'0')).join('');
}
async function collectBackupStores(){const stores={};for(const s of STORE_NAMES)stores[s]=await getAll(s);return stores}
function storeCounts(stores){return Object.fromEntries(STORE_NAMES.map(s=>[s,Array.isArray(stores?.[s])?stores[s].length:0]))}
async function buildBackupEnvelope(reason='manual'){
 const stores=await collectBackupStores();
 const checksum=await sha256Text(JSON.stringify(stores));
 return {format:'treino24-backup',formatVersion:BACKUP_FORMAT_VERSION,app:'Treino 24 Semanas',appVersion:APP_VERSION,schemaVersion:DB_VERSION,exportedAt:new Date().toISOString(),reason,environment:isNativePlatform()?'capacitor':'web',counts:storeCounts(stores),checksum,stores};
}
async function validateBackupPayload(raw){
 if(!raw||typeof raw!=='object'||!raw.stores||typeof raw.stores!=='object')throw new Error('Estrutura de backup não reconhecida.');
 const stores={};let total=0;
 for(const name of STORE_NAMES){
  const rows=raw.stores[name]??[];
  if(!Array.isArray(rows))throw new Error(`Tabela ${name} inválida.`);
  total+=rows.length;if(total>150000)throw new Error('Backup excede o limite de registros.');
  stores[name]=rows;
 }
 if(!stores.settings.some(x=>x&&typeof x.key==='string'))throw new Error('Configurações ausentes.');
 const badSets=stores.sets.filter(x=>x&&(!x.id||!x.workoutId||!x.exerciseId)).length;
 const badWorkouts=stores.workouts.filter(x=>x&&(!x.id||!x.date)).length;
 if(badSets||badWorkouts)throw new Error('Há registros essenciais incompletos no backup.');
 let verified=false;
 if(raw.checksum){
  const actual=await sha256Text(JSON.stringify(stores));
  if(actual&&actual!==raw.checksum)throw new Error('Checksum divergente: o arquivo pode estar corrompido ou alterado.');
  verified=!!actual;
 }
 return {stores,meta:{formatVersion:raw.formatVersion||1,appVersion:raw.appVersion||'legado',schemaVersion:raw.schemaVersion||raw.dbVersion||1,exportedAt:raw.exportedAt||'',checksum:raw.checksum||null,verified},counts:storeCounts(stores)};
}
async function createSnapshot(reason='manual'){
 const stores=await collectBackupStores(),createdAt=new Date().toISOString(),checksum=await sha256Text(JSON.stringify(stores));
 const row={id:`snap_${Date.now()}`,createdAt,reason,counts:storeCounts(stores),checksum,stores};
 await put(SNAPSHOT_STORE,row);
 const all=(await getAll(SNAPSHOT_STORE)).sort((a,b)=>(b.createdAt||'').localeCompare(a.createdAt||''));
 for(const old of all.slice(7))await deleteRecord(SNAPSHOT_STORE,old.id);
 return row;
}
async function maybeDailySnapshot(){
 const last=await setting('lastAutoSnapshotDate','');
 if(last===todayISO())return;
 await createSnapshot('automático diário');
 await setSetting('lastAutoSnapshotDate',todayISO());
}
async function checkDataIntegrity(){
 const [workouts,exercises,sets,wex,progress,blocks]=await Promise.all([getAll('workouts'),getAll('exercises'),getAll('sets'),getAll('workoutExercises'),getAll('exerciseProgress'),getAll('programBlocks')]);
 const wids=new Set(workouts.map(x=>x.id)),eids=new Set(exercises.map(x=>x.id));const issues=[];
 const orphanSets=sets.filter(x=>!wids.has(x.workoutId)||!eids.has(x.exerciseId));if(orphanSets.length)issues.push({type:'sets',count:orphanSets.length,label:'Séries órfãs',ids:orphanSets.map(x=>x.id)});
 const orphanWex=wex.filter(x=>!wids.has(x.workoutId)||!eids.has(x.exerciseId));if(orphanWex.length)issues.push({type:'workoutExercises',count:orphanWex.length,label:'Exercícios de treino órfãos',ids:orphanWex.map(x=>x.id)});
 const orphanProgress=progress.filter(x=>(x.workoutId&&!wids.has(x.workoutId))||!eids.has(x.exerciseId));if(orphanProgress.length)issues.push({type:'exerciseProgress',count:orphanProgress.length,label:'Registros de progresso órfãos',ids:orphanProgress.map(x=>x.id)});
 if(blocks.length<6)issues.push({type:'seed',count:6-blocks.length,label:'Blocos do plano ausentes',ids:[]});
 return {ok:issues.length===0,issues,total:issues.reduce((a,x)=>a+x.count,0)};
}
async function openIntegrityReport(){
 const report=await checkDataIntegrity();
 openSheet(`<div class="row between"><div><div class="eyebrow">Integridade local</div><h2 style="margin:4px 0">${report.ok?'Banco consistente':'Atenção necessária'}</h2></div><span class="badge ${report.ok?'green':'orange'}">${report.ok?'OK':report.total+' ocorrência(s)'}</span></div><div class="security-box" style="margin-top:12px">${report.ok?'Não foram encontrados registros órfãos ou inconsistências estruturais.':'Crie um snapshot antes de reparar. O reparo remove apenas registros sem vínculo válido.'}</div>${report.issues.map(x=>`<div class="integrity-line"><span>${escapeHtml(x.label)}</span><b>${x.count}</b></div>`).join('')}${!report.ok?'<button class="primary" style="width:100%;margin-top:12px" onclick="repairIntegrity()">Criar snapshot e reparar</button>':''}`);
}
async function repairIntegrity(){
 const report=await checkDataIntegrity();if(report.ok){toast('Banco já está consistente');return}
 await createSnapshot('antes-reparo');
 for(const issue of report.issues){if(issue.type==='seed')continue;for(const id of issue.ids)await deleteRecord(issue.type,id)}
 await ensureSeed();closeSheet();await renderAll();toast('Integridade reparada');
}
async function restoreSnapshot(id){
 const snap=await get(SNAPSHOT_STORE,id);if(!snap)return toast('Snapshot não encontrado');
 if(!confirm(`Restaurar snapshot de ${new Date(snap.createdAt).toLocaleString('pt-BR')}?`))return;
 await createSnapshot('antes-restauração');
 await replaceDataStoresAtomically(snap.stores);await ensureSeed();await renderAll();toast('Snapshot restaurado');
}
async function createManualSnapshot(){await createSnapshot('manual');await renderSettings();toast('Snapshot local criado')}
function backupDateLabel(iso){try{return new Date(iso).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})}catch(_){return iso||'—'}}

async function renderSettings(){
 const el=document.getElementById('screen-settings');
 const start=await setting('startDate',todayISO()),rest=await setting('restDefault',75),goalW=await setting('goalWeight',78),goalWaist=await setting('goalWaist',''),profile=await setting('profileName','Jal'),progressUpper=await setting('progressUpperPct',2.5),progressLower=await setting('progressLowerPct',5);
 const counts={};for(const s of STORE_NAMES)counts[s]=(await getAll(s)).length;
 const snapshots=(await getAll(SNAPSHOT_STORE)).sort((a,b)=>(b.createdAt||'').localeCompare(a.createdAt||'')).slice(0,5);
 const integrity=await checkDataIntegrity();
 el.innerHTML=`<div class="card"><div class="section-head"><h2>Ajustes do plano</h2></div><div class="field"><label>Nome</label><input id="sName" value="${escapeHtml(profile)}"></div><div class="field"><label>Data de início</label><input id="sStart" type="date" value="${start}"></div><div class="grid2"><div class="field"><label>Descanso padrão (s)</label><input id="sRest" type="number" min="20" max="300" step="5" value="${rest}"></div><div class="field"><label>Meta de peso (kg)</label><input id="sGoalW" inputmode="decimal" value="${goalW}"></div></div><div class="field"><label>Meta de cintura (cm)</label><input id="sGoalWaist" inputmode="decimal" value="${goalWaist}"></div><div class="grid2"><div class="field"><label>Progressão · superiores (%)</label><input id="sProgressUpper" type="number" min="1" max="10" step=".5" value="${progressUpper}"></div><div class="field"><label>Progressão · pernas (%)</label><input id="sProgressLower" type="number" min="1" max="10" step=".5" value="${progressLower}"></div></div><div class="small muted" style="margin:-2px 0 12px">Usado apenas quando todas as séries atingem o topo da faixa de repetições com RIR adequado.</div><button class="primary" style="width:100%" onclick="saveSettings()">Salvar ajustes</button></div>
 <div class="card"><div class="section-head"><h2>Armazenamento local</h2><div class="db-status"><span class="db-dot ok"></span>IndexedDB ativo</div></div><div class="setting-row"><div><b>Aplicativo</b><span>v${APP_VERSION} · schema ${DB_VERSION}</span></div><span class="badge green">Offline</span></div><div class="setting-row"><div><b>Integridade</b><span>${integrity.ok?'sem inconsistências detectadas':integrity.total+' ocorrência(s)'}</span></div><button class="mini-btn" onclick="openIntegrityReport()">${integrity.ok?'Verificar':'Revisar'}</button></div><div class="setting-row"><div><b>Treinos</b><span>registros locais</span></div><b>${counts.workouts}</b></div><div class="setting-row"><div><b>Medições</b><span>peso e cintura</span></div><b>${counts.bodyMeasurements}</b></div><div class="setting-row"><div><b>Séries</b><span>registros individuais</span></div><b>${counts.sets}</b></div></div>
 <div class="card"><div class="section-head"><h2>Backup e segurança</h2><span class="native-ready">pronto para APK</span></div><div class="security-box">O backup agora possui versão, contagem de registros e SHA‑256 quando disponível. Antes de importar, restaurar, reparar ou apagar dados, o app cria uma cópia local de segurança.</div><div class="row wrap" style="margin-top:12px"><button class="ghost" onclick="exportData()">Exportar arquivo</button><button class="ghost" onclick="shareBackup()">Compartilhar</button><button class="ghost" onclick="document.getElementById('importBackup').click()">Importar</button><button class="danger" onclick="resetDatabase()">Apagar dados</button></div><input id="importBackup" type="file" accept="application/json,.json" hidden onchange="importData(this.files[0]);this.value=''"><div class="small muted" style="margin-top:10px">Snapshots locais não sobrevivem à desinstalação do app. Para proteger contra perda do aparelho ou desinstalação, exporte o arquivo de backup.</div></div>
 <div class="card"><div class="section-head"><h2>Snapshots locais</h2><button onclick="createManualSnapshot()">Criar agora</button></div>${snapshots.length?`<div class="backup-list">${snapshots.map(s=>`<div class="backup-item"><div class="backup-main"><b>${escapeHtml(s.reason||'snapshot')}</b><span>${backupDateLabel(s.createdAt)} · ${s.counts?.workouts||0} treinos · ${s.counts?.sets||0} séries</span></div><button class="mini-btn" onclick="restoreSnapshot('${s.id}')">Restaurar</button></div>`).join('')}</div>`:'<div class="empty"><strong>Nenhum snapshot ainda</strong>O app criará cópias automaticamente antes de operações críticas e, no máximo, uma cópia diária ao concluir treinos.</div>'}</div>
 <div class="card"><div class="section-head"><h2>Preparação Android</h2><span class="badge green">Capacitor-ready</span></div><div class="setting-row"><div><b>Safe areas</b><span>notch e barra de navegação</span></div><b class="status-good">OK</b></div><div class="setting-row"><div><b>Navegação</b><span>gancho para botão voltar do Android</span></div><b class="status-good">OK</b></div><div class="setting-row"><div><b>Persistência</b><span>IndexedDB local</span></div><b class="status-good">OK</b></div><div class="small muted" style="margin-top:8px">Projeto Capacitor organizado para Android. O banco IndexedDB e os backups permanecem locais no dispositivo.</div></div>`}

async function renderCurrent(){if(currentScreen==='home')await renderHome();if(currentScreen==='history')await renderHistory();if(currentScreen==='progress')await renderProgress();if(currentScreen==='plan')await renderPlan();if(currentScreen==='settings')await renderSettings()}
async function renderAll(){await Promise.all([renderHome(),renderHistory(),renderProgress(),renderPlan(),renderSettings()])}
function switchScreen(name){currentScreen=name;document.querySelectorAll('.screen').forEach(x=>x.classList.toggle('active',x.id===`screen-${name}`));document.querySelectorAll('.nav button').forEach(x=>x.classList.toggle('active',x.dataset.screen===name));document.getElementById('screenTitle').textContent={home:'Hoje',history:'Histórico',progress:'Evolução',plan:'Plano',settings:'Ajustes'}[name]||'Treino';renderCurrent();window.scrollTo({top:0,behavior:'smooth'})}
async function selectBlock(n){selectedBlock=n;await renderPlan()}

function numVal(v){const n=Number(String(v??'').replace(',','.'));return Number.isFinite(n)?n:''}
function fmtNum(v){if(v===''||v==null)return '';return String(v).replace('.',',')}
function secondsFmt(s){s=Math.max(0,Math.round(s||0));return `${String(Math.floor(s/60)).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`}

function dateDaysAgo(days){const d=new Date();d.setHours(12,0,0,0);d.setDate(d.getDate()-days);return d.toISOString().slice(0,10)}
function historyPeriodStart(period){if(period==='7')return dateDaysAgo(6);if(period==='30')return dateDaysAgo(29);if(period==='90')return dateDaysAgo(89);return ''}
function changeHistoryFilter(kind,value){if(kind==='status')historyStatus=value;if(kind==='type')historyType=value;if(kind==='period')historyPeriod=value;renderHistory()}
function deltaText(current,first,unit='',inverse=false){if(current==null||first==null||current===''||first==='')return '<span class="delta neutral">—</span>';const d=Number(current)-Number(first);if(!Number.isFinite(d))return '<span class="delta neutral">—</span>';const cls=Math.abs(d)<0.0001?'neutral':((inverse?d<0:d>0)?'good':'bad');const sign=d>0?'+':'';return `<span class="delta ${cls}">${sign}${fmtNum(Math.round(d*10)/10)}${unit}</span>`}
function svgLineChart(points,{unit='',inverse=false}={}){const clean=points.filter(p=>Number.isFinite(Number(p.value))).map(p=>({...p,value:Number(p.value)}));if(clean.length<2)return '<div class="chart-empty">São necessários pelo menos 2 registros para formar o gráfico.</div>';const W=620,H=210,pad={l:36,r:18,t:22,b:34};let min=Math.min(...clean.map(p=>p.value)),max=Math.max(...clean.map(p=>p.value));if(min===max){min-=1;max+=1}else{const gap=(max-min)*.15;min-=gap;max+=gap}const x=i=>pad.l+(clean.length===1?0:i*(W-pad.l-pad.r)/(clean.length-1));const y=v=>pad.t+(max-v)*(H-pad.t-pad.b)/(max-min);const coords=clean.map((p,i)=>[x(i),y(p.value)]);const line=coords.map((c,i)=>`${i?'L':'M'} ${c[0].toFixed(1)} ${c[1].toFixed(1)}`).join(' ');const area=`${line} L ${coords.at(-1)[0].toFixed(1)} ${(H-pad.b).toFixed(1)} L ${coords[0][0].toFixed(1)} ${(H-pad.b).toFixed(1)} Z`;const grids=[0,.25,.5,.75,1].map(k=>{const yy=pad.t+k*(H-pad.t-pad.b),val=max-k*(max-min);return `<line class="chart-grid" x1="${pad.l}" y1="${yy}" x2="${W-pad.r}" y2="${yy}"/><text class="chart-label" x="2" y="${yy+3}">${fmtNum(Math.round(val*10)/10)}</text>`}).join('');const skip=Math.max(1,Math.ceil(clean.length/6));const dots=clean.map((p,i)=>{const showLabel=i===0||i===clean.length-1||i%skip===0;return `<circle class="chart-dot" cx="${coords[i][0]}" cy="${coords[i][1]}" r="4"/>${showLabel?`<text class="chart-label" text-anchor="middle" x="${coords[i][0]}" y="${H-10}">${fmtDate(p.date)}</text>`:''}${(i===0||i===clean.length-1)?`<text class="chart-value" text-anchor="middle" x="${coords[i][0]}" y="${Math.max(12,coords[i][1]-9)}">${fmtNum(Math.round(p.value*10)/10)}${unit}</text>`:''}`}).join('');return `<div class="chart-wrap"><svg class="chart" viewBox="0 0 ${W} ${H}" role="img"><path class="chart-area" d="${area}"/>${grids}<path class="chart-line" d="${line}"/>${dots}</svg></div>`}
function weekKey(date,start){return weekFromDate(date,start)}
function weekBarChart(rows,maxWeeks=8){if(!rows.length)return '<div class="chart-empty">Ainda não há treinos suficientes para este gráfico.</div>';const data=rows.slice(-maxWeeks),max=Math.max(1,...data.map(x=>x.value));return `<div class="week-bars">${data.map(x=>{const h=Math.max(4,Math.round((x.value/max)*100));return `<div class="week-bar" style="--h:${h}%"><i style="height:${h}%"></i><em>${x.labelValue??Math.round(x.value)}</em><span>${escapeHtml(x.label)}</span></div>`}).join('')}</div>`}
async function exerciseNameProgress(){const progresses=await getAll('exerciseProgress'),exercises=await getAll('exercises'),map=new Map(exercises.map(x=>[x.id,x.name]));const grouped={};for(const p of progresses){const name=map.get(p.exerciseId);if(!name)continue;(grouped[name]??=[]).push(p)}Object.values(grouped).forEach(a=>a.sort((x,y)=>(x.date||'').localeCompare(y.date||'')));return grouped}


async function ensureWorkoutExerciseRows(workout,exs){const existing=await indexAll('workoutExercises','workoutId',workout.id);if(existing.length)return existing.sort((a,b)=>a.order-b.order);const rows=exs.map(x=>({id:`${workout.id}_${x.id}`,workoutId:workout.id,exerciseId:x.id,name:x.name,order:x.order,targetSets:x.targetSets,targetReps:x.targetReps}));await bulkPut('workoutExercises',rows);return rows}
async function previousExercisePerformance(exerciseId,excludeWorkoutId){const workouts=(await getAll('workouts')).filter(w=>w.status==='completed'&&w.id!==excludeWorkoutId).sort((a,b)=>(b.completedAt||b.startedAt||b.date||'').localeCompare(a.completedAt||a.startedAt||a.date||''));for(const w of workouts){const sets=(await indexAll('sets','workoutId',w.id)).filter(x=>x.exerciseId===exerciseId&&x.completed).sort((a,b)=>a.setNumber-b.setNumber);if(sets.length)return{workout:w,sets}}return null}

function targetRepRange(text){const nums=String(text||'').match(/\d+/g)?.map(Number)||[];if(!nums.length)return{min:null,max:null};return{min:nums[0],max:nums.length>1?nums[1]:nums[0]}}
function median(nums){const a=nums.filter(Number.isFinite).sort((x,y)=>x-y);if(!a.length)return 0;const m=Math.floor(a.length/2);return a.length%2?a[m]:(a[m-1]+a[m])/2}
function roundLoad(n){return Math.round(Number(n)*2)/2}
function lowerBodyExercise(name){return /agach|leg press|hack|extensora|flexora|stiff|afundo|passada|mesa flexora/i.test(String(name||''))}
function progressionAdvice(ex,prev,upperPct=2.5,lowerPct=5){
 const range=targetRepRange(ex.targetReps);
 if(!prev||!prev.sets?.length)return{action:'base',label:'Criar referência',reason:'Ainda não há sessão anterior suficiente. Registre carga, reps e RIR para liberar uma recomendação automática.',suggestedWeight:null};
 const sets=prev.sets.filter(s=>s.completed);
 const reps=sets.map(s=>Number(s.reps)).filter(Number.isFinite);
 const weights=sets.map(s=>Number(s.weight)).filter(x=>Number.isFinite(x)&&x>0);
 const rirs=sets.map(s=>Number(s.rir)).filter(Number.isFinite);
 if(!range.min||!reps.length||!weights.length)return{action:'base',label:'Completar dados',reason:'A sessão anterior não tem carga e repetições suficientes para uma sugestão confiável.',suggestedWeight:null};
 const workWeight=median(weights),avgRir=rirs.length?rirs.reduce((a,b)=>a+b,0)/rirs.length:null;
 const below=reps.filter(r=>r<range.min).length,atTop=reps.filter(r=>r>=range.max).length;
 const fullEnough=sets.length>=Number(ex.targetSets||1);
 const pct=lowerBodyExercise(ex.name)?Number(lowerPct||5):Number(upperPct||2.5);
 if(!fullEnough)return{action:'hold',label:'Manter carga',reason:`Na sessão anterior foram concluídas ${sets.length}/${ex.targetSets} séries. Consolide o volume antes de subir.`,suggestedWeight:roundLoad(workWeight)};
 if(atTop===sets.length&&(avgRir==null||avgRir>=1)){
   const next=roundLoad(workWeight*(1+pct/100));
   return{action:'up',label:'Subir carga',reason:`Todas as séries chegaram ao topo da faixa (${range.max} reps)${avgRir!=null?` com RIR médio ${avgRir.toFixed(1).replace('.',',')}`:''}. Sugestão conservadora: +${fmtNum(pct)}%.`,suggestedWeight:next};
 }
 if(below>=Math.ceil(sets.length/2)||(below>0&&avgRir!=null&&avgRir<=0.5)){
   const next=roundLoad(workWeight*.95);
   return{action:'down',label:'Reduzir levemente',reason:`Houve queda abaixo de ${range.min} reps em ${below} série(s)${avgRir!=null?` e RIR médio ${avgRir.toFixed(1).replace('.',',')}`:''}. Reduza cerca de 5% e recupere a faixa.`,suggestedWeight:next};
 }
 if(reps.every(r=>r>=range.min)){
   return{action:'hold',label:'Manter carga',reason:`A faixa mínima foi cumprida. Mantenha a carga e tente aproximar todas as séries de ${range.max} reps com RIR 1–2.`,suggestedWeight:roundLoad(workWeight)};
 }
 return{action:'hold',label:'Consolidar',reason:`Ainda há variação entre as séries. Mantenha a carga até cumprir pelo menos ${range.min} reps em todas elas com boa execução.`,suggestedWeight:roundLoad(workWeight)};
}
function progressionMarkup(advice,workoutId,ex){
 const weight=advice.suggestedWeight;
 return `<div class="progression-box ${advice.action}"><div class="progression-title"><b>Progressão inteligente</b><span class="progression-action">${escapeHtml(advice.label)}</span></div><div class="progression-reason">${escapeHtml(advice.reason)}</div>${weight?`<div class="progression-load"><div><span class="small muted">Carga sugerida</span><strong style="display:block">~${fmtNum(weight)} kg</strong></div><button class="mini-btn" onclick="applySuggestedLoad('${workoutId}','${ex.id}',${ex.targetSets},${weight})">Usar sugestão</button></div>`:''}</div>`;
}
async function applySuggestedLoad(workoutId,exerciseId,targetSets,weight){
 for(let n=1;n<=targetSets;n++){
  const id=`${workoutId}_${exerciseId}_${n}`;let row=await get('sets',id)||{id,workoutId,exerciseId,setNumber:n,completed:false,reps:'',rir:''};
  if(!row.completed&&(row.weight===''||row.weight==null)){row.weight=Number(weight);row.updatedAt=new Date().toISOString();await put('sets',row)}
  const input=document.getElementById(`weight_${exerciseId}_${n}`);if(input&&(input.value===''||input.value==null))input.value=fmtNum(weight);
 }
 await touchWorkout(workoutId);toast(`Carga sugerida aplicada · ${fmtNum(weight)} kg`);
}
async function startOrResumeWorkout(){
 let info=await currentProgramInfo();let workout=info.draft;
 if(!workout){workout={id:uid('workout'),date:todayISO(),week:info.week,blockNumber:info.blockNumber,type:info.type,status:'draft',startedAt:new Date().toISOString(),updatedAt:new Date().toISOString(),cardioMinutes:'',notes:'',durationMin:null,volume:0,completedSets:0};await put('workouts',workout);const exs=await exercisesFor(info.blockNumber,info.type);await ensureWorkoutExerciseRows(workout,exs)}
 activeWorkoutId=workout.id;await openWorkoutRunner(workout.id)
}
async function openWorkoutRunner(workoutId){
 const workout=await get('workouts',workoutId);if(!workout)return;activeWorkoutId=workoutId;const exs=await exercisesFor(workout.blockNumber,workout.type);await ensureWorkoutExerciseRows(workout,exs);const allSets=await indexAll('sets','workoutId',workoutId);const restDefault=await setting('restDefault',75);const upperPct=Number(await setting('progressUpperPct',2.5))||2.5;const lowerPct=Number(await setting('progressLowerPct',5))||5;
 let completed=allSets.filter(x=>x.completed).length,total=exs.reduce((a,x)=>a+x.targetSets,0),volume=allSets.filter(x=>x.completed).reduce((a,x)=>a+(Number(x.weight)||0)*(Number(x.reps)||0),0);
 let cards=[];for(const [i,x] of exs.entries()){const saved=allSets.filter(y=>y.exerciseId===x.id).sort((a,b)=>a.setNumber-b.setNumber);const prev=await previousExercisePerformance(x.id,workoutId);const prevText=prev?prev.sets.map(s=>`${fmtNum(s.weight)||'—'}kg×${s.reps||'—'}${s.rir!==''&&s.rir!=null?` RIR${s.rir}`:''}`).join(' · '):'Sem registro anterior neste bloco';const advice=progressionAdvice(x,prev,upperPct,lowerPct);const doneCount=saved.filter(z=>z.completed).length;let rows='';for(let n=1;n<=x.targetSets;n++){const sv=saved.find(z=>z.setNumber===n)||{};const pv=prev?.sets.find(z=>z.setNumber===n)||{};rows+=`<div class="set-row"><div class="set-no">${n}</div><input id="weight_${x.id}_${n}" class="set-input" inputmode="decimal" aria-label="Carga série ${n}" placeholder="${pv.weight??'kg'}" value="${fmtNum(sv.weight)}" oninput="queueSetSave('${workoutId}','${x.id}',${n},'weight',this.value)"><input class="set-input" inputmode="numeric" aria-label="Repetições série ${n}" placeholder="${pv.reps??'reps'}" value="${sv.reps??''}" oninput="queueSetSave('${workoutId}','${x.id}',${n},'reps',this.value)"><input class="set-input" inputmode="numeric" aria-label="RIR série ${n}" placeholder="RIR" value="${sv.rir??''}" oninput="queueSetSave('${workoutId}','${x.id}',${n},'rir',this.value)"><button class="set-check ${sv.completed?'checked':''}" aria-label="Concluir série ${n}" onclick="toggleSetComplete('${workoutId}','${x.id}',${n},this)">${sv.completed?'✓':'·'}</button></div>`}
 cards.push(`<div class="exercise-card ${doneCount===x.targetSets?'done':''}" id="exercise_${x.id}"><div class="exercise-head"><div class="num">${i+1}</div><div class="grow"><h3>${escapeHtml(x.name)}</h3><p>${x.targetSets} séries · ${escapeHtml(x.targetReps)} reps · alvo RIR 1–2</p></div><span class="badge ${doneCount===x.targetSets?'green':''}" id="exCount_${x.id}">${doneCount}/${x.targetSets}</span></div><div class="previous"><b>Anterior:</b> ${escapeHtml(prevText)}</div>${progressionMarkup(advice,workoutId,x)}<div class="set-head"><span>#</span><span>kg</span><span>reps</span><span>RIR</span><span>✓</span></div>${rows}</div>`)}
 const elapsed=workout.startedAt?Math.max(0,Math.floor((Date.now()-new Date(workout.startedAt).getTime())/60000)):0;
 document.getElementById('runnerContent').innerHTML=`<div class="runner-top"><div class="row between"><button class="icon-btn" onclick="closeWorkoutRunner()" aria-label="Fechar treino">←</button><div class="grow"><div class="runner-title">Treino ${workout.type} · Semana ${workout.week}</div><div class="runner-meta">Bloco ${workout.blockNumber} · ${escapeHtml(blockInfo(workout.blockNumber).title)}</div></div><span class="badge orange" id="runnerPct">${completed}/${total}</span></div></div>
 <div class="workout-summary"><div class="kpi"><strong id="runnerCompleted">${completed}</strong><span>séries feitas</span></div><div class="kpi"><strong id="runnerVolume">${Math.round(volume).toLocaleString('pt-BR')}</strong><span>volume · kg</span></div><div class="kpi"><strong id="runnerElapsed">${elapsed}m</strong><span>desde o início</span></div></div>${cards.join('')}
 <div class="exercise-card"><div class="section-head"><h2>Finalização</h2><span class="badge">Cardio ${escapeHtml(blockInfo(workout.blockNumber).cardio)}</span></div><div class="grid2"><div class="field"><label>Cardio realizado (min)</label><input id="workoutCardio" type="number" min="0" max="120" inputmode="numeric" value="${workout.cardioMinutes??''}" oninput="queueWorkoutField('cardioMinutes',this.value)"></div><div class="field"><label>Percepção do treino</label><select id="workoutFeeling" onchange="queueWorkoutField('feeling',this.value)"><option value="" ${!workout.feeling?'selected':''}>—</option><option value="leve" ${workout.feeling==='leve'?'selected':''}>Leve</option><option value="bom" ${workout.feeling==='bom'?'selected':''}>Bom</option><option value="pesado" ${workout.feeling==='pesado'?'selected':''}>Pesado</option></select></div></div><div class="field"><label>Observações</label><textarea class="inline-note" id="workoutNotes" placeholder="Opcional" oninput="queueWorkoutField('notes',this.value)">${escapeHtml(workout.notes||'')}</textarea></div></div>
 <div class="runner-footer"><div class="timer-box ${restTimer.running||restTimer.remaining>0?'active':''}" id="timerBox"><div><div class="small muted">Descanso</div><div class="timer-time" id="timerTime">${secondsFmt(restTimer.remaining||restDefault)}</div></div><div class="timer-actions"><button class="ghost" onclick="addRest(30)">+30s</button><button class="ghost" onclick="toggleRestTimer()" id="timerPause">${restTimer.running?'Pausar':'Iniciar'}</button><button class="ghost" onclick="skipRest()">Pular</button></div></div><div class="runner-actions"><button class="ghost" onclick="closeWorkoutRunner()">Salvar e sair</button><button class="primary" onclick="finishWorkout('${workoutId}')">Concluir treino</button></div></div>`;
 document.getElementById('runnerBack').classList.add('open');document.getElementById('runnerBack').setAttribute('aria-hidden','false');document.body.style.overflow='hidden';if(restTimer.running)renderTimer();
}
async function queueSetSave(workoutId,exerciseId,setNumber,field,value){const key=`${workoutId}_${exerciseId}_${setNumber}`;clearTimeout(setSaveTimers.get(key));setSaveTimers.set(key,setTimeout(()=>saveSetField(workoutId,exerciseId,setNumber,field,value),300))}
async function saveSetField(workoutId,exerciseId,setNumber,field,value){const id=`${workoutId}_${exerciseId}_${setNumber}`;let row=await get('sets',id)||{id,workoutId,exerciseId,setNumber,completed:false};row[field]=field==='weight'?numVal(value):field==='reps'||field==='rir'?(value===''?'':Number(value)):value;row.updatedAt=new Date().toISOString();await put('sets',row);await touchWorkout(workoutId);updateRunnerStats(workoutId)}
async function toggleSetComplete(workoutId,exerciseId,setNumber,btn){const id=`${workoutId}_${exerciseId}_${setNumber}`;let row=await get('sets',id)||{id,workoutId,exerciseId,setNumber,weight:'',reps:'',rir:''};row.completed=!row.completed;row.completedAt=row.completed?new Date().toISOString():null;row.updatedAt=new Date().toISOString();await put('sets',row);btn.classList.toggle('checked',row.completed);btn.textContent=row.completed?'✓':'·';await touchWorkout(workoutId);await updateExerciseState(workoutId,exerciseId);await updateRunnerStats(workoutId);if(row.completed)startRest(await setting('restDefault',75))}
async function touchWorkout(workoutId){const w=await get('workouts',workoutId);if(w){w.updatedAt=new Date().toISOString();await put('workouts',w)}}
async function updateExerciseState(workoutId,exerciseId){const ex=await get('exercises',exerciseId);if(!ex)return;const sets=(await indexAll('sets','workoutId',workoutId)).filter(x=>x.exerciseId===exerciseId&&x.completed);const badge=document.getElementById(`exCount_${exerciseId}`),card=document.getElementById(`exercise_${exerciseId}`);if(badge){badge.textContent=`${sets.length}/${ex.targetSets}`;badge.classList.toggle('green',sets.length>=ex.targetSets)}if(card)card.classList.toggle('done',sets.length>=ex.targetSets)}
async function updateRunnerStats(workoutId){if(activeWorkoutId!==workoutId)return;const w=await get('workouts',workoutId);if(!w)return;const exs=await exercisesFor(w.blockNumber,w.type),total=exs.reduce((a,x)=>a+x.targetSets,0),sets=(await indexAll('sets','workoutId',workoutId)).filter(x=>x.completed),vol=sets.reduce((a,x)=>a+(Number(x.weight)||0)*(Number(x.reps)||0),0);const c=document.getElementById('runnerCompleted'),v=document.getElementById('runnerVolume'),p=document.getElementById('runnerPct'),e=document.getElementById('runnerElapsed');if(c)c.textContent=sets.length;if(v)v.textContent=Math.round(vol).toLocaleString('pt-BR');if(p)p.textContent=`${sets.length}/${total}`;if(e&&w.startedAt)e.textContent=`${Math.max(0,Math.floor((Date.now()-new Date(w.startedAt).getTime())/60000))}m`}
function startRest(seconds){clearInterval(restTimer.interval);restTimer.total=Number(seconds)||75;restTimer.remaining=restTimer.total;restTimer.running=true;restTimer.interval=setInterval(()=>{if(!restTimer.running)return;restTimer.remaining=Math.max(0,restTimer.remaining-1);renderTimer();if(restTimer.remaining<=0){clearInterval(restTimer.interval);restTimer.interval=null;restTimer.running=false;renderTimer();try{navigator.vibrate&&navigator.vibrate([120,80,120])}catch(_){}}},1000);renderTimer()}
function renderTimer(){const box=document.getElementById('timerBox'),time=document.getElementById('timerTime'),pause=document.getElementById('timerPause');if(box)box.classList.toggle('active',restTimer.running||restTimer.remaining>0);if(time)time.textContent=secondsFmt(restTimer.remaining);if(pause)pause.textContent=restTimer.running?'Pausar':'Continuar'}
function addRest(s){restTimer.remaining+=s;restTimer.total+=s;renderTimer()}
function toggleRestTimer(){if(restTimer.remaining<=0)return startRest(restTimer.total||75);restTimer.running=!restTimer.running;renderTimer()}
function skipRest(){clearInterval(restTimer.interval);restTimer.interval=null;restTimer.remaining=0;restTimer.running=false;renderTimer()}
let workoutFieldTimer=null;function queueWorkoutField(field,value){clearTimeout(workoutFieldTimer);workoutFieldTimer=setTimeout(async()=>{if(!activeWorkoutId)return;const w=await get('workouts',activeWorkoutId);if(!w)return;w[field]=field==='cardioMinutes'?(value===''?'':Number(value)):value;w.updatedAt=new Date().toISOString();await put('workouts',w)},300)}
async function finishWorkout(workoutId){const w=await get('workouts',workoutId);if(!w)return;const sets=(await indexAll('sets','workoutId',workoutId)).filter(x=>x.completed);if(!sets.length&&!confirm('Nenhuma série foi marcada como concluída. Finalizar mesmo assim?'))return;const vol=sets.reduce((a,x)=>a+(Number(x.weight)||0)*(Number(x.reps)||0),0);w.status='completed';w.completedAt=new Date().toISOString();w.durationMin=Math.max(1,Math.round((new Date(w.completedAt)-new Date(w.startedAt||w.completedAt))/60000));w.volume=vol;w.completedSets=sets.length;w.cardioMinutes=numVal(document.getElementById('workoutCardio')?.value)||w.cardioMinutes||0;w.notes=document.getElementById('workoutNotes')?.value??w.notes??'';w.feeling=document.getElementById('workoutFeeling')?.value??w.feeling??'';await put('workouts',w);for(const exId of [...new Set(sets.map(x=>x.exerciseId))]){const es=sets.filter(x=>x.exerciseId===exId);await put('exerciseProgress',{id:`${exId}_${w.id}`,exerciseId:exId,workoutId:w.id,date:w.date,maxWeight:Math.max(0,...es.map(x=>Number(x.weight)||0)),totalVolume:es.reduce((a,x)=>a+(Number(x.weight)||0)*(Number(x.reps)||0),0),completedSets:es.length})}await maybeDailySnapshot();skipRest();closeWorkoutRunner();await renderAll();toast(`Treino concluído · ${w.durationMin} min`)}
async function closeWorkoutRunner(){if(activeWorkoutId)await updateRunnerStats(activeWorkoutId);document.getElementById('runnerBack').classList.remove('open');document.getElementById('runnerBack').setAttribute('aria-hidden','true');document.body.style.overflow='';activeWorkoutId=null;await renderHome();await renderHistory()}
async function openWorkoutHistory(workoutId){
 const w=await get('workouts',workoutId);if(!w)return;const exs=await exercisesFor(w.blockNumber,w.type);const sets=await indexAll('sets','workoutId',w.id);let prev=null;const all=(await getAll('workouts')).filter(x=>x.status==='completed'&&x.type===w.type&&x.id!==w.id&&x.date<w.date).sort((a,b)=>(b.date||'').localeCompare(a.date||''));prev=all[0]||null;
 const cards=exs.map(x=>{const ss=sets.filter(s=>s.exerciseId===x.id&&s.completed).sort((a,b)=>a.setNumber-b.setNumber),vol=ss.reduce((a,z)=>a+(Number(z.weight)||0)*(Number(z.reps)||0),0),max=Math.max(0,...ss.map(z=>Number(z.weight)||0));return `<div class="exercise-preview"><div class="num">${x.order}</div><div class="grow"><b>${escapeHtml(x.name)}</b><span>${ss.length?ss.map(z=>`${fmtNum(z.weight)||'—'} kg × ${z.reps||'—'}${z.rir!==''&&z.rir!=null?` · RIR ${z.rir}`:''}`).join('<br>'):'Sem séries concluídas'}${ss.length?`<br>${Math.round(vol).toLocaleString('pt-BR')} kg de volume · máx. ${fmtNum(max)} kg`:''}</span></div></div>`}).join('');
 const comp=prev&&w.volume?Math.round(((Number(w.volume)-Number(prev.volume||0))/Math.max(1,Number(prev.volume||1)))*100):null;
 openSheet(`<div class="row between"><div><div class="eyebrow">${fmtDate(w.date)} · Semana ${w.week||'—'}</div><h2 style="margin:4px 0">Treino ${w.type}</h2><div class="small muted">Bloco ${w.blockNumber||'—'}${w.source==='legacy'?' · importado':''}</div></div><span class="badge ${w.status==='completed'?'green':'orange'}">${w.status==='completed'?'Concluído':'Rascunho'}</span></div><div class="detail-stats"><div class="detail-stat"><b>${w.durationMin||'—'}${w.durationMin?'m':''}</b><span>duração</span></div><div class="detail-stat"><b>${w.completedSets||0}</b><span>séries</span></div><div class="detail-stat"><b>${w.volume?Math.round(w.volume/1000*10)/10+'t':'—'}</b><span>volume</span></div></div>${comp!=null?`<div class="previous"><b>Comparação:</b> ${comp>=0?'+':''}${comp}% de volume vs. treino ${w.type} anterior.</div>`:''}${cards}${w.cardioMinutes?`<div class="previous" style="margin-top:10px"><b>Cardio:</b> ${w.cardioMinutes} min</div>`:''}${w.feeling?`<div class="previous"><b>Percepção:</b> ${w.feeling}/5</div>`:''}${w.notes?`<div class="previous"><b>Notas:</b> ${escapeHtml(w.notes)}</div>`:''}`)
}

function openMeasureSheet(){openSheet(`<h2 style="margin:0 0 12px">Registrar evolução</h2><div class="grid2"><div class="field"><label>Peso (kg)</label><input id="mWeight" inputmode="decimal" placeholder="83,0"></div><div class="field"><label>Cintura (cm)</label><input id="mWaist" inputmode="decimal" placeholder="90"></div></div><div class="field"><label>Observação</label><input id="mNote" placeholder="Opcional"></div><button class="primary" style="width:100%" onclick="saveMeasurement()">Salvar medição</button>`)}
function openSheet(html){document.getElementById('sheetContent').innerHTML=html;document.getElementById('sheetBack').classList.add('open')}
function closeSheet(){document.getElementById('sheetBack').classList.remove('open')}
async function saveMeasurement(){const w=Number(String(document.getElementById('mWeight').value).replace(',','.'))||'',wa=Number(String(document.getElementById('mWaist').value).replace(',','.'))||'',note=document.getElementById('mNote').value.trim();if(!w&&!wa){toast('Informe peso ou cintura');return}await put('bodyMeasurements',{id:uid('measure'),date:todayISO(),weight:w,waist:wa,bodyFat:'',note});closeSheet();await renderProgress();toast('Medição salva')}
async function saveSettings(){await Promise.all([setSetting('profileName',document.getElementById('sName').value.trim()||'Jal'),setSetting('startDate',document.getElementById('sStart').value||todayISO()),setSetting('restDefault',Number(document.getElementById('sRest').value)||75),setSetting('goalWeight',document.getElementById('sGoalW').value),setSetting('goalWaist',document.getElementById('sGoalWaist').value),setSetting('progressUpperPct',Number(document.getElementById('sProgressUpper').value)||2.5),setSetting('progressLowerPct',Number(document.getElementById('sProgressLower').value)||5)]);await renderAll();toast('Ajustes salvos')}

async function downloadBackupEnvelope(payload){
 const text=JSON.stringify(payload,null,2),blob=new Blob([text],{type:'application/json'}),a=document.createElement('a');
 a.href=URL.createObjectURL(blob);a.download=`treino24-backup-${todayISO()}.json`;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
async function exportData(){
 try{const payload=await buildBackupEnvelope('exportação manual');await downloadBackupEnvelope(payload);toast(payload.checksum?'Backup verificado exportado':'Backup exportado')}
 catch(e){console.error(e);toast('Não foi possível exportar o backup')}
}
async function shareBackup(){
 try{
  const payload=await buildBackupEnvelope('compartilhamento manual'),file=new File([JSON.stringify(payload,null,2)],`treino24-backup-${todayISO()}.json`,{type:'application/json'});
  if(navigator.canShare?.({files:[file]})){await navigator.share({title:'Backup do treino',files:[file]});toast('Backup compartilhado');return}
  await downloadBackupEnvelope(payload);toast('Compartilhamento indisponível · arquivo exportado');
 }catch(e){if(e?.name!=='AbortError'){console.error(e);toast('Não foi possível compartilhar')}}
}
async function importData(file){
 if(!file)return;
 try{
  if(file.size>20*1024*1024)throw new Error('Arquivo maior que 20 MB.');
  const raw=JSON.parse(await file.text()),validated=await validateBackupPayload(raw);pendingImport=validated;
  const m=validated.meta,c=validated.counts;
  openSheet(`<div class="row between"><div><div class="eyebrow">Backup validado</div><h2 style="margin:4px 0">Pronto para importar</h2></div><span class="badge ${m.checksum?(m.verified?'green':'orange'):'orange'}">${m.checksum?(m.verified?'SHA‑256 OK':'checksum não verificado'):'backup legado'}</span></div><div class="previous" style="margin-top:12px"><b>Origem:</b> app ${escapeHtml(m.appVersion)} · schema ${m.schemaVersion}${m.exportedAt?` · ${new Date(m.exportedAt).toLocaleString('pt-BR')}`:''}</div><div class="summary-grid" style="margin-top:10px"><div class="summary-box"><strong>${c.workouts}</strong><span>treinos</span></div><div class="summary-box"><strong>${c.sets}</strong><span>séries</span></div><div class="summary-box"><strong>${c.bodyMeasurements}</strong><span>medições</span></div><div class="summary-box"><strong>${c.exerciseProgress}</strong><span>progressos</span></div></div>${m.checksum?`<div class="code-hash" style="margin-top:10px">SHA‑256: ${m.checksum}</div>`:'<div class="small muted" style="margin-top:10px">Formato antigo compatível. Um novo checksum será criado nos próximos backups.</div>'}<button class="primary" style="width:100%;margin-top:14px" onclick="confirmImport()">Substituir dados atuais</button><div class="small muted" style="margin-top:9px;text-align:center">Antes da substituição, o app criará um snapshot dos dados atuais.</div>`);
 }catch(e){console.error(e);pendingImport=null;toast(e.message||'Arquivo de backup inválido')}
}
async function confirmImport(){
 if(!pendingImport)return toast('Nenhum backup preparado');
 try{
  await createSnapshot('antes-importação');
  await replaceDataStoresAtomically(pendingImport.stores);pendingImport=null;await ensureSeed();closeSheet();await renderAll();toast('Backup importado com segurança');
 }catch(e){console.error(e);toast('A importação falhou · dados anteriores preservados')}
}
async function resetDatabase(){
 if(!confirm('Apagar os dados do plano, treinos, séries e medições? Um snapshot local será criado antes.'))return;
 try{
  await createSnapshot('antes-reset');
  await replaceDataStoresAtomically({});
  try{localStorage.removeItem(LEGACY_KEY)}catch(_){}
  await ensureSeed();await renderAll();toast('Dados apagados · snapshot preservado');
 }catch(e){console.error(e);toast('Não foi possível apagar os dados')}
}



async function initCapacitorHooks(){
 if(!isNativePlatform())return;
 document.body.classList.add('native');
 try{
  const app=window.Capacitor?.Plugins?.App;
  if(app?.addListener)await app.addListener('backButton',async()=>{
   if(document.getElementById('runnerBack')?.classList.contains('open')){await closeWorkoutRunner();return}
   if(document.getElementById('sheetBack')?.classList.contains('open')){closeSheet();return}
   if(currentScreen!=='home'){switchScreen('home');return}
   app.exitApp?.();
  });
 }catch(e){console.warn('Gancho Android indisponível',e)}
}

async function init(){setDateLabel();try{await openDB();await ensureSeed();await initCapacitorHooks();const info=await currentProgramInfo();selectedBlock=info.blockNumber;await renderAll();document.querySelectorAll('.nav button').forEach(b=>b.onclick=()=>switchScreen(b.dataset.screen));document.getElementById('quickSettings').onclick=()=>switchScreen('settings');document.getElementById('sheetBack').onclick=e=>{if(e.target.id==='sheetBack')closeSheet()};document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&activeWorkoutId)updateRunnerStats(activeWorkoutId)});}catch(e){console.error(e);document.getElementById('screen-home').innerHTML=`<div class="card"><h2>Não foi possível abrir o banco local</h2><div class="muted">${escapeHtml(e.message||e)}</div></div>`}}
init();
