import './storage.js'; // ordem de execução: não remova
import { ICON } from './icones.js';
import { D, DS, ORD, br, dieta, dm, esc, exSel, iso, items, norm, pad, per, pickDay, plan, real, sec, sess, shell, sorted, toD, today, fold } from './app.js';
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
// Itens de hoje na ordem de prioridade; o primeiro vira o cartão "Agora".
function agenda(study,diet){
  const d=pickDay(),restDay=!items(new Date().getDay()).length;
  const active=sorted().find(s=>s.startedAt&&!s.finished)||sorted().find(s=>s.date===today()&&s.duration&&!s.finished);
  const s=active||sess[today()+'-'+d],dayId=s?.day??d,entries=s?.entries||items(dayId);
  const n=(q,one)=>q+' '+one+(q===1?'':'s');
  const workout=[...new Set(entries.map(muscle))];
  const about=(workout.length>3?'Corpo inteiro':workout.join(' · '))+' · '+n(entries.length,'exercício');
  const launch=label=>({label,attrs:`data-a="launch" data-k="${esc(s?s.date+'-'+dayId:today()+'-'+d)}"`});
  const now=new Date(),minutes=now.getHours()*60+now.getMinutes();
  const meals=(diet?.meals||[]).map(m=>{
    const [h,min]=(m.time||'').split(':').map(Number);
    return {title:m.name,when:m.time||'',detail:m.time?m.time+' · do seu plano':'Refeição do dia',meal:true,at:m.time?h*60+min:null,attrs:`data-a="dietmeal" data-id="${esc(m.id)}"`,label:'Registrar'};
  });
  // refeição "da hora": de 2 h atrás até 1 h à frente
  const due=meals.filter(m=>m.at!==null&&m.at-minutes<=60&&minutes-m.at<=120).sort((a,b)=>Math.abs(a.at-minutes)-Math.abs(b.at-minutes))[0];
  const list=[];
  if(active)list.push({title:'Continuar treino',when:active.date===today()?'':dm(active.date),detail:about+' · '+completed(s).length+(completed(s).length===1?' série feita':' séries feitas'),...launch('Continuar')});
  if(due)list.push({...due,now:true});
  if(!planned().length&&!active)list.push({title:'Monte sua ficha',detail:'Adicione os exercícios para começar',href:'#ficha',label:'Criar ficha'});
  else if(!active&&!restDay&&!s?.finished)list.push({title:'Treinar',detail:about,...launch('Iniciar treino')});
  list.push(...meals.filter(m=>m!==due));
  if(!active&&restDay&&!s?.finished&&planned().length)list.push({title:'Descanso hoje',detail:'Próximo treino: '+D[dayId]+' · '+about,...launch('Ver próxima ficha')});
  return list;
}
// Blocos fixos do estudo no Início.
function studyBlocks(study){
  const count=(q,one,many)=>q&&q+' '+(q===1?one:many);
  const review=[count(study.review,'questão','questões'),count(study.cards,'cartão','cartões')].filter(Boolean).join(' · ');
  // data-home: estudo.js abre a resolução no mesmo toque
  const block=(title,detail,open)=>`<a class="card" href="#estudo"${open?` data-home="${open}"`:''}><strong>${title}</strong><span class="mute">${esc(detail)}</span></a>`;
  return `<section class="sec duo">${block('Questões do dia',study.next?study.next.subject+' · '+study.next.topic:'Bloco de hoje concluído',study.next&&'next')}${block('Revisão',review||'Nada para hoje',review&&'review')}</section>`;
}
export function inicio(study){
  const now=new Date(),diet=dieta.agenda(),[first,...rest]=agenda(study,diet);
  const greeting=now.getHours()<12?'Bom dia':now.getHours()<18?'Boa tarde':'Boa noite';
  const line=diet?.line?`<div id="dhome">${diet.line}</div>`:'';
  const act=(x,cls)=>x.href?`<a class="btn ${cls}" href="${x.href}">${x.label}</a>`:`<button class="btn ${cls}" ${x.attrs}>${x.label}</button>`;
  const row=x=>{
    const inner=`<span class="t"><strong>${esc(x.title)}</strong><span class="mute">${esc(x.detail)}</span></span><span class="go" aria-hidden="true">${ICON.right}</span>`;
    return x.href?`<a href="${x.href}">${inner}</a>`:`<button ${x.attrs}>${inner}</button>`;
  };
  // o que se "inicia" vira botão de play ao lado do título; o resto continua com texto embaixo
  const play=first&&['Iniciar treino','Continuar'].includes(first.label);
  const head=first&&`<h2>${esc(first.title)}</h2><p>${esc(first.detail)}</p>`;
  const playBtn=()=>{const a=`class="btn main" aria-label="${first.label}" title="${first.label}"`;return first.href?`<a ${a} href="${first.href}">${ICON.play}</a>`:`<button ${a} ${first.attrs}>${ICON.play}</button>`};
  return `<div class="top"><div class="in"><p class="dateLine">${now.toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long'})}</p><h1>${greeting+(prefs.name?', '+esc(prefs.name):'')}</h1></div></div>
  <div class="body"><div class="in">
  ${first||!(study.next||study.review||study.cards)?`<section class="hero">${first?`<div class="eyebrow">${first.meal&&!first.now?(first.at>now.getHours()*60+now.getMinutes()?'Próxima refeição':'Refeição pendente'):'Agora'}${first.when?' · '+esc(first.when):''}</div>${play?`<div class="herorow"><div>${head}</div>${playBtn()}</div>`:`<h2>${esc(first.title)}</h2>
    ${first.meal&&line?line:`<p>${esc(first.detail)}</p>`}
    <div class="${first.meal?'duo':''}">${act(first,'main')}${first.meal?'<button class="btn" data-a="dietplan">Ver plano</button>':''}</div>`}`
    :'<h2>Tudo feito por hoje</h2><p>Nada mais pendente.</p>'}
  </section>`:''}
  ${studyBlocks(study)}
  ${rest.length?`<section class="sec"><h2>Ainda hoje</h2><div class="card list">${rest.map(row).join('')}</div></section>`:''}
  ${first?.meal?'':line}
  </div></div>`;
}
// Linha de preferência com chave liga/desliga.
export const toggle=(attrs,label,on)=>`<label class="opt"><span>${label}</span><input type="checkbox" class="switch" role="switch" ${attrs} ${on?'checked':''}></label>`;
export const prefsHint=()=>[prefs.name,prefs.sound&&'Som',prefs.vibration&&'Vibração',prefs.awake&&'Tela ligada',prefs.push&&'Aviso'].filter(Boolean).join(', ')||'Tudo desligado';
export function perfil(){
  const sessions=Object.values(sess).filter(real).length,exercises=Object.values(plan).reduce((n,p)=>n+p.items.length,0),meals=dieta.plan().meals.length;
  return shell('Perfil','','',`<div class="profile">
    ${fold('prefs','Preferências',esc(prefsHint()),`
      <label>Seu nome<input id="username" maxlength="36" autocomplete="given-name" placeholder="Como quer ser chamado" value="${esc(prefs.name)}"></label>
      <div class="opts-list">${[['sound','Som ao terminar o descanso'],['vibration','Vibrar ao terminar o descanso'],['awake','Manter a tela ligada no treino'],['push','Avisar o fim do descanso com a tela bloqueada']].map(([id,label])=>toggle(`data-pref="${id}"`,label,prefs[id])).join('')}</div>
      <p class="mute">Salvo automaticamente. Depende do navegador e do aparelho.</p>`)}
    ${aiSettings()}
    ${fold('data','Seus dados',`${sessions} ${sessions===1?'treino':'treinos'} · ${exercises} ${exercises===1?'exercício':'exercícios'}`,`
      ${metrics([['Treinos',sessions],['Exercícios',exercises],['Refeições',meals]])}
      <p>${account()?'Ficam neste navegador e na sua conta.':'Ficam só neste navegador. Entre numa conta para guardar na nuvem.'}</p>
      <button class="btn main wide" data-a="backup">Exportar cópia</button>`)}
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
  return `<div class="head"><button class="btn" data-a="prevMonth" aria-label="Mês anterior">${ICON.left}</button><strong>${first.toLocaleDateString('pt-BR',{month:'long',year:'numeric'})}</strong><button class="btn" data-a="nextMonth" aria-label="Próximo mês" ${monthOffset===0?'disabled':''}>${ICON.right}</button></div>
    <div class="calendar">${ORD.map(d=>`<small>${DS[d]}</small>`).join('')}${'<i></i>'.repeat(offset)}
    ${Array.from({length:total},(_,i)=>{
      const dt=shifted(i,first),n=perDay.get(dt);
      return n?`<button data-a="calendar" data-date="${dt}" aria-label="${dm(dt)}, ${n} treinos">${i+1}</button>`:`<span>${i+1}</span>`;
    }).join('')}</div><p class="mute">Selecione um dia em destaque para ver os treinos concluídos.</p>`;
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
