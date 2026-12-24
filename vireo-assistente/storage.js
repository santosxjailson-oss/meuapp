import { $, clone, dieta, dlg, iso, plan, ready, render, route, sess, setPlan, setReady, setSess, toD, toast, today } from './app.js';
// Mantém as chaves da versão anterior para abrir o histórico no mesmo endereço.
export const prefix='data/users/local/lists/', dbKey='mt-db', settingsKey='mt-profile';
// `mem` é a cópia em memória de tudo o que está em mt-db. As gravações esperam
// 400 ms sem alterações e são feitas a partir dela, sem reler o armazenamento.
export let prefs={}, pending=new Map(), mem={}, retry, wait, deleted={};
const dietKinds=['diet','dietlog','foods','combos'];
// Fila do que falta enviar à nuvem: caminho -> hora da alteração (cloud.js envia).
export const outKey='mt-outbox';
export let afterSave=()=>{};
function enqueue(entries){
  localStorage.setItem(outKey,JSON.stringify({...JSON.parse(localStorage.getItem(outKey)||'{}'),...Object.fromEntries(entries)}));
}
// Resultados derivados de plan e sess; descartados a cada gravação ou carga.
export let memo={};
export const status=t=>{$('save').textContent=$('save2').textContent=t};
const readDB=()=>JSON.parse(localStorage.getItem(dbKey)??'null');
export function put(path,data){
  memo={};
  if(data)data.updatedAt=Date.now();
  pending.set(path,data&&clone(data));
  if(!data)deleted[path]=Date.now();
  clearTimeout(wait);wait=setTimeout(flush,400);
}
export function flush(){
  clearTimeout(wait);
  if(!pending.size)return true;
  const next={...mem};
  for(const [path,value] of pending){
    if(value)next[prefix+path]=value;
    else delete next[prefix+path];
  }
  try{
    // Se mt-db foi apagada em outra aba, ela é recriada a partir da memória.
    localStorage.setItem(dbKey,JSON.stringify(next));
    enqueue([...pending].map(([path,v])=>[path,v?v.updatedAt:deleted[path]]));
    mem=next;pending.clear();afterSave();clearTimeout(retry);status('Salvo neste navegador');
    return true;
  }catch{
    status('Não salvo. Verifique o espaço e exporte uma cópia.');
    clearTimeout(retry);retry=setTimeout(flush,5000);
    return false;
  }
}
// No celular, beforeunload nem sempre dispara: grava também ao ocultar a página.
addEventListener('pagehide',flush);
document.addEventListener('visibilitychange',()=>{if(document.hidden)flush()});
addEventListener('beforeunload',e=>{if(!flush()){e.preventDefault();e.returnValue=true}});
addEventListener('storage',e=>{
  if(e.key!==dbKey||!ready||!e.newValue)return;
  try{mem=JSON.parse(e.newValue)}catch{return}
  if(!pending.size){
    loadRecords(mem);
    if(!dlg.open)render();
  }
});
export function loadRecords(all){
  setPlan({});setSess({});memo={};
  const food=dieta.stores;food.diet={};food.dietlog={};food.foods={};food.combos={};
  for(const [path,value] of Object.entries(all)){
    if(!path.startsWith(prefix))continue;
    const [kind,id]=path.slice(prefix.length).split('/');
    if(kind==='plan')plan[id]=value;
    if(kind==='sessions')sess[id]=value;
    if(dietKinds.includes(kind))food[kind][id]=value;
  }
}
export async function connect(){
  let data=readDB();
  if(data===null){
    const response=await fetch(new URL('./ficha.json',import.meta.url));
    if(!response.ok)throw Error('Ficha indisponível');
    data=Object.fromEntries(Object.entries(await response.json()).map(([d,p])=>[prefix+'plan/'+d,p]));
    localStorage.setItem(dbKey,JSON.stringify(data));
  }
  const legacy='meu-treino:data/users/local';
  for(const k of Object.keys(localStorage).filter(k=>k.startsWith(legacy))){
    const path=prefix+k.slice(legacy.length),draft=JSON.parse(localStorage.getItem(k)).data;
    if(draft&&draft.updatedAt>(data[path]?.updatedAt||0)){
      data[path]=draft;localStorage.setItem(dbKey,JSON.stringify(data));
    }
    localStorage.removeItem(k);
  }
  mem=data;loadRecords(data);
  prefs=JSON.parse(localStorage.getItem(settingsKey)||'{}')||{};
  setReady(true);status('Salvo neste navegador');route();afterSave();
}
export function backup(){
  const content=JSON.stringify({version:1,plan,sessions:sess,...dieta.stores},null,2);
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([content],{type:'application/json'}));
  a.download='meu-treino-'+today()+'.json';a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),3000);
}
function validateBackup(data){
  const dict=v=>v&&typeof v==='object'&&!Array.isArray(v);
  const entry=e=>dict(e)&&typeof e.id==='string'&&typeof e.name==='string'&&typeof e.reps==='string'&&Number.isFinite(e.rest)&&(!e.group||typeof e.group==='string')&&(e.img===undefined||typeof e.img==='string');
  const number=n=>n===''||Number.isFinite(n);
  const series=s=>dict(s)&&number(s.kg)&&number(s.reps)&&typeof s.done==='boolean';
  const records={};
  if(data.version!==1||!dict(data.plan)||!dict(data.sessions))throw Error();
  for(const [day,p] of Object.entries(data.plan)){
    if(!/^[0-6]$/.test(day)||!Array.isArray(p.items)||!p.items.every(e=>entry(e)&&Number.isInteger(e.sets)&&e.sets>=1&&e.sets<=12))throw Error();
    records[prefix+'plan/'+day]=p;
  }
  for(const [key,s] of Object.entries(data.sessions)){
    if(!/^\d{4}-\d\d-\d\d-[0-6]$/.test(key)||!Number.isInteger(s.day)||key!==s.date+'-'+s.day||iso(toD(s.date))!==s.date||
       typeof s.finished!=='boolean'||!Array.isArray(s.entries)||!s.entries.every(e=>entry(e)&&Array.isArray(e.sets)&&e.sets.length&&e.sets.every(series))||
       [s.startedAt,s.duration].some(x=>x!=null&&!Number.isFinite(x)))throw Error();
    records[prefix+'sessions/'+key]=s;
  }
  // Cópias antigas não têm as coleções da dieta.
  const text=v=>typeof v==='string',amounts=v=>['kcal','p','c','g'].every(k=>number(v[k]));
  const food=x=>dict(x)&&text(x.name)&&text(x.unit)&&Number.isFinite(x.qty)&&(x.w===undefined||Number.isFinite(x.w)&&x.w>0)&&amounts(x);
  const weekdays=d=>d===undefined||Array.isArray(d)&&d.every(n=>Number.isInteger(n)&&n>=0&&n<=6);
  const items=list=>Array.isArray(list)&&list.every(x=>food(x)&&text(x.id));
  const meal=m=>dict(m)&&text(m.id)&&text(m.name)&&(m.time==null||text(m.time))&&(m.from===undefined||text(m.from))&&weekdays(m.days)&&items(m.items)&&(m.option===undefined||text(m.option))&&(m.options===undefined||Array.isArray(m.options)&&m.options.every(o=>dict(o)&&text(o.id)&&text(o.name)&&items(o.items)));
  const meals=list=>Array.isArray(list)&&list.every(meal);
  const valid={
    diet:(id,v)=>id==='plan'&&dict(v.goal)&&Object.values(v.goal).every(number)&&(v.tips===undefined||text(v.tips))&&meals(v.meals),
    dietlog:(id,v)=>/^\d{4}-\d\d-\d\d$/.test(id)&&v.date===id&&text(v.note)&&meals(v.meals),
    foods:(id,v)=>/^\w+$/.test(id)&&food(v),
    combos:(id,v)=>/^\w+$/.test(id)&&text(v.name)&&items(v.items),
  };
  for(const kind of dietKinds){
    if(data[kind]===undefined)continue;
    if(!dict(data[kind]))throw Error();
    for(const [id,v] of Object.entries(data[kind])){
      if(!dict(v)||!valid[kind](id,v))throw Error();
      records[prefix+kind+'/'+id]=v;
    }
  }
  if(!Object.keys(records).length)throw Error();
  return records;
}
export async function restore(file){
  if(!file)return;
  try{
    const data=JSON.parse(await file.text()),records=validateBackup(data);
    const kept=dietKinds.filter(k=>data[k]===undefined);
    if(!confirm('Substituir a ficha'+(kept.includes('diet')?'':', a dieta')+' e todo o histórico deste navegador pela cópia com '+Object.keys(data.sessions).length+' sessões?'+(kept.includes('diet')?' A cópia não traz a dieta, então a atual é mantida.':'')+' Exporte os dados atuais antes de continuar.'))return;
    flush();
    for(const [path,v] of Object.entries(mem))if(kept.includes(path.slice(prefix.length).split('/')[0]))records[path]=v;
    // A cópia restaurada é a alteração mais nova: sobe inteira, e o que ela removeu também.
    const now=Date.now(),old=Object.keys(mem).concat(Object.keys(records)).filter(k=>k.startsWith(prefix)&&mem[k]!==records[k]);
    for(const [path,v] of Object.entries(records))if(mem[path]!==v)v.updatedAt=now;
    localStorage.setItem(dbKey,JSON.stringify(records));
    enqueue(old.map(k=>[k.slice(prefix.length),now]));
    mem=records; // uma sincronização em andamento não pode ler os dados antigos
    // Descarta gravações pendentes para que pagehide não sobrescreva a cópia restaurada.
    pending.clear();clearTimeout(wait);clearTimeout(retry);location.reload();
  }catch{toast('Falha ao restaurar. Confira o arquivo e o espaço disponível.')}
}
export const setAfterSave = v => (afterSave = v);
export const setMem = v => (mem = v);
