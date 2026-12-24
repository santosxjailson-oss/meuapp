import './imagens.js'; // ordem de execução: não remova
import { ICON } from './icones.js';
import { currentExercise, groups, muscle, planned, sameEx } from './dashboard.js';
import { $, CHECK, D, ORD, app, br, clone, cur, date, day, dayNav, days, dlg, dm, esc, items, key, norm, num, plan, real, render, sec, sess, setCur, setDate, setDay, shell, sorted, toast, today, top_, touched, uid, view } from './app.js';
import { put } from './storage.js';
import { begin, exKey, openEx, sessionBar } from './workout.js';
import { bindPicker, figure, loadCatalog, picker, plain, searchCatalog } from './imagens.js';
import { aiButton, aiConfig, aiExercise, aiTo, aiReadPlan, aiRound, reuse } from './ai.js';
/* módulo de treino: execução do dia e ficha */
export const blank=n=>Array.from({length:n},()=>({kg:'',reps:'',done:false}));
export const fromPlan=p=>({group:muscle(p),id:p.id,name:p.name,reps:p.reps,rest:p.rest,alt:!!p.alt,tip:p.tip||'',img:p.img||'',sets:blank(p.sets)});
// Sessão fixada: tem a própria lista de exercícios e não acompanha mais a ficha.
const fixed=s=>Array.isArray(s?.entries)&&(s.snapshotVersion===1||!!real(s)||s.entries.some(e=>e.original||e.customSets));
export function open_(){
  const k=cur&&!date&&cur.day===day&&real(cur)?cur.date+'-'+day:key(),f=sess[k];
  setCur(f?clone(f):{date:k.slice(0,10),day,entries:[],cardio:'',effort:'',note:'',finished:false});
  // Até a primeira gravação, a prévia segue a ficha.
  if(!cur.finished&&!fixed(f))cur.entries=items(day).map(fromPlan);
}
export const saveCur=()=>{const k=cur.date+'-'+cur.day;cur.snapshotVersion=1;put('sessions/'+k,cur);sess[k]=clone(cur)};
function last(e){for(const s of sorted())if(s.date<cur.date){const x=s.entries.find(y=>(sameEx(y,e))&&y.sets.some(z=>z.done));if(x)return{date:s.date,sets:x.sets.filter(z=>z.done)}}}
export const frac=()=>{let a=0,b=0;cur.entries.forEach(e=>e.sets.forEach(s=>{b++;s.done&&a++}));return b?a/b*100:0};
// Treino é um módulo só, com três modos: treinar o dia, montar a ficha e ver a evolução.
export const modes=()=>`<nav class="days" aria-label="Modo de treino">${[['treino','Treinar'],['ficha','Minha ficha'],['evolucao','Evolução']].map(([v,t])=>`<a href="#${v}"${view===v?' aria-current="page"':''}>${t}</a>`).join('')}</nav>`;
export function treino(){
  const s=sess[key()];
  if(!items(day).length&&!(fixed(s)&&(real(s)||s.entries.length))){
    setCur(null);
    const none=!planned().length;
    return shell('Treino',dayNav(date||today(),'date'),modes()+days(ORD),`<div class="card empty"><h2>${none?'Sua ficha está vazia':'Dia de descanso'}</h2><p>${none?'Monte os dias de treino para começar a registrar.':D[day]+' não tem exercícios na ficha.'}</p><a class="btn main" href="#ficha">Montar ficha</a><button class="btn" data-a="add">Treinar avulso</button></div>`);
  }
  open_();
  return shell(D[day],dayNav(cur.date,'date'),modes()+days(ORD),
  `${sessionBar()}<div class="grid">${cur.entries.map(card).join('')}</div>
  <section class="card end"><h2>Fechamento</h2><div class="two"><label>Cardio (min)<input id="cardio" data-f="cardio" inputmode="numeric" maxlength="3" value="${esc(cur.cardio)}"></label><label>Esforço<select id="effort" data-f="effort"><option value="">Escolher</option>${[1,2,3,4,5,6,7,8,9,10].map(n=>`<option ${String(cur.effort)===String(n)?'selected':''}>${n}</option>`).join('')}</select></label></div>
  <label>Observações<textarea id="note" data-f="note" maxlength="1000" placeholder="Desconforto, energia, ajustes">${esc(cur.note)}</textarea></label>
  <div class="row">${cur.finished?'<strong>Treino concluído</strong><button class="btn" data-a="reopen">Reabrir</button>':`<button class="btn red" data-a="cancel" ${cur.startedAt||cur.duration?'':'hidden'}>Cancelar treino</button>`}</div></section>`);
}
export function card(e,i){
  const l=last(e),t=top_(e),up=l&&!sec(e)&&t&&l.sets.some(s=>num(s.kg))&&l.sets.length>=e.sets.length&&l.sets.every(s=>num(s.reps)>=t),pair=e.alt?cur.entries.filter(x=>x.alt&&x!==e).map(x=>x.name):[];
  return `<article class="card ex" data-e="${i}"><div><h3><button class="toggle" data-a="toggle">${esc(e.name)}</button></h3><p class="mute">${esc(/\/lado/.test(e.reps)?e.reps.replace('/lado','')+(sec(e)?'':' reps')+' por lado':e.reps+(sec(e)?'':' reps'))}, pausa de ${esc(e.rest)} s${pair.length?'. Alternar com '+esc(pair.join(' e ').toLowerCase()):''}</p>${e.tip?`<p class="mute tip">${esc(e.tip)}</p>`:''}</div><div class="exbody">
  ${figure(e)}
  ${l?`<p class="mute">Última vez, ${dm(l.date)}: ${esc(l.sets.map(s=>(num(s.kg)?br(s.kg)+' kg × ':'')+(br(s.reps)||'feita')).join(', '))}</p>`:''}${up?'<p class="hint">Você atingiu o topo da faixa. Aumente a carga.</p>':''}
  <div><div class="set lab" aria-hidden="true"><span></span><span>kg</span><span>${sec(e)?'segundos':'reps'}</span><span></span></div>${e.sets.map((s,j)=>{const p=l&&(l.sets[j]||l.sets[l.sets.length-1]);
    return `<div class="set" data-s="${j}"><span class="mute">${j+1}</span><input id="k${i}-${j}" data-v="kg" inputmode="decimal" maxlength="6" autocomplete="off" aria-label="${esc(e.name)}, série ${j+1}, carga em kg" value="${esc(br(s.kg))}" placeholder="${esc(br(p?.kg))}"><input id="r${i}-${j}" data-v="reps" inputmode="numeric" maxlength="4" autocomplete="off" aria-label="${esc(e.name)}, série ${j+1}, ${sec(e)?'segundos':'repetições'}" value="${esc(br(s.reps))}" placeholder="${esc(br(p?.reps))}"><button class="ok" data-a="done" aria-pressed="${!!s.done}" aria-label="${esc(e.name)}, série ${j+1} feita">${CHECK}</button></div>`}).join('')}</div>
  <div class="row"><button class="link" data-a="more">Adicionar série</button><button class="link" data-a="less" ${e.sets.length<2?'disabled':''}>Remover última</button><button class="link" data-a="swap">Trocar exercício</button><button class="link" data-a="adjust" aria-label="Editar ${esc(e.name)}">Editar</button></div></div></article>`;
}
export function ficha(){
  const L=items(day),s=sess[today()+'-'+day];
  const go=L.length||s&&real(s)?`<button class="btn" data-a="train">${s?.finished?'Ver treino':s&&real(s)?'Retomar treino':'Treinar este dia'}</button>`:'';
  const note=fixed(s)&&!s.finished?'<p class="mute">O treino deste dia já começou hoje. Mudanças aqui valem a partir do próximo.</p>':'';
  return shell('Treino','',modes()+days(ORD),`<div class="sec m-0"><div class="head"><h2>${D[day]}</h2><button class="btn main" data-a="new">Adicionar exercício</button></div>${L.length?`<div class="card list">${L.map((p,i)=>`<div data-p="${i}"><span class="t"><strong>${esc(p.name)}</strong><span class="mute">${esc(p.sets)} × ${esc(p.reps)}, pausa de ${esc(p.rest)} s${p.alt?', alternado':''}</span></span><button class="mv" data-a="up" aria-label="Subir ${esc(p.name)}" ${i?'':'disabled'}>${ICON.up}</button><button class="mv" data-a="down" aria-label="Descer ${esc(p.name)}" ${i<L.length-1?'':'disabled'}>${ICON.down}</button><button class="link" data-a="edit" aria-label="Editar ${esc(p.name)}">Editar</button></div>`).join('')}</div>`:'<div class="card empty">Dia de descanso. Adicione um exercício para treinar neste dia.</div>'}${note}<div class="row">${go}<button class="btn" data-a="importplan">Importar ficha</button>${aiButton('treino')}</div></div>`);
}
export const savePlan=d=>put('plan/'+d,plan[d]);

/* importação: um título por dia da semana e uma linha "nome 4x8-12 90s" por exercício */
function parsePlan(text){
  const found=new Map(),skipped=[];let d=null;
  const plain=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  for(const raw of String(text).split(/\r?\n/)){
    const line=raw.trim().replace(/^(?:[•·*\-–—]|\d{1,2}[.)])\s*/,'');
    if(!line)continue;
    const m=line.match(/^(.+?)[\s:–—-]+(\d{1,2})\s*(?:[x×]|s[ée]ries?\s*(?:de\s*)?)\s*(\d+(?:\s*(?:[-–—]|a)\s*\d+)?(?:\s*(?:seg|s)(?![a-zà-ú])|\s*\/\s*lado)?)(.*)$/i);
    const head=!m&&plain(line).match(/^(domingo|segunda|terca|quarta|quinta|sexta|sabado)(?![a-z])/);
    if(head){d=['domingo','segunda','terca','quarta','quinta','sexta','sabado'].indexOf(head[1]);continue}
    if(!m||d==null){skipped.push(line);continue}
    const rest=m[4].match(/(\d+)\s*(min|seg|s|["”])/i)||m[4].match(/(?:pausa|descanso)\D*(\d+)()/i);
    if(!found.has(d))found.set(d,[]);
    found.get(d).push({name:m[1].trim(),sets:+m[2],reps:m[3].trim().replace(/\s*(?:-|—|\ba\b)\s*/,'–'),rest:rest?+rest[1]*(/min/i.test(rest[2])?60:1):75,tip:''});
  }
  return{days:[...found].map(([day,list])=>({day,items:list})),skipped};
}
// Texto ou IA passam pela mesma conferência antes da prévia.
function planDays(out){
  const byDay=new Map();
  for(const {day:d,items:list} of out.days||[]){
    if(!Number.isInteger(d)||d<0||d>6)continue;
    const next=(list||[]).map(x=>aiExercise(x,reuse(items(d),x.name))).filter(x=>x.name);
    if(next.length)byDay.set(d,[...(byDay.get(d)||[]),...next].slice(0,30));
  }
  return ORD.filter(d=>byDay.has(d)).map(d=>[d,byDay.get(d)]);
}
export function importPlan(){
  const key=aiConfig().key;
  dlg.innerHTML=`<form method="dialog" id="pf"><h2>Importar ficha</h2><label>Texto da ficha<textarea id="pimp" rows="8" maxlength="30000" placeholder="Segunda&#10;Supino reto 4x8-12 90s&#10;Remada baixa 3x10"></textarea></label>${key?'<button class="btn" type="button" id="pai" disabled>Organizar com IA</button><p class="mute">Ao usar a IA, o texto colado e os nomes dos seus exercícios são enviados '+aiTo()+'.</p>':'<p class="mute">Salve uma chave em Perfil para organizar o texto com IA.</p>'}<div id="pprev" role="status"></div><label class="chk"><input type="checkbox" id="prep" checked>Substituir os exercícios dos dias importados</label><div class="row"><button class="btn main" type="submit" id="pgo" disabled>Salvar</button><button class="btn" type="button" data-x>Cancelar</button></div></form>`;
  let found=[];
  const preview=(days,note='')=>{
    found=days;$('pgo').disabled=!days.length;
    $('pprev').innerHTML=note+(days.length?days.map(([d,list])=>`<details><summary>${D[d]}: ${list.length===1?'1 exercício':list.length+' exercícios'}</summary><ul>${list.map(x=>`<li>${esc(x.name)}: ${x.sets} × ${esc(x.reps)}, pausa de ${x.rest} s</li>`).join('')}</ul></details>`).join(''):$('pimp').value.trim()?'<p class="mute">Nenhum exercício reconhecido. Escreva o dia da semana e, abaixo, linhas como "Supino reto 4x8-12"'+(key?', ou use a IA.':'.')+'</p>':'');
  };
  const local=()=>{const out=parsePlan($('pimp').value),n=out.skipped.length;preview(planDays(out),n&&out.days.length?`<p class="mute">${n===1?'1 linha não reconhecida ficou':n+' linhas não reconhecidas ficaram'} de fora.</p>`:'')};
  $('pimp').oninput=()=>{local();if(key)$('pai').disabled=!$('pimp').value.trim()};
  if(key)$('pai').onclick=async()=>{
    const text=$('pimp').value.trim(),round=aiRound,button=$('pai');
    button.disabled=true;$('pgo').disabled=true;$('pprev').innerHTML='<p class="mute">Organizando…</p>';
    let days,error;
    try{days=planDays(await aiReadPlan(text));if(!days.length)throw Error('A IA não encontrou exercícios nesse texto.')}catch(err){error=err}
    // Diálogo fechado ou texto alterado durante a espera: a resposta é descartada.
    if(round!==aiRound||text!==$('pimp').value.trim())return;
    button.disabled=false;
    if(error){local();$('pprev').insertAdjacentHTML('afterbegin',`<p>${esc(error.message)}</p>`);return}
    preview(days,'<p class="mute">Organizado pela IA. Confira os dias, as séries e as repetições antes de salvar.</p>');
    if(aiConfig().auto)$('pf').requestSubmit();
  };
  $('pf').onsubmit=ev=>{
    ev.preventDefault();if(!found.length)return;
    const replace=$('prep').checked,before=found.map(([d])=>[d,clone(plan[d]||{items:[]})]);
    for(const [d,list] of found)changePlan(d,L=>{
      if(replace)L.splice(0,L.length,...list);
      else L.push(...list.map(x=>L.some(y=>y.id===x.id)?{...x,id:uid()}:x));
    });
    setDay(found[0][0]);dlg.close();render();
    toast('Ficha importada',()=>{for(const [d,p] of before){plan[d]=p;savePlan(d)}render()});
  };
  dlg.showModal();
}
export function train(){
  setDate(null);setCur(null);open_();
  if(!cur.finished)begin();
  location.hash='treino';
}
// Formulário único de exercício. `identity` libera nome e grupo.
function exForm({title,p,identity=true,extra='',actions='',onSave}){
  dlg.innerHTML=`<form method="dialog" id="exf"><h2>${title}</h2>${identity?`<label>Nome<input id="fn" required maxlength="80" autocomplete="off" value="${esc(p.name)}"></label>`:`<p><strong>${esc(p.name)}</strong></p>`}<div class="two"><label>Séries<input id="fs" type="number" min="1" max="${Math.max(12,p.sets)}" required value="${esc(p.sets)}"></label><label>Pausa (s)<input id="fp" type="number" min="0" max="600" required value="${esc(p.rest)}"></label></div><label>Repetições ou tempo<input id="fr" required maxlength="24" value="${esc(p.reps)}" placeholder="8–12 ou 30–45 s"></label>${identity?`<label>Grupo muscular<select id="fg"><option value="">Automático</option>${groups.map(g=>`<option ${p.group===g?'selected':''}>${g}</option>`).join('')}</select></label>`:''}<label>Orientação<input id="ft" maxlength="160" value="${esc(p.tip)}"></label><label class="chk"><input type="checkbox" id="fa" ${p.alt?'checked':''}>Alternar com outro exercício marcado</label>${picker(p.img)}${extra}<div class="row"><button class="btn main" type="submit">Salvar</button><button class="btn" type="button" data-x>Cancelar</button>${actions}</div></form>`;
  $('fs').oninput=()=>$('fs').setCustomValidity('');
  bindPicker();
  $('exf').onsubmit=ev=>{
    ev.preventDefault();
    const name=identity?$('fn').value.trim():p.name;if(!name)return;
    onSave({name,group:identity?$('fg').value:p.group,sets:+$('fs').value,reps:$('fr').value.trim(),rest:+$('fp').value,alt:$('fa').checked,tip:$('ft').value.trim(),img:$('fimg').value});
  };
  dlg.showModal();
}
// Grava uma cópia nova da ficha do dia, sem alterar a anterior (usada no desfazer).
export function changePlan(d,change){const q=clone(plan[d]||{items:[]});change(q.items);plan[d]=q;savePlan(d)}
export function editEx(i){
  const p=i==null?{name:'',sets:3,reps:'8–12',rest:75,alt:false,tip:''}:items(day)[i],d=day;
  const copy=i==null?'':`<div class="two"><label>Copiar para outro dia<select id="copyday">${ORD.filter(x=>x!==d).map(x=>`<option value="${x}">${D[x]}</option>`).join('')}</select></label><button class="btn" type="button" id="copy">Copiar</button></div>`;
  exForm({title:i==null?'Novo exercício':'Editar exercício',p,extra:copy,actions:i==null?'':'<button class="btn red" type="button" id="del">Excluir</button>',onSave:v=>{
    v.id=p.id||uid();
    changePlan(d,L=>{const at=L.findIndex(x=>x.id===v.id);at<0?L.push(v):L[at]=v});
    dlg.close();render();
  }});
  if(i==null)return;
  $('del').onclick=()=>{const old=clone(plan[d]);changePlan(d,L=>L.splice(L.findIndex(x=>x.id===p.id),1));dlg.close();render();toast('Exercício excluído',()=>{plan[d]=old;savePlan(d);render()})};
  $('copy').onclick=()=>{const to=+$('copyday').value,id=uid();changePlan(to,L=>L.push({...p,id}));dlg.close();toast('Copiado para '+D[to],()=>{changePlan(to,L=>L.splice(L.findIndex(x=>x.id===id),1));render()})};
}
// A ficha só muda a partir do treino de hoje e de um exercício que veio dela.
export const inPlan=e=>cur.date===today()&&!e.original&&items(cur.day).some(p=>p.id===e.id);
export const scopeField=canKeep=>`<label>Aplicar<select id="scope"><option value="">${cur.date===today()?'Somente hoje':'Somente nesta sessão'}</option>${canKeep?'<option value="1">Hoje e próximos treinos</option>':''}</select></label>`;
export const keeping=()=>$('scope').value==='1';
const focusEx=(i,a)=>app.querySelector(`[data-e="${i}"] [data-a="${a}"]`)?.focus();
export function adjust(i){
  const e=cur.entries[i];if(!e||cur.finished)return;
  const n=cur.entries.length;
  exForm({title:'Editar exercício',p:{...e,sets:e.sets.length},identity:false,extra:scopeField(inPlan(e)),
    actions:`<button class="btn" type="button" id="exup" ${i?'':'disabled'}>Subir</button><button class="btn" type="button" id="exdown" ${i<n-1?'':'disabled'}>Descer</button><button class="btn red" type="button" id="exdel">Remover</button>`,
    onSave:({sets,reps,rest,alt,tip,img})=>{
      if(touched({sets:e.sets.slice(sets)})){$('fs').setCustomValidity('Há séries preenchidas. Mantenha essas séries.');$('fs').reportValidity();return}
      const keep=keeping(),patch={reps,rest,alt,tip,img};
      Object.assign(e,patch,{customSets:true,sets:[...e.sets,...blank(sets)].slice(0,sets)});
      if(keep)changePlan(cur.day,L=>Object.assign(L.find(p=>p.id===e.id),patch,{sets:Math.min(12,sets)}));
      openEx.set(exKey(e),true);saveCur();dlg.close();render();focusEx(i,'adjust');
    }});
  $('exup').onclick=()=>move(i,-1);
  $('exdown').onclick=()=>move(i,1);
  $('exdel').onclick=()=>removeEx(i);
}
function move(i,step){
  const L=cur.entries,a=L[i],b=L[i+step],keep=keeping();
  if(keep&&!(inPlan(a)&&inPlan(b))){dlg.close();toast('Defina essa ordem em Minha ficha.');return}
  [L[i],L[i+step]]=[b,a];
  if(keep)changePlan(cur.day,P=>{const x=P.findIndex(p=>p.id===a.id),y=P.findIndex(p=>p.id===b.id);[P[x],P[y]]=[P[y],P[x]]});
  openEx.set(exKey(a),true);saveCur();dlg.close();render();focusEx(i+step,'adjust');
}
function removeEx(i){
  const e=cur.entries[i],keep=keeping(),d=cur.day,k=cur.date+'-'+d;
  if(touched(e)&&!confirm('Remover o exercício e os valores anotados?'))return;
  const at=keep?items(d).findIndex(p=>p.id===e.id):-1,source=items(d)[at];
  cur.entries.splice(i,1);
  if(keep)changePlan(d,L=>L.splice(at,1));
  saveCur();dlg.close();render();
  toast('Exercício removido',()=>{
    // Devolve só o exercício, sem desfazer o que foi anotado depois.
    const s=sess[k];if(!s)return;
    s.entries.splice(i,0,e);put('sessions/'+k,s);
    if(cur&&cur.date+'-'+cur.day===k)setCur(clone(s));
    if(source)changePlan(d,L=>L.splice(at,0,source));
    render();
  });
}
// Exercícios já usados, os mais recentes primeiro, com as metas da última vez.
function knownExercises(){
  const found=new Map();
  for(const e of [...sorted().flatMap(s=>s.entries),...Object.values(plan).flatMap(p=>p.items)]){
    const now=currentExercise(e)||e,name=now.name,k=plain(name);
    if(!found.has(k))found.set(k,{name,sets:Array.isArray(e.sets)?e.sets.length:e.sets,reps:now.reps,rest:now.rest,tip:now.tip||'',img:now.img||'',group:muscle(now),alt:false});
  }
  return[...found.values()];
}
// Músculo do catálogo (inglês) → grupo do app.
const CATALOG_GROUP={chest:'Peito',lats:'Costas','middle back':'Costas','lower back':'Costas',traps:'Costas',shoulders:'Ombros',biceps:'Bíceps',triceps:'Tríceps',quadriceps:'Pernas',hamstrings:'Pernas',adductors:'Pernas',abductors:'Pernas',glutes:'Glúteos',calves:'Panturrilhas',abdominals:'Abdômen'};
// Avulso: um toque num exercício conhecido, ou o nome de um novo. Os ajustes ficam recolhidos.
export function addEx(){
  // Em dia de descanso ainda não há sessão: ela nasce com o primeiro exercício.
  const session=cur||{date:date||today(),day,entries:[],cardio:'',effort:'',note:'',finished:false};
  if(session.finished)return;
  setCur(session);
  const known=knownExercises().filter(x=>!cur.entries.some(e=>norm(e.name)===norm(x.name)));
  dlg.innerHTML=`<form id="axf"><div class="sheethead"><h2>Adicionar exercício</h2><button type="button" class="x" data-x aria-label="Fechar">${ICON.close}</button></div>
    <label>Exercício<input id="axq" type="search" maxlength="80" autocomplete="off" placeholder="Busque ou digite qualquer exercício"></label>
    <div class="list results" id="axres"></div><p class="mute" id="axhint" role="status"></p>
    ${scopeField(cur.date===today())}
    <details><summary>Ajustes para exercício novo</summary><div class="two"><label>Séries<input id="fs" type="number" min="1" max="12" value="3"></label><label>Pausa (s)<input id="fp" type="number" min="0" max="600" value="75"></label></div><label>Repetições ou tempo<input id="fr" maxlength="24" value="8–12"></label><label>Grupo muscular<select id="fg"><option value="">Automático</option>${groups.map(g=>`<option>${g}</option>`).join('')}</select></label></details></form>`;
  let shown=[];
  const list=()=>{
    const q=$('axq').value.trim(),words=plain(q).split(/\s+/).filter(Boolean);
    shown=words.length?known.filter(x=>words.every(w=>plain(x.name).includes(w))).slice(0,12):[];
    const used=q&&cur.entries.some(e=>norm(e.name)===norm(q)),fresh=q&&!used&&!shown.some(x=>norm(x.name)===norm(q));
    $('axres').innerHTML=shown.map((x,i)=>`<button type="button" data-r="${i}"><span class="t">${esc(x.name)}</span><span class="mute">${esc(x.sets)} × ${esc(x.reps)}</span></button>`).join('')+(fresh?`<button type="button" data-new><span class="t">Adicionar “${esc(q)}”</span><span class="mute">novo</span></button>`:'');
    $('axhint').textContent=used?'Esse exercício já está no treino.':q?'':'Vale qualquer exercício, mesmo fora da ficha.';
    if(q.length>1)more(q);
  };
  // Fora da ficha: o catálogo entra depois dos resultados locais, para o Enter não mudar de alvo.
  const more=async q=>{
    let all;try{all=await loadCatalog()}catch{return}
    if($('axq')?.value.trim()!==q)return;
    const taken=new Set([...cur.entries,...shown].map(x=>norm(x.name))),from=shown.length;
    const found=searchCatalog(all,q).filter(x=>!taken.has(norm(x.name))).slice(0,8).map(x=>({name:x.name,group:CATALOG_GROUP[x.primaryMuscles[0]]||'Outros',img:x.id}));
    shown.push(...found);
    $('axres').insertAdjacentHTML('beforeend',found.map((x,i)=>`<button type="button" data-r="${from+i}"><span class="t">${esc(x.name)}</span><span class="mute">catálogo</span></button>`).join(''));
  };
  // Séries, repetições e pausa dos ajustes, para exercício que ainda não tem metas.
  const goals=()=>({sets:+$('fs').value,reps:$('fr').value.trim()||'8–12',rest:Math.max(0,Math.min(600,+$('fp').value||0)),alt:false,tip:''});
  const add=x=>{
    const item={id:uid(),...x,sets:Math.max(1,Math.min(12,Math.round(x.sets)||3))},e={...fromPlan(item),customSets:true},keep=keeping(),d=cur.day,k=cur.date+'-'+d;
    cur.entries.push(e);
    if(keep)changePlan(d,L=>L.push(item));
    openEx.set(exKey(e),true);saveCur();dlg.close();render();
    focusEx(cur.entries.length-1,'adjust');app.querySelector(`[data-e="${cur.entries.length-1}"]`)?.scrollIntoView({block:'start'});
    toast(e.name+' adicionado',()=>{
      const s=sess[k];if(!s)return;
      s.entries=s.entries.filter(y=>y.id!==e.id);put('sessions/'+k,s);
      if(cur&&cur.date+'-'+cur.day===k)setCur(clone(s));
      if(keep)changePlan(d,L=>{const at=L.findIndex(p=>p.id===item.id);if(at>=0)L.splice(at,1)});
      render();
    });
  };
  const custom=()=>{const name=$('axq').value.trim();if(name)add({name,group:$('fg').value,...goals(),img:''})};
  $('axq').oninput=list;
  $('axres').onclick=ev=>{const b=ev.target.closest('button');if(!b)return;if(b.dataset.r==null)return custom();const x=shown[b.dataset.r];add(x.sets?x:{...goals(),...x})};
  // Enter escolhe o primeiro resultado.
  $('axf').onsubmit=ev=>{ev.preventDefault();$('axres').querySelector('button')?.click()};
  list();dlg.classList.add('sheet');dlg.showModal();
}
