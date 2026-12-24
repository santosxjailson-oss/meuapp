import './ai.js'; // ordem de execução: não remova
import { $, app, dlg, esc, ready, render, view } from './app.js';
import { dbKey, flush, loadRecords, mem, outKey, prefix, setAfterSave, setMem, status } from './storage.js';
/* conta e sincronização com o Supabase (REST puro, sem biblioteca) */
// Valores públicos: quem protege os dados é o login com RLS. Nunca colocar chave secreta aqui.
const SB_URL='https://ijzwkkxluoiemoklmyup.supabase.co',SB_KEY='sb_publishable_tk7XnGIwag3WSqBTbvDv9g_h6OayU9t';
const authKey='mt-cloud',syncKey='mt-sync';
let syncTimer,syncNote='';
const stored=k=>{try{return JSON.parse(localStorage.getItem(k))}catch{return null}};
export const account=()=>stored(authKey);

async function sbFetch(path,{token,body,headers}={}){
  const res=await fetch(SB_URL+path,{method:body?'POST':'GET',body:body&&JSON.stringify(body),
    headers:{apikey:SB_KEY,'Content-Type':'application/json',...(token&&{Authorization:'Bearer '+token}),...headers}});
  const text=await res.text();
  if(!res.ok)throw Object.assign(Error(text),{status:res.status});
  return text?JSON.parse(text):null;
}
function keepSession(s){
  const a={access:s.access_token,refresh:s.refresh_token,expires:Date.now()+s.expires_in*1000,user:s.user.id,email:s.user.email};
  localStorage.setItem(authKey,JSON.stringify(a));return a;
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
const note=t=>{syncNote=t;status(t);const el=$('syncstatus');if(el)el.textContent=t};
const later=(ms=2000)=>{clearTimeout(syncTimer);syncTimer=setTimeout(sync,ms)};

async function syncNow(){
  if(!ready||!account())return;
  const a=await session();
  const state=stored(syncKey)||{user:a.user};
  if(state.user!==a.user)return note('Este aparelho tem dados de outra conta. Nada foi enviado.');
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
  if(!wait)note('Sincronizado');
}
// Uma sincronização por vez, também entre abas: o token de renovação só vale uma vez.
async function sync(){
  clearTimeout(syncTimer);
  try{await (navigator.locks?navigator.locks.request('mt-sync',syncNow):syncNow())}
  catch(e){
    if(!account()){note('Sessão encerrada. Entre de novo em Perfil.');if(view==='perfil')render();return}
    note(e.status?'Salvo aqui. A nuvem recusou a sincronização (erro '+e.status+').':'Salvo aqui. Sem conexão com a nuvem.');later(30000);
  }
}

export function accountCard(){
  const a=account();
  return `<section class="card"><div class="head"><h2>Conta</h2><span class="badge${a?' on':''}">${a?'Conectada':'Só neste aparelho'}</span></div>
    ${a?`<p>${esc(a.email)}</p><div class="row"><button class="btn" data-cloud="sync">Sincronizar agora</button><button class="btn red" data-cloud="out">Sair</button></div>`
    :`<p>Entre para guardar os dados na nuvem e usar em outros aparelhos.</p><form id="login" class="stk"><label>E-mail<input type="email" name="email" autocomplete="username" required></label><label>Senha<input type="password" name="password" autocomplete="current-password" required></label><button class="btn main wide">Entrar</button></form>`}
    <p class="mute" id="syncstatus" role="status">${esc(syncNote)}</p></section>`;
}
app.addEventListener('submit',async e=>{
  if(e.target.id!=='login')return;
  e.preventDefault();
  const f=e.target,button=f.querySelector('button');
  button.disabled=true;
  try{
    keepSession(await sbFetch('/auth/v1/token?grant_type=password',{body:{email:f.email.value.trim(),password:f.password.value}}));
    syncNote='';document.activeElement?.blur();render();sync();
  }catch(err){button.disabled=false;note(err.status===400?'E-mail ou senha incorretos.':'Não foi possível entrar. Verifique a conexão.')}
});
app.addEventListener('click',e=>{
  const action=e.target.closest('[data-cloud]')?.dataset.cloud;
  if(action==='sync'){e.target.blur();sync()}
  if(action==='out'){localStorage.removeItem(authKey);syncNote='';render()}
});
setAfterSave(()=>{if(account())later()});
addEventListener('online',()=>sync());
document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync()});
