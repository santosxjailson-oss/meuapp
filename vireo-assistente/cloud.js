import './estudo.js'; // ordem de execução: não remova
import { aiConfig, aiSave } from './ai.js';
import { $, app, dlg, esc, ready, render, view, fold } from './app.js';
import { dbKey, flush, loadRecords, mem, outKey, prefix, setAfterSave, setMem, status } from './storage.js';
/* conta e sincronização com o Supabase (REST puro, sem biblioteca) */
// Valores públicos: quem protege os dados é o login com RLS. Nunca colocar chave secreta aqui.
const SB_URL='https://ijzwkkxluoiemoklmyup.supabase.co',SB_KEY='sb_publishable_tk7XnGIwag3WSqBTbvDv9g_h6OayU9t';
const authKey='mt-cloud',syncKey='mt-sync';
let syncTimer;
const stored=k=>{try{return JSON.parse(localStorage.getItem(k))}catch{return null}};
export const account=()=>stored(authKey);

export async function sbFetch(path,{token,body,headers}={}){
  const res=await fetch(SB_URL+path,{method:body?'POST':'GET',body:body&&JSON.stringify(body),
    headers:{apikey:SB_KEY,'Content-Type':'application/json',...(token&&{Authorization:'Bearer '+token}),...headers}});
  const text=await res.text();
  if(!res.ok)throw Object.assign(Error(text),{status:res.status});
  return text?JSON.parse(text):null;
}
sbFetch.url=SB_URL;
// Mesmo lock da sincronização: o token de renovação só vale uma vez.
export async function withSession(fn){
  const run=async()=>{const a=await session();if(a)return fn(a.access)};
  return navigator.locks?navigator.locks.request('mt-sync',run):run();
}
let beforeSignOut=()=>{};
export const setBeforeSignOut=v=>(beforeSignOut=v);
function keepSession(s){
  const a={access:s.access_token,refresh:s.refresh_token,expires:Date.now()+s.expires_in*1000,user:s.user.id,email:s.user.email};
  localStorage.setItem(authKey,JSON.stringify(a));return a;
}
export async function signIn(grant,body){
  keepSession(await sbFetch('/auth/v1/token?grant_type='+grant,{body}));
  // Antes de `ready`, quem sincroniza é o connect(), pelo afterSave.
  if(ready){render();sync()}
}
async function session(){
  const a=account();
  if(!a||a.expires>Date.now()+60000)return a;
  try{return keepSession(await sbFetch('/auth/v1/token?grant_type=refresh_token',{body:{refresh_token:a.refresh}}))}
  catch(e){
    // Só sai quando o servidor recusa o token; falta de internet mantém o login.
    if(e.status>=400&&e.status<500&&e.status!==429)localStorage.removeItem(authKey);
    throw e;
  }
}

const busy=()=>dlg.open||/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName);
const later=(ms=2000)=>{clearTimeout(syncTimer);syncTimer=setTimeout(sync,ms)};

async function syncNow(){
  if(!ready||!account())return;
  const a=await session();
  const state=stored(syncKey)||{user:a.user};
  if(state.user!==a.user)return status('Este aparelho tem dados de outra conta. Nada foi enviado.');
  // Recebe antes de enviar. A folga de 1 min cobre gravações que terminaram fora de ordem.
  const since=state.cursor?'&synced_at=gt.'+encodeURIComponent(new Date(Date.parse(state.cursor)-60000).toISOString()):'';
  const rows=[];
  for(let from=0;;){
    const page=await sbFetch('/rest/v1/records?select=path,data,updated_at,synced_at&order=synced_at,path&limit=1000&offset='+from+since,{token:a.access});
    if(!page.length)break;
    rows.push(...page);from+=page.length;
  }
  // Daqui até gravar não há await, para nada mudar no meio.
  if(!flush())return;
  const out=stored(outKey)||{},next={...mem},first=!state.cursor,seen=new Set();
  let changed=false;
  for(const r of rows){
    const key=prefix+r.path,local=next[key];
    seen.add(r.path);
    if(!state.cursor||r.synced_at>state.cursor)state.cursor=r.synced_at;
    const mine=out[r.path]??(first?local?.updatedAt:undefined);
    if(mine>0&&mine>=r.updated_at){out[r.path]=mine;continue}
    delete out[r.path];
    if(r.data===null){if(local){delete next[key];changed=true}}
    else if(!local||local.updatedAt!==r.data.updatedAt){next[key]=r.data;changed=true}
  }
  // Primeiro login: o que só existe neste aparelho também sobe.
  if(first)for(const [key,v] of Object.entries(next)){
    const path=key.slice(prefix.length);
    if(key.startsWith(prefix)&&!seen.has(path))out[path]??=v.updatedAt||0;
  }
  // Com diálogo ou campo em foco, só o recebimento espera; o envio segue.
  const wait=changed&&busy();
  if(wait)later(5000);
  else{
    if(changed){localStorage.setItem(dbKey,JSON.stringify(next));setMem(next);loadRecords(mem)}
    localStorage.setItem(outKey,JSON.stringify(out));
    localStorage.setItem(syncKey,JSON.stringify(state));
    if(changed)render();
  }
  const queue=Object.entries(stored(outKey)||{});
  for(let i=0;i<queue.length;i+=500){
    const part=queue.slice(i,i+500);
    await sbFetch('/rest/v1/records?on_conflict=user_id,path',{token:a.access,headers:{Prefer:'resolution=merge-duplicates,return=minimal'},
      body:part.map(([path,updated_at])=>({user_id:a.user,path,data:mem[prefix+path]??null,updated_at}))});
    // Só sai da fila o que não mudou enquanto era enviado.
    const now=stored(outKey)||{};
    for(const [path,t] of part)if(now[path]===t)delete now[path];
    localStorage.setItem(outKey,JSON.stringify(now));
  }
  // Marca o primeiro envio como feito mesmo quando a nuvem estava vazia.
  if(first&&!wait&&!state.cursor)localStorage.setItem(syncKey,JSON.stringify({...state,cursor:new Date(0).toISOString()}));
  await syncKeyAI(a);
  if(!wait)status('Sincronizado');
}
// Chave da IA: vale a alteração mais nova. Chave antiga, sem data, só sobe se a conta não tiver uma.
async function syncKeyAI(a){
  const [remote]=await sbFetch('/rest/v1/ai_keys?select=key,updated_at',{token:a.access});
  const local=aiConfig(),at=local.keyAt||(!remote&&local.key?Date.now():0);
  if(remote&&remote.updated_at>at){
    if(busy())return later(5000);
    if(aiSave({key:remote.key,keyAt:remote.updated_at})&&remote.key!==(local.key||''))render();
  }else if(at>(remote?.updated_at||0)){
    await sbFetch('/rest/v1/ai_keys?on_conflict=user_id',{token:a.access,headers:{Prefer:'resolution=merge-duplicates,return=minimal'},
      body:[{user_id:a.user,key:local.key||'',updated_at:at}]});
    // Grava a data da chave antiga só depois de ela subir.
    if(!aiConfig().keyAt)aiSave({keyAt:at});
  }
}
// Uma sincronização por vez, também entre abas: o token de renovação só vale uma vez.
async function sync(){
  clearTimeout(syncTimer);
  try{await (navigator.locks?navigator.locks.request('mt-sync',syncNow):syncNow())}
  catch(e){
    if(!account()){status('Sessão encerrada. Entre de novo em Perfil.');if(view==='perfil')render();return}
    status(e.status?'Salvo aqui. A nuvem recusou a sincronização (erro '+e.status+').':'Salvo aqui. Sem conexão com a nuvem.');later(30000);
  }
}

export function accountCard(){
  const a=account();
  return fold('account','Conta',`<span class="badge${a?' on':''}">${a?'Conectada':'Só neste aparelho'}</span>`,`
    ${a?`<div class="idrow"><p>${esc(a.email)}</p><button class="btn icon" data-cloud="sync" aria-label="Sincronizar agora" title="Sincronizar agora"><svg class="a-refresh-cw" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path class="e1" pathLength="1" d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path class="e2" pathLength="1" d="M21 3v5h-5"/><path class="e3" pathLength="1" d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path class="e4" pathLength="1" d="M8 16H3v5"/></svg></button></div>`
    :`<p>Entre para guardar os dados na nuvem e usar em outros aparelhos.</p><button class="btn main wide" data-cloud="in">Entrar</button>`}`)+(a?`<button class="btn red wide" data-cloud="out">Sair</button>`:'');
}
app.addEventListener('click',e=>{
  const action=e.target.closest('[data-cloud]')?.dataset.cloud;
  if(action==='sync'){e.target.closest('button').blur();sync()}
  if(action==='out'){
    if(!confirm('Sair da conta? Os dados continuam neste aparelho.')){e.stopPropagation();return}
    beforeSignOut();
    localStorage.removeItem(authKey);render();
  }
});
setAfterSave(()=>{if(account())later()});
addEventListener('online',()=>sync());
document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync()});
