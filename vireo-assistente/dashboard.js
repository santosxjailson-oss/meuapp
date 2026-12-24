import './storage.js'; // ordem de execução: não remova
import { CHECK, D, DS, ORD, br, dieta, dm, esc, exSel, iso, items, norm, pad, per, pickDay, plan, real, sec, sess, shell, sorted, toD, today } from './app.js';
import { memo, prefs } from './storage.js';
import { aiSettings } from './ai.js';
import { account, accountCard } from './cloud.js';
const shifted=(n,base=new Date())=>iso(new Date(base.getFullYear(),base.getMonth(),base.getDate()+n));
const monday=()=>shifted(-((new Date().getDay()+6)%7));
const mondayOf=d=>shifted(-((toD(d).getDay()+6)%7),toD(d));
export const fmt=n=>n.toLocaleString('pt-BR',{maximumFractionDigits:1});
export const clock=ms=>[Math.floor(ms/3600000),Math.floor(ms/60000)%60,Math.floor(ms/1000)%60].map(pad).join(':');
export const elapsed=s=>(s.duration||0)+(s.startedAt?Math.max(0,Date.now()-s.startedAt):0);
export const completed=s=>s.entries.flatMap(e=>e.sets.filter(x=>x.done));
export const volume=s=>s.entries.reduce((v,e)=>v+(sec(e)?0:e.sets.reduce((t,x)=>t+(x.done?x.kg*x.reps:0),0)),0);
export const finished=()=>memo.finished??=sorted().filter(s=>s.finished);
export const planned=()=>ORD.filter(d=>items(d).length);
export const groups=['Peito','Costas','Ombros','Bíceps','Tríceps','Pernas','Glúteos','Panturrilhas','Abdômen','Outros'];
export function muscle(e){
  if(e.group)return e.group;
  const match=['supino|crucifixo','remada|puxada','elevação lateral|desenvolvimento','rosca','tríceps','agachamento|extensora|romeno|step-up','pélvica','panturrilha','prancha|dead bug'].findIndex(r=>new RegExp(r,'i').test(e.name));
  return groups[match]||'Outros';
}
const exercisesById=()=>memo.byId??=new Map(Object.values(plan).flatMap(p=>p.items).reverse().map(p=>[p.id,p]));
export const currentExercise=e=>exercisesById().get(e.id);
export const titleOf=e=>currentExercise(e)?.name||e.name;
export const sameEx=(a,b)=>a.id===b.id||norm(titleOf(a))===norm(titleOf(b));
function best(e){
  const sets=e.sets.filter(x=>x.done);
  return sets.sort((a,b)=>b.kg-a.kg||b.reps-a.reps)[0];
}
function records(sessions){
  const highs=new Map(),wins=[];
  for(const s of [...sessions].reverse()){
    for(const e of s.entries){
      const name=titleOf(e),id=norm(name),x=best(e);
      if(!x||!x.kg)continue;
      const prev=highs.get(id)||0;
      if(x.kg>prev){
        if(prev)wins.push({name,kg:x.kg,date:s.date});
        highs.set(id,x.kg);
      }
    }
  }
  return wins.reverse();
}
export const metrics=rows=>`<div class="metrics">${rows.map(([k,v])=>`<div><span>${k}</span><strong>${v}</strong></div>`).join('')}</div>`;
const currentWeek=()=>finished().filter(s=>s.date>=monday()&&s.date<=today());
function weekStrip(){
  const S=currentWeek();
  return `<div class="strip">${ORD.map((d,i)=>{
    const dt=shifted(i,toD(monday())),done=S.some(s=>s.date===dt);
    return `<div class="${dt===today()?'now':''} ${done?'trained':''}"><small>${DS[d]}</small><b>${done?CHECK:+dt.slice(8)}</b><i class="${items(d).length?'planned':''}"></i></div>`;
  }).join('')}</div>`;
}
export function inicio(){
  const now=new Date(),d=pickDay(),restDay=!items(now.getDay()).length;
  const active=sorted().find(s=>s.startedAt&&!s.finished)||sorted().find(s=>s.date===today()&&s.duration&&!s.finished);
  const s=active||sess[today()+'-'+d],dayId=s?.day??d;
  const entries=s?.entries||items(dayId),count=entries.reduce((n,e)=>n+(Array.isArray(e.sets)?e.sets.length:e.sets),0);
  const recent=finished().filter(s=>s.date>=shifted(-29));
  const greeting=now.getHours()<12?'Bom dia':now.getHours()<18?'Boa tarde':'Boa noite';
  const focus=[...new Set(entries.map(muscle))];
  const title=focus.length>3?'Corpo inteiro':focus.join(' · ');
  const target=planned().length,progress=currentWeek().length;
  return shell(greeting+(prefs.name?', '+esc(prefs.name):''),'',`<p class="dateLine">${now.toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long'})}</p>`,
  `<section class="hero">
    <div class="eyebrow">${active?'Em andamento · '+dm(active.date):s?.finished?'Treino concluído':restDay?'Descanso hoje · Próxima ficha':'Treino de hoje'} · ${D[dayId]}</div>
    <h2>${esc(title||'Monte sua ficha')}</h2>
    <p>${entries.length} exercícios · ${count} séries${s?' · '+completed(s).length+' feitas':''}</p>
    ${entries.length?`<button class="btn" data-a="launch" data-k="${esc(s?s.date+'-'+dayId:today()+'-'+d)}">${active?'Continuar treino':s?.finished?'Ver treino':restDay?'Ver próxima ficha':'Iniciar treino'} <span>→</span></button>`:'<a href="#ficha">Criar ficha</a>'}
  </section>
  <section class="card end"><div class="head"><h2>Sua semana</h2><strong>${progress} de ${target} treinos</strong></div>
    ${weekStrip()}<progress max="${target||1}" value="${progress}" aria-label="Treinos da semana"></progress>
  </section>
  ${dieta.home()}
  <section class="sec"><div class="head"><h2>Últimos 30 dias</h2><a class="link" href="#evolucao">Ver evolução →</a></div>
    ${metrics([['Treinos',recent.length],['Volume',fmt(recent.reduce((n,s)=>n+volume(s),0))+' kg'],['Tempo registrado',clock(recent.reduce((n,s)=>n+elapsed(s),0))],['Recordes de carga',records(finished()).filter(r=>r.date>=shifted(-29)).length]])}
  </section>`);
}
// Linha de preferência com chave liga/desliga.
export const toggle=(attrs,label,on)=>`<label class="opt"><span>${label}</span><input type="checkbox" class="switch" role="switch" ${attrs} ${on?'checked':''}></label>`;
export function perfil(){
  const sessions=Object.values(sess).filter(real).length,exercises=Object.values(plan).reduce((n,p)=>n+p.items.length,0),meals=dieta.plan().meals.length;
  return shell('Perfil','','',`<div class="profile">
    <section class="card"><h2>Preferências</h2>
      <label>Seu nome<input id="username" maxlength="36" autocomplete="given-name" placeholder="Como quer ser chamado" value="${esc(prefs.name)}"></label>
      <div class="opts-list">${[['sound','Som ao terminar o descanso'],['vibration','Vibrar ao terminar o descanso'],['awake','Manter a tela ligada no treino']].map(([id,label])=>toggle(`data-pref="${id}"`,label,prefs[id])).join('')}</div>
      <p class="mute">Salvo automaticamente. Depende do navegador e do aparelho.</p></section>
    ${aiSettings()}
    <section class="card"><h2>Seus dados</h2>
      ${metrics([['Treinos',sessions],['Exercícios',exercises],['Refeições',meals]])}
      <p>${account()?'Ficam neste navegador e na sua conta.':'Ficam só neste navegador. A cópia é o seu único backup.'}</p>
      <button class="btn main wide" data-a="backup">Exportar cópia</button>
      <label class="btn wide file">Restaurar cópia<input type="file" class="sr" id="restore" accept=".json,application/json"></label>
      <details class="more"><summary>Antes de trocar de aparelho</summary><p class="mute">Restaurar substitui a ficha, os treinos e a dieta atuais. Os dados pertencem a <strong>${esc(location.origin)}</strong>: exporte antes de limpar o navegador ou mudar de endereço, porta ou dispositivo.</p></details></section>
    ${accountCard()}
  </div>`);
}
export const cutoff=()=>per==='0'?'':shifted(1-Number(per));
export let monthOffset=0;
export function calendar(){
  const now=new Date(),first=new Date(now.getFullYear(),now.getMonth()+monthOffset,1);
  const offset=(first.getDay()+6)%7,total=new Date(first.getFullYear(),first.getMonth()+1,0).getDate();
  const perDay=new Map();
  for(const s of finished())perDay.set(s.date,(perDay.get(s.date)||0)+1);
  return `<div class="head"><button class="btn" data-a="prevMonth" aria-label="Mês anterior">‹</button><strong>${first.toLocaleDateString('pt-BR',{month:'long',year:'numeric'})}</strong><button class="btn" data-a="nextMonth" aria-label="Próximo mês" ${monthOffset===0?'disabled':''}>›</button></div>
    <div class="calendar">${ORD.map(d=>`<small>${DS[d]}</small>`).join('')}${'<i></i>'.repeat(offset)}
    ${Array.from({length:total},(_,i)=>{
      const dt=shifted(i,first),n=perDay.get(dt);
      return n?`<button data-a="calendar" data-date="${dt}" aria-label="${dm(dt)}, ${n} treinos">${i+1}</button>`:`<span>${i+1}</span>`;
    }).join('')}</div><p class="mute">Selecione um dia em verde para ver os treinos concluídos.</p>`;
}
export function analytics(){
  const all=finished(),S=all.filter(s=>s.date>=cutoff()),timed=S.filter(s=>s.duration>0);
  const prev=all.filter(s=>s.date<cutoff()&&s.date>=shifted(1-2*Number(per)));
  const total=list=>list.reduce((n,s)=>n+volume(s),0);
  const delta=total(S)-total(prev);
  const wins=records(all).filter(r=>r.date>=cutoff());
  const byGroup=new Map(),history=new Map();
  for(const s of S){
    const seen=new Set();
    for(const e of s.entries){
      const x=best(e);if(!x)continue;
      const g=muscle(currentExercise(e)||e),name=titleOf(e);
      byGroup.set(g,(byGroup.get(g)||0)+e.sets.filter(x=>x.done).length);
      if(!history.has(name))history.set(name,[]);
      if(!seen.has(name))history.get(name).push(x);
      seen.add(name);
    }
  }
  const plateau=[...history].filter(([,xs])=>xs.length>=3&&xs.slice(0,3).every(x=>x.kg===xs[0].kg&&x.reps===xs[0].reps&&(x.kg||x.reps)));
  const weeksDone=new Map();
  for(const s of S){
    const id=mondayOf(s.date);weeksDone.set(id,(weeksDone.get(id)||0)+1);
  }
  const goal=planned().length,hit=[...weeksDone].filter(([d,n])=>d>=cutoff()&&n>=goal).length;
  return `<section class="sec"><h2>Treinos concluídos</h2>
    ${metrics([['Treinos',S.length],['Volume',fmt(total(S))+' kg'],['Duração média',timed.length?clock(timed.reduce((n,s)=>n+s.duration,0)/timed.length):'—'],['Recordes de carga',wins.length]])}
    <div class="card end"><strong>Esta semana · ${currentWeek().length} de ${goal} treinos</strong>
    ${goal?`<p>Semanas com a meta atual atingida no período, a partir da primeira segunda-feira: ${hit}.</p>`:''}
    ${per!=='0'&&prev.length?`<p>Volume em relação aos ${per} dias anteriores: ${delta>0?'+':''}${fmt(delta)} kg.</p>`:''}
    <p class="mute">Volume soma a carga × repetições de cada série feita, exceto exercícios por tempo. A média usa apenas treinos cronometrados.</p></div>
    ${byGroup.size?`<div class="card end"><h3>Séries por grupo muscular</h3>${[...byGroup].sort((a,b)=>b[1]-a[1]).map(([g,n])=>`<div class="distribution"><span>${esc(g)}</span><progress value="${n}" max="${Math.max(...byGroup.values())}"></progress><b>${n}</b></div>`).join('')}</div>`:''}
    ${wins.length?`<div class="card end"><h3>Recordes recentes</h3>${wins.slice(0,5).map(x=>`<p>${dm(x.date)} · ${esc(x.name)} · <b>${br(x.kg)} kg</b></p>`).join('')}</div>`:''}
    ${plateau.length?`<div class="card end"><h3>Mesma melhor série nos últimos 3 treinos</h3><p>${plateau.map(([name])=>esc(name)).join(', ')}</p></div>`:''}
    </section>`;
}
export function compare(){
  const hist=finished().filter(s=>s.date>=cutoff()).map(s=>{
    const e=s.entries.find(e=>norm(titleOf(e))===norm(exSel)&&best(e));
    if(e){
      const x=best(e);
      return dm(s.date)+' · '+(x.kg?br(x.kg)+' kg × ':'')+(x.reps?x.reps+(sec(e)?' s':' reps'):'feita');
    }
  }).filter(Boolean);
  return hist.slice(0,2).map((v,i)=>(i?'Anterior':'Última')+' melhor série em treino concluído, '+v).join(' | ');
}
export const setMonthOffset = v => (monthOffset = v);
