import './treino.js'; // ordem de execução: não remova
import { ICON } from './icones.js';
import { $, CHECK, D, app, clone, cur, dlg, esc, items, norm, num, plan, render, sess, setCur, setDate, setDay, setRestEnd, startClock, toast, touched, uid, view } from './app.js';
import { prefs, put, settingsKey, applyTheme, nextTheme } from './storage.js';
import { blank, changePlan, frac, fromPlan, inPlan, keeping, open_, saveCur, scopeField } from './treino.js';
import { clock, completed, elapsed, fmt, metrics, muscle, sameEx, volume, prefsHint } from './dashboard.js';
let audio,lock,requesting=false,wakeWarned=false;
export function enableSound(){
  if(!prefs.sound||!window.AudioContext)return;
  try{audio??=new AudioContext();audio.resume().catch(()=>{})}catch{}
}
export function signal(){
  if(prefs.vibration)navigator.vibrate?.([150,80,150]);
  if(prefs.sound&&audio?.state==='running'){
    const osc=audio.createOscillator(),gain=audio.createGain();
    osc.frequency.value=790;gain.gain.value=.15;
    gain.gain.exponentialRampToValueAtTime(.001,audio.currentTime+.5);
    osc.connect(gain).connect(audio.destination);osc.start();osc.stop(audio.currentTime+.5);
  }
}
export async function wake(){
  const want=prefs.awake&&view==='treino'&&cur?.startedAt&&!document.hidden;
  if(!want){lock?.release();lock=null;return}
  if(lock||requesting||!navigator.wakeLock)return;
  requesting=true;
  try{
    const held=await navigator.wakeLock.request('screen');
    lock=held;wakeWarned=false;held.onrelease=()=>{if(lock===held)lock=null};
    if(!prefs.awake||view!=='treino'||!cur?.startedAt){held.release();lock=null}
  }catch{if(!wakeWarned)toast('O navegador não permitiu manter a tela ligada.');wakeWarned=true}
  finally{requesting=false}
}
document.addEventListener('visibilitychange',wake);
export function begin(){
  if(cur.startedAt||cur.finished)return;
  const paused=[];
  for(const [key,s] of Object.entries(sess)){
    if(!s.startedAt||s.finished||key===cur.date+'-'+cur.day)continue;
    s.duration=elapsed(s);s.startedAt=null;
    put('sessions/'+key,s);
    paused.push(D[s.day]);
  }
  if(paused.length)toast((paused.length>1?'Cronômetros pausados: ':'Cronômetro pausado: ')+paused.join(', ')+'.');
  enableSound();cur.startedAt=Date.now();saveCur();wake();
}
// Botões do bloco são só ícone: o nome fica no aria-label e no title.
const iconButton=(a,label,svg,cls='',hidden=false)=>`<button class="btn ${cls}" data-a="${a}" aria-label="${label}" title="${label}" ${hidden?'hidden':''}>${svg}</button>`;
export const startButton=()=>iconButton('start',(cur.startedAt?'Pausar':cur.duration?'Retomar':'Iniciar')+' treino',cur.startedAt?ICON.pause:ICON.play,'main',cur.finished);
export function sessionBar(){
  return `<div class="card session">
  <div><span class="mute">${cur.finished?'Duração':'Tempo de treino'}</span><strong id="duration">${cur.finished&&!cur.duration?'—':clock(elapsed(cur))}</strong></div>
  ${cur.finished?'':iconButton('add','Adicionar exercício',ICON.plus)}
  ${startButton()}
  ${cur.finished?'':iconButton('finish','Concluir treino',CHECK)}
  <button id="next" class="link" data-a="next"></button>
  <div class="prog" role="progressbar" aria-label="Séries feitas" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(frac())}"><i id="prog" style="width:${frac()}%"></i></div></div>`;
}
// Só o exercício atual fica aberto; um toque no nome abre ou fecha os outros.
export const openEx=new Map(),exKey=e=>cur.date+'-'+e.id;
export function highlight(){
  if(!$('next'))return wake();
  const index=cur.finished?-1:cur.entries.findIndex(e=>e.sets.some(s=>!s.done));
  app.querySelectorAll('.ex').forEach((c,i)=>{const e=cur.entries[i],open=openEx.get(exKey(e))??i===index;
    c.classList.toggle('current',i===index);c.classList.toggle('open',open);c.classList.toggle('complete',e.sets.every(s=>s.done));
    c.querySelector('.toggle').setAttribute('aria-expanded',open)});
  $('next').textContent=index<0?'':('Próximo · '+cur.entries[index].name);
  $('next').hidden=index<0;
  if(cur.finished)app.querySelectorAll('.ex input,.ex button:not(.toggle):not([data-kind]),[data-f]').forEach(el=>el.disabled=true);
  if(cur.startedAt)startClock();
  wake();
}
export function substitute(e){
  if(touched(e)){toast('Este exercício já tem registros. Use Adicionar exercício.');return}
  const options=Object.values(plan).flatMap(p=>p.items).filter(p=>!cur.entries.some(x=>sameEx(x,p)));
  dlg.innerHTML=`<form id="swap"><h2>Trocar exercício</h2>
    <label>Exercício da ficha<select id="choice"><option value="">Outro exercício</option>${options.map((p,i)=>`<option value="${i}">${esc(p.name)}</option>`).join('')}</select></label>
    <label id="custom">Nome da alternativa<input id="altName" maxlength="80" required></label>
    <p class="mute">Uma alternativa digitada mantém as metas e o descanso deste exercício.</p>
    ${scopeField(inPlan(e))}
    <button class="btn main">Substituir</button><button type="button" class="btn" data-x>Cancelar</button></form>`;
  $('choice').onchange=()=>{$('custom').hidden=$('altName').disabled=$('choice').value!==''};
  $('swap').onsubmit=ev=>{
    ev.preventDefault();
    const p=options[$('choice').value],name=p?.name||$('altName').value.trim();
    if(!name||cur.entries.some(x=>norm(x.name)===norm(name)))return $('altName').setCustomValidity('Escolha um nome diferente.');
    const base=p||{name,sets:e.sets.length,reps:e.reps,rest:e.rest,tip:'',alt:false};
    if(keeping()){
      // Exercício diferente ganha identidade própria e começa sem séries feitas.
      const item={...base,id:uid(),sets:Math.min(12,base.sets)};
      changePlan(cur.day,L=>L[L.findIndex(x=>x.id===e.id)]=item);
      delete e.original;delete e.customSets;
      Object.assign(e,fromPlan(item));
    }else{
      const original=e.original||e.id,replacement={img:'',...base,id:p?.id||uid()};
      Object.assign(e,replacement,{original,group:muscle(replacement),sets:blank(replacement.sets)});
    }
    openEx.set(exKey(e),true);saveCur();dlg.close();render();
  };
  $('altName').oninput=()=>$('altName').setCustomValidity('');
  dlg.showModal();
}
export function finish(){
  if(!completed(cur).length&&!num(cur.cardio)){toast('Conclua uma série ou registre o cardio.');return}
  cur.duration=elapsed(cur);cur.startedAt=null;cur.finished=true;saveCur();
  setRestEnd(0);$('rest').hidden=true;render();
  dlg.innerHTML=`<div class="stk"><h2>Treino concluído</h2>
    ${metrics([['Séries',completed(cur).length],['Volume',fmt(volume(cur))+' kg'],['Duração',cur.duration?clock(cur.duration):'—'],['Cardio',esc(cur.cardio||0)+' min']])}
    <button class="btn main" data-x>Fechar</button><a class="link" href="#evolucao" data-x>Ver evolução ${ICON.go}</a></div>`;
  dlg.showModal();
}
// Descarta o treino iniciado; o dia volta a seguir a ficha.
export function cancel(){
  if(!confirm('Cancelar o treino? O tempo e tudo o que foi anotado nele serão apagados.'))return;
  const k=cur.date+'-'+cur.day,old=clone(cur);
  delete sess[k];put('sessions/'+k,null);setCur(null);
  setRestEnd(0);$('rest').hidden=true;render();
  toast('Treino cancelado',()=>{sess[k]=old;put('sessions/'+k,old);setCur(null);render()});
}
export function launch(key){
  const s=sess[key];
  setDay(Number(key.slice(-1)));setDate(s?.date||null);setCur(null);
  open_();
  if(!s?.finished&&(s?.startedAt||s?.duration||items(new Date().getDay()).length))begin();
  location.hash='treino';
}
document.addEventListener('click',event=>{
  if(!event.target.closest('[data-theme-btn]'))return;
  prefs.theme=nextTheme();
  try{localStorage.setItem(settingsKey,JSON.stringify(prefs))}catch{toast('Não foi possível salvar as preferências.')}
  applyTheme();
});
app.addEventListener('change',event=>{
  const t=event.target;
  if(t.dataset.pref||t.id==='username'){
    if(t.id==='username')prefs.name=t.value.trim();
    else prefs[t.dataset.pref]=t.checked;
    try{localStorage.setItem(settingsKey,JSON.stringify(prefs))}catch{toast('Não foi possível salvar as preferências.')}
    const hint=app.querySelector('[data-fold=prefs]>summary>.mute');if(hint)hint.textContent=prefsHint();
    enableSound();wake();
  }
});
