import { $, clone, dieta, dlg, plan, ready, render, route, sess, setPlan, setReady, setSess, toast, today } from './app.js';
import { icone } from './icones.js';
// Mantém as chaves da versão anterior para abrir o histórico no mesmo endereço.
export const prefix='data/users/local/lists/', dbKey='mt-db', settingsKey='mt-profile';
// `mem` é a cópia em memória de tudo o que está em mt-db. As gravações esperam
// 400 ms sem alterações e são feitas a partir dela, sem reler o armazenamento.
export const study={}; // módulo Estudo (estudo.js)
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
  for(const id in study)delete study[id];
  for(const [path,value] of Object.entries(all)){
    if(!path.startsWith(prefix))continue;
    const [kind,id]=path.slice(prefix.length).split('/');
    if(kind==='plan')plan[id]=value;
    if(kind==='sessions')sess[id]=value;
    if(dietKinds.includes(kind))food[kind][id]=value;
    if(kind==='study')study[id]=value;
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
  applyTheme();
  setReady(true);status('Salvo neste navegador');route();afterSave();
}
// Aparência: '' segue o sistema; 'light' e 'dark' forçam, inclusive a cor da barra do navegador.
// O botão ao lado da logo passa de um modo ao próximo, na ordem de THEMES.
const THEMES={'':['monitor','Sistema'],light:['sun','Claro'],dark:['moon','Escuro']};
export const nextTheme=()=>{const ids=Object.keys(THEMES);return ids[(ids.indexOf(prefs.theme||'')+1)%ids.length]};
export function applyTheme(){
  const theme=Object.hasOwn(THEMES,prefs.theme||'')?prefs.theme||'':'';
  const[name,label]=THEMES[theme];
  for(const b of document.querySelectorAll('[data-theme-btn]')){
    b.setAttribute('aria-label',b.title='Aparência: '+label);
    icone(name).then(svg=>{if((prefs.theme||'')===theme)b.innerHTML=svg}).catch(()=>{b.textContent=label});
  }
  if(theme)document.documentElement.dataset.theme=theme;else delete document.documentElement.dataset.theme;
  for(const meta of document.querySelectorAll('meta[name=theme-color]')){
    meta.dataset.media??=meta.media;
    meta.media=!theme?meta.dataset.media:meta.dataset.media.includes(theme)?'all':'not all';
  }
}
export function backup(){
  const content=JSON.stringify({version:1,plan,sessions:sess,...dieta.stores,study},null,2);
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([content],{type:'application/json'}));
  a.download='vireo-'+today()+'.json';a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),3000);
}
export const setAfterSave = v => (afterSave = v);
export const setMem = v => (mem = v);
