import './dieta.js'; // ordem de execução: não remova
import { ICON } from './icones.js';
import { backup, connect, memo, put } from './storage.js';
import { analytics, calendar, clock, compare, cutoff, elapsed, finished, inicio, monthOffset, perfil, setMonthOffset, titleOf } from './dashboard.js';
import { addEx, adjust, card, editEx, ficha, frac, importPlan, saveCur, savePlan, modes, train, treino } from './treino.js';
import { begin, cancel, enableSound, exKey, finish, highlight, launch, openEx, signal, startButton, substitute, wake } from './workout.js';
import { aiFindImages } from './ai.js';
import { studyToday, studyView } from './estudo.js';
export const $=i=>document.getElementById(i),app=$('app'),dlg=$('dlg');
export const D=['Domingo','Segunda','Terça','Quarta','Quinta','Sexta','Sábado'],DS=['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'],ORD=[1,2,3,4,5,6,0];
export const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),clone=o=>JSON.parse(JSON.stringify(o));
// Bloco recolhível; o que foi aberto continua aberto quando a tela é redesenhada.
const folds=new Set();
document.addEventListener('toggle',e=>{const f=e.target.dataset?.fold;if(f)e.target.open?folds.add(f):folds.delete(f)},true);
export const fold=(id,title,hint,body)=>`<details class="card fold" data-fold="${id}"${folds.has(id)?' open':''}><summary><h2>${title}</h2>${hint?`<span class="mute">${hint}</span>`:''}</summary><div class="foldbody">${body}</div></details>`;
export const pad=n=>String(n).padStart(2,'0'),iso=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate()),today=()=>iso(new Date()),toD=s=>{const[a,b,c]=String(s).split('-').map(Number);return new Date(a,b-1,c)};
export const dm=s=>String(s).slice(8,10)+'/'+String(s).slice(5,7),num=s=>{const n=parseFloat(String(s??'').replace(',','.'));return isFinite(n)?n:null},br=n=>n==null||n===''?'':String(n).replace('.',',');
export const uid=()=>Math.random().toString(36).slice(2,10),norm=s=>String(s).trim().toLowerCase();
export const touched=e=>(e.sets||[]).some(s=>s.done||s.kg!==''||s.reps!==''),real=s=>s.startedAt||s.duration||s.finished||s.cardio||s.note||(s.entries||[]).some(touched);
export let view='treino',day=null,date=null,plan={},sess={},ready=false,cur=null,exSel='',per='90',undoFn=null,toastT=0,restEnd=0;
export const CHECK='<svg class="a-check" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path class="e1" pathLength="1" d="M20 6 9 17l-5-5"/></svg>';
// ícones animam uma vez ao tocar, passar o ponteiro ou focar; :hover ficaria preso no toque
for(const ev of ['pointerover','focusin','click'])document.addEventListener(ev,e=>{const b=e.target.closest?.('a,button');if(!b||b.classList.contains('anima')||!b.querySelector('svg[class^="a-"]'))return;b.classList.add('anima');setTimeout(()=>b.classList.remove('anima'),2400)});

// Seletor de dia com setas, usado na Dieta e no Treino.
const MES=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
export const shift=(d,n)=>{const x=toD(d);x.setDate(x.getDate()+n);return iso(x)};
export const dayNav=(d,id)=>{const x=toD(d),now=d===today();
  return `<div class="daynav"><button data-a="prevday" aria-label="Dia anterior">${ICON.left}</button><label class="datepill"><span>${now?'Hoje':d===shift(today(),-1)?'Ontem':DS[x.getDay()]}, ${x.getDate()} ${MES[x.getMonth()]}</span><input type="date" id="${id}" aria-label="Data" value="${esc(d)}" max="${today()}"></label><button data-a="nextday" aria-label="Próximo dia"${now?' disabled':''}>${ICON.right}</button></div>`};
// Troca a data do treino e leva o dia da semana junto; dia sem ficha nem registro mantém o treino atual.
function goDate(v){
  if(!v||v>today())return;
  const prev=day;date=v===today()?null:v;day=toD(v).getDay();if(!items(day).length&&!sess[v+'-'+day])day=prev;cur=null;render();
}

/* dados */
export const items=d=>plan[d]?.items||[],key=()=>(date||today())+'-'+day;
export function pickDay(){const t=new Date().getDay();for(let i=0;i<7;i++)if(items((t+i)%7).length)return(t+i)%7;return t}
export const sorted=()=>memo.sorted??=Object.values(sess).filter(real).sort((a,b)=>b.date<a.date?-1:b.date>a.date?1:(b.updatedAt||0)-(a.updatedAt||0));
export const sec=e=>/\d\s*s\b/.test(e.reps||''),top_=e=>{const m=String(e.reps||'').match(/\d+/g);return m?+m[m.length-1]:null};

/* telas */
export const days=(list)=>`<div class="days" role="group" aria-label="Dia da semana">${list.map(d=>`<button data-day="${d}" aria-pressed="${d===day}" aria-label="${D[d]}">${DS[d]}</button>`).join('')}</div>`;
export const shell=(title,right,under,body)=>`<div class="top"><div class="in"><div class="head"><h1>${title}</h1>${right}</div>${under}</div></div><div class="body"><div class="in">${body}</div></div>`;
export function render(){
  const main=view==='ficha'||view==='evolucao'?'treino':view;
  document.querySelectorAll('#nav a').forEach(a=>a.hash==='#'+main?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
  if(!ready)return;
  if(day==null)day=pickDay();
  app.innerHTML=({inicio:()=>inicio(studyToday()),treino,ficha,evolucao,perfil,dieta:dieta.view,estudo:studyView})[view]();
  if(view==='evolucao')draw();
  if(view==='treino')highlight();else wake();
  if(view==='treino')aiFindImages(cur?.entries||[]);else if(view==='ficha')aiFindImages(items(day));
}
const names=()=>{const m=new Map;sorted().forEach(s=>s.entries.forEach(e=>e.sets.some(x=>x.done)&&!m.has(norm(titleOf(e)))&&m.set(norm(titleOf(e)),titleOf(e))));return[...m.values()].sort((a,b)=>a.localeCompare(b,'pt'))};
function evolucao(){
  const S=sorted(),N=names();
  if(!S.length)return shell('Treino','',modes(),`<div class="card empty"><h2>Nenhum treino registrado</h2><p>Marque a primeira série e a evolução das cargas aparece aqui.</p><a class="btn main" href="#treino">Ir para o treino</a></div>`);
  if(!N.some(n=>n===exSel))exSel=N[0]||'';
  return shell('Treino','',modes(),`${`<section class="card end m-0"><div class="two"><label>Exercício<select id="exsel">${N.map(n=>`<option ${n===exSel?'selected':''}>${esc(n)}</option>`).join('')}</select></label><label>Período<select id="per">${[['7','7 dias'],['30','30 dias'],['90','90 dias'],['365','12 meses'],['0','Tudo']].map(([v,t])=>`<option value="${v}" ${v===per?'selected':''}>${t}</option>`).join('')}</select></label></div><h3 id="ctitle"></h3><svg id="chart" role="img" aria-labelledby="ctitle"></svg><p class="mute" id="comparison"></p></section>`}${analytics()}<section class="sec"><h2>Calendário de frequência</h2><div id="month" class="card end">${calendar()}</div></section>
  <section class="sec"><h2>Séries feitas por semana</h2><div class="card weeks">${weeks(S)}</div></section>
  <section class="sec"><h2>Histórico</h2><div class="card list">${S.slice(0,60).map(s=>`<button data-a="see" data-k="${esc(s.date+'-'+s.day)}"><span class="t"><strong>${D[s.day]}, ${dm(s.date)}</strong><span class="mute">${s.finished?'Concluído':'Em aberto'}${s.cardio?`, cardio de ${esc(s.cardio)} min`:''}${s.effort?`, esforço ${esc(s.effort)}`:''}</span></span><span class="link">Ver</span></button>`).join('')}</div></section>`);
}
function weeks(S){
  const m=new Date();m.setDate(m.getDate()-(m.getDay()+6)%7);const W=[];
  for(let i=7;i>=0;i--){const a=new Date(m.getFullYear(),m.getMonth(),m.getDate()-7*i),b=new Date(a.getFullYear(),a.getMonth(),a.getDate()+7);W.push([iso(a),S.filter(s=>s.date>=iso(a)&&s.date<iso(b)).reduce((n,s)=>n+s.entries.reduce((q,e)=>q+e.sets.filter(x=>x.done).length,0),0)])}
  const mx=Math.max(1,...W.map(w=>w[1]));return W.map(([d,n])=>`<div>${n?`<b>${n}</b>`:''}<i style="height:${n?Math.max(3,n/mx*70):0}%"></i>${dm(d)}</div>`).join('');
}
function draw(){
  const svg=$('chart');if(!svg)return;
  $('comparison').textContent=compare();const lim=cutoff();let P=[],anyKg=false;
  const raw=sorted().filter(s=>s.date>=lim).reverse().map(s=>{const z=s.entries.filter(e=>norm(titleOf(e))===norm(exSel)).flatMap(e=>e.sets).filter(x=>x.done);if(!z.length)return;const k=Math.max(...z.map(x=>num(x.kg)||0)),r=Math.max(...z.map(x=>num(x.reps)||0));if(k)anyKg=true;return{d:s.date,k,r}}).filter(Boolean);
  P=raw.map(p=>({d:p.d,v:anyKg?p.k:p.r})).filter(p=>p.v);const u=anyKg?' kg':sorted().some(s=>s.entries.some(e=>norm(titleOf(e))===norm(exSel)&&sec(e)))?' s':'';
  const diff=P.length>1?P[P.length-1].v-P[0].v:0;
  $('ctitle').textContent=!P.length?'Sem carga ou repetições anotadas neste período':P.length<2?`Maior ${anyKg?'carga':'marca'}: ${br(P[0].v)}${u}. O gráfico começa no segundo treino.`:diff?`${diff>0?'Subiu':'Caiu'} ${br(+Math.abs(diff).toFixed(2))}${u||' reps'} no período`:'Estável no período';
  if(P.length<2){svg.style.display='none';return}svg.style.display='';
  const W=svg.clientWidth||320,H=240,l=14,r=14,t=34,b=32,vs=P.map(p=>p.v),lo=Math.min(...vs),hi=Math.max(...vs),x0=+toD(P[0].d),x1=+toD(P[P.length-1].d)||1;
  const X=p=>l+(toD(p.d)-x0)/Math.max(1,x1-x0)*(W-l-r),Y=p=>hi===lo?H/2:H-b-(p.v-lo)/(hi-lo)*(H-t-b);
  const pts=P.map(p=>X(p).toFixed(1)+','+Y(p).toFixed(1)),A=P[0],Z=P[P.length-1];
  svg.setAttribute('viewBox',`0 0 ${W} ${H}`);
  svg.innerHTML=`<line x1="0" x2="${W}" y1="${H-b+6}" y2="${H-b+6}" stroke="var(--line)"/><polyline points="${pts.join(' ')}" fill="none" stroke="var(--act)" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>${P.map(p=>`<circle cx="${X(p)}" cy="${Y(p)}" r="4.5" fill="var(--surface)" stroke="var(--act)" stroke-width="3"><title>${dm(p.d)}: ${br(p.v)}${u}</title></circle>`).join('')}<text class="v" x="${l-8}" y="${Y(A)-14}">${br(A.v)}${u}</text><text class="v" x="${W-r+8}" y="${Y(Z)-14}" text-anchor="end">${br(Z.v)}${u}</text><text x="${l-8}" y="${H-6}">${dm(A.d)}</text><text x="${W-r+8}" y="${H-6}" text-anchor="end">${dm(Z.d)}</text>`;
}
let rw=0;addEventListener('resize',()=>{if(innerWidth!==rw){rw=innerWidth;if(ready&&view==='evolucao')draw()}});

/* avisos e descanso */
export function toast(t,fn){$('msg').textContent=t;undoFn=fn||null;$('undo').hidden=!fn;$('toast').hidden=false;clearTimeout(toastT);toastT=setTimeout(()=>$('toast').hidden=true,7000)}
$('undo').onclick=()=>{$('toast').hidden=true;undoFn?.();undoFn=null};
let alerted=false,clockId=0;
const tick=()=>{if(!restEnd)return;const s=Math.ceil((restEnd-Date.now())/1000);if(s<=0&&s>=-8&&!alerted){signal();alerted=true}if(s<-8){restEnd=0;$('rest').hidden=true;return}$('time').textContent=s>0?Math.floor(s/60)+':'+pad(s%60):'Próxima série'};
// Um único relógio para descanso e duração, ligado só enquanto um deles está na tela.
function step(){
  tick();
  const running=cur?.startedAt&&$('duration');
  if(running)$('duration').textContent=clock(elapsed(cur));
  if(!running&&!restEnd){clearInterval(clockId);clockId=0}
}
export const startClock=()=>{clockId||=setInterval(step,250)};
const rest=n=>{if(!(n>0))return;enableSound();alerted=false;restEnd=Date.now()+n*1000;$('rest').hidden=false;tick();startClock();onRest()};
$('rest').onclick=e=>{const t=e.target.dataset.t;if(t==null)return;if(t==='0'){restEnd=0;$('rest').hidden=true}else{alerted=false;restEnd=Math.max(Date.now(),Math.max(Date.now(),restEnd)+t*1000);tick()}onRest()};

/* módulo de dieta */
export const dieta=criarDieta({esc,num,br,clone,uid,put,toast,dlg,shell,today,dm,iso,toD,render,check:CHECK,fold,shift,dayNav});

/* ações */
function see(k){
  const s=sess[k];if(!s)return;
  dlg.innerHTML=`<div class="stk"><h2>${D[s.day]}, ${dm(s.date)}</h2><div>${s.entries.filter(e=>e.sets.some(x=>x.done)).map(e=>`<p class="divided"><strong>${esc(e.name)}</strong><br><span class="mute">${esc(e.sets.filter(x=>x.done).map(x=>(num(x.kg)?br(x.kg)+' kg × ':'')+(br(x.reps)||'feita')).join(', '))}</span></p>`).join('')||'<p class="mute">Nenhuma série marcada.</p>'}</div>${s.note?`<p>${esc(s.note)}</p>`:''}<div class="row"><button class="btn main" id="go">Abrir</button><button class="btn" data-x>Fechar</button><button class="btn red" id="del">Excluir</button></div></div>`;
  $('go').onclick=()=>{day=s.day;date=s.date;cur=null;dlg.close();location.hash='treino'};
  $('del').onclick=()=>{const old=clone(s);delete sess[k];if(cur&&cur.date+'-'+cur.day===k)cur=null;put('sessions/'+k,null);dlg.close();render();toast('Treino excluído',()=>{sess[k]=old;put('sessions/'+k,old);render()})};
  dlg.showModal();
}
dlg.addEventListener('click',e=>{if(e.target===dlg||e.target.closest('[data-x]'))dlg.close()});
const prog=()=>{highlight();$('prog').style.width=frac()+'%';$('prog').parentNode.setAttribute('aria-valuenow',Math.round(frac()))};
app.addEventListener('click',ev=>{
  const b=ev.target.closest('button');if(!b||!ready)return;
  if(view==='dieta')return dieta.click(b);
  if(view==='estudo')return; // estudo.js cuida dos próprios botões
  if(b.dataset.day){day=+b.dataset.day;if(view==='treino')cur=null;render();app.querySelector(`[data-day="${day}"]`)?.focus();return}
  const a=b.dataset.a,i=+(b.closest('[data-e]')?.dataset.e??-1),e=cur?.entries?.[i];
  if(a==='launch')launch(b.dataset.k);
  else if(a==='backup')backup();
  else if(a==='dietmeal'){dieta.openMeal(b.dataset.id);location.hash='dieta'}
  else if(a==='dietplan'){dieta.openPlan();location.hash='dieta'}
  else if(a==='start'){
    if(cur.startedAt){cur.duration=elapsed(cur);cur.startedAt=null;saveCur()}else begin();
    render();
  }
  else if(a==='next'){const c=app.querySelector('.current');if(c){openEx.delete(exKey(cur.entries[+c.dataset.e]));highlight();c.scrollIntoView({block:'start'})}}
  else if(a==='prevday'||a==='nextday'){goDate(shift(cur?.date||date||today(),a==='prevday'?-1:1));app.querySelector(`[data-a="${a}"]:not(:disabled)`)?.focus()}
  else if(a==='swap')substitute(e);
  else if(a==='adjust')adjust(i);
  else if(a==='add')addEx();
  else if(a==='train')train();
  else if(a==='importplan')importPlan();
  else if(a==='toggle'){const c=b.closest('.ex'),v=!c.classList.contains('open');v===c.classList.contains('current')?openEx.delete(exKey(e)):openEx.set(exKey(e),v);highlight()}
  else if(a==='prevMonth'||a==='nextMonth'){setMonthOffset(monthOffset+(a==='nextMonth'?1:-1));$('month').innerHTML=calendar()}
  else if(a==='calendar'){
    const matches=finished().filter(s=>s.date===b.dataset.date);
    if(matches.length===1)see(matches[0].date+'-'+matches[0].day);
    else{
      dlg.innerHTML='<div class="stk"><h2>Treinos do dia</h2>'+matches.map(s=>'<button class="btn" data-open="'+s.day+'">'+D[s.day]+'</button>').join('')+'<button class="btn" data-x>Fechar</button></div>';
      dlg.querySelectorAll('[data-open]').forEach(el=>el.onclick=()=>{dlg.close();see(b.dataset.date+'-'+el.dataset.open)});
      dlg.showModal();
    }
  }
  else if(a==='done'){const r=b.closest('[data-s]'),s=e.sets[+r.dataset.s];s.done=!s.done;
    if(s.done){if(!cur.startedAt&&!cur.duration&&cur.date===today()) {begin();app.querySelector('[data-a=start]').outerHTML=startButton();app.querySelector('[data-a=cancel]').hidden=false}for(const f of r.querySelectorAll('input'))if(!f.value&&f.placeholder){f.value=f.placeholder;s[f.dataset.v]=num(f.placeholder)??''}if(!cur.finished)rest(+e.rest);if(s.reps==='')openEx.set(exKey(e),true)}
    b.setAttribute('aria-pressed',s.done);prog();saveCur();if(s.done&&!cur.finished){const next=r.closest('.ex').querySelector('.ok[aria-pressed=false]')||(s.reps!==''?app.querySelector('.current .ok[aria-pressed=false]'):null);next?.closest('[data-s]').scrollIntoView({block:'nearest'})}}
  else if(a==='more'||a==='less'){if(a==='less'&&touched({sets:e.sets.slice(-1)})&&!confirm('Remover a última série e os valores anotados?'))return;e.customSets=true;openEx.set(exKey(e),true);if(a==='more'){const z=e.sets[e.sets.length-1];e.sets.push({kg:z?.kg??'',reps:'',done:false})}else e.sets.pop();
    const c=b.closest('[data-e]');c.outerHTML=card(e,i);app.querySelector(`[data-e="${i}"] [data-a="${a}"]`)?.focus();prog();saveCur()}
  else if(a==='finish')finish();
  else if(a==='cancel')cancel();
  else if(a==='reopen'){cur.finished=false;saveCur();render()}
  else if(a==='new')editEx(null);
  else if(a==='edit')editEx(+b.closest('[data-p]').dataset.p);
  else if(a==='up'||a==='down'){const p=+b.closest('[data-p]').dataset.p,q=p+(a==='up'?-1:1),n=clone(plan[day]);[n.items[p],n.items[q]]=[n.items[q],n.items[p]];plan[day]=n;savePlan(day);render();const f=app.querySelector(`[data-p="${q}"] [data-a="${a}"]`);(f?.disabled?app.querySelector(`[data-p="${q}"] [data-a="edit"]`):f)?.focus()}
  else if(a==='see')see(b.dataset.k);
});
app.addEventListener('input',ev=>{
  const t=ev.target;if(!ready)return;
  if(view==='dieta')return dieta.input(t);
  if(view==='estudo')return;
  if(t.dataset.v){const c=t.value.replace(t.dataset.v==='kg'?/[^\d.,]/g:/\D/g,'');if(c!==t.value)t.value=c;cur.entries[+t.closest('[data-e]').dataset.e].sets[+t.closest('[data-s]').dataset.s][t.dataset.v]=num(c)??'';saveCur()}
  else if(t.dataset.f){if(t.id==='cardio')t.value=t.value.replace(/\D/g,'');cur[t.dataset.f]=t.value;saveCur()}
});
app.addEventListener('change',ev=>{
  const t=ev.target;
  if(view==='dieta')return dieta.change(t);
  if(view==='estudo')return;
  if(t.id==='date')goDate(t.value);
  else if(t.id==='exsel'){exSel=t.value;draw()}else if(t.id==='per'){per=t.value;render()}
});
export const route=()=>{
  const h=location.hash.slice(1);
  view=['treino','ficha','dieta','estudo','evolucao','perfil'].includes(h)?h:'inicio';
  render();scrollTo(0,0)
};
addEventListener('hashchange',route);
addEventListener('DOMContentLoaded',()=>connect().catch(failLocal));
function failLocal(){
  app.textContent='Não foi possível abrir os dados locais. Confira o armazenamento do navegador e abra o projeto pelo Live Preview.';
}
export const setPlan = v => (plan = v);
export const setSess = v => (sess = v);
export const setReady = v => (ready = v);
export const setCur = v => (cur = v);
export const setDay = v => (day = v);
export const setDate = v => (date = v);
export let onRest = () => {};
export const setOnRest = v => (onRest = v);
export const setRestEnd = v => { restEnd = v; onRest(); };
