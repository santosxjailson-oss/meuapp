const $=i=>document.getElementById(i),app=$('app'),dlg=$('dlg');
const D=['Domingo','Segunda','Terça','Quarta','Quinta','Sexta','Sábado'],DS=['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'],ORD=[1,2,3,4,5,6,0];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),clone=o=>JSON.parse(JSON.stringify(o));
const pad=n=>String(n).padStart(2,'0'),iso=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate()),today=()=>iso(new Date()),toD=s=>{const[a,b,c]=String(s).split('-').map(Number);return new Date(a,b-1,c)};
const dm=s=>String(s).slice(8,10)+'/'+String(s).slice(5,7),num=s=>{const n=parseFloat(String(s??'').replace(',','.'));return isFinite(n)?n:null},br=n=>n==null||n===''?'':String(n).replace('.',',');
const uid=()=>Math.random().toString(36).slice(2,10),norm=s=>String(s).trim().toLowerCase();
const touched=e=>(e.sets||[]).some(s=>s.done||s.kg!==''||s.reps!==''),real=s=>s.startedAt||s.duration||s.finished||s.cardio||s.note||(s.entries||[]).some(touched);
let view='treino',day=null,date=null,plan={},sess={},ready=false,cur=null,exSel='',per='90',undoFn=null,toastT=0,restEnd=0;
const CHECK='<svg width="20" height="16" viewBox="0 0 20 16" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M2 8.5 7.5 14 18 2"/></svg>';

/* dados */
const items=d=>plan[d]?.items||[],key=()=>(date||today())+'-'+day;
function pickDay(){const t=new Date().getDay();for(let i=0;i<7;i++)if(items((t+i)%7).length)return(t+i)%7;return t}
function open_(){
  const k=cur&&!date&&cur.day===day&&real(cur)?cur.date+'-'+day:key(),f=sess[k];
  cur=f?clone(f):{date:k.slice(0,10),day,entries:[],cardio:'',effort:'',note:'',finished:false};
  if(cur.finished)return;
  const old=cur.entries||[],ids=new Set();
  cur.entries=items(day).map(p=>{ids.add(p.id);const o=old.find(e=>(e.original||e.id)===p.id);if(o?.original)return o;const m={group:muscle(p),id:p.id,name:p.name,reps:p.reps,rest:p.rest,alt:!!p.alt,tip:p.tip||''};
    return o&&(touched(o)||o.customSets)?{...m,customSets:o.customSets,sets:o.sets}:{...m,sets:Array.from({length:p.sets},()=>({kg:'',reps:'',done:false}))}}).concat(old.filter(e=>!ids.has(e.original||e.id)&&(e.original||touched(e))));
}
const saveCur=()=>{const k=cur.date+'-'+cur.day;put('sessions/'+k,cur);sess[k]=clone(cur)};
const sorted=()=>memo.sorted??=Object.values(sess).filter(real).sort((a,b)=>b.date<a.date?-1:b.date>a.date?1:(b.updatedAt||0)-(a.updatedAt||0));
function last(e){for(const s of sorted())if(s.date<cur.date){const x=s.entries.find(y=>(sameEx(y,e))&&y.sets.some(z=>z.done));if(x)return{date:s.date,sets:x.sets.filter(z=>z.done)}}}
const sec=e=>/\d\s*s\b/.test(e.reps||''),top_=e=>{const m=String(e.reps||'').match(/\d+/g);return m?+m[m.length-1]:null};

/* telas */
const days=(list)=>`<div class="days" role="group" aria-label="Dia da semana">${list.map(d=>`<button data-day="${d}" aria-pressed="${d===day}" aria-label="${D[d]}">${DS[d]}</button>`).join('')}</div>`;
const shell=(title,right,under,body)=>`<div class="top"><div class="in"><div class="head"><h1>${title}</h1>${right}</div>${under}</div></div><div class="body"><div class="in">${body}</div></div>`;
const frac=()=>{let a=0,b=0;cur.entries.forEach(e=>e.sets.forEach(s=>{b++;s.done&&a++}));return b?a/b*100:0};
function render(){
  document.querySelectorAll('#nav a').forEach(a=>a.hash==='#'+view?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
  if(!ready)return;
  if(day==null)day=pickDay();
  app.innerHTML=({inicio,treino,ficha,evolucao,perfil,dieta:dieta.view})[view]();
  if(view==='evolucao')draw();
  if(view==='treino')highlight();else wake();
}
function treino(){
  const on=ORD.filter(d=>items(d).length);
  if(!on.length&&!real(sess[key()]||{}))return shell('Treino','','',`<div class="card empty"><h2>Sua ficha está vazia</h2><p>Monte os dias de treino para começar a registrar.</p><a class="btn main" href="#ficha">Montar ficha</a></div>`);
  if(!on.includes(day)&&!sess[key()])day=pickDay();
  open_();
  return shell(D[day],`<label>Data<input type="date" id="date" value="${esc(cur.date)}" max="${today()}"></label>`,days(on)+`<div class="prog" role="progressbar" aria-label="Séries feitas" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(frac())}"><i id="prog" style="width:${frac()}%"></i></div>`,
  `${sessionBar()}<div class="grid">${cur.entries.map(card).join('')}</div>
  <section class="card end"><h2>Fechamento</h2><div class="two"><label>Cardio (min)<input id="cardio" data-f="cardio" inputmode="numeric" maxlength="3" value="${esc(cur.cardio)}"></label><label>Esforço<select id="effort" data-f="effort"><option value="">Escolher</option>${[1,2,3,4,5,6,7,8,9,10].map(n=>`<option ${String(cur.effort)===String(n)?'selected':''}>${n}</option>`).join('')}</select></label></div>
  <label>Observações<textarea id="note" data-f="note" maxlength="1000" placeholder="Desconforto, energia, ajustes">${esc(cur.note)}</textarea></label>
  <div class="row">${cur.finished?'<strong>Treino concluído</strong><button class="btn" data-a="reopen">Reabrir</button>':'<button class="btn main" data-a="finish">Concluir treino</button>'}</div></section>`);
}
function card(e,i){
  const l=last(e),t=top_(e),up=l&&!sec(e)&&t&&l.sets.some(s=>num(s.kg))&&l.sets.length>=e.sets.length&&l.sets.every(s=>num(s.reps)>=t),pair=e.alt?cur.entries.filter(x=>x.alt&&x!==e).map(x=>x.name):[];
  return `<article class="card ex" data-e="${i}"><div><h3><button class="toggle" data-a="toggle">${esc(e.name)}</button></h3><p class="mute">${esc(/\/lado/.test(e.reps)?e.reps.replace('/lado','')+(sec(e)?'':' reps')+' por lado':e.reps+(sec(e)?'':' reps'))}, pausa de ${esc(e.rest)} s${pair.length?'. Alternar com '+esc(pair.join(' e ').toLowerCase()):''}</p>${e.tip?`<p class="mute tip">${esc(e.tip)}</p>`:''}</div><div class="exbody">
  ${l?`<p class="mute">Última vez, ${dm(l.date)}: ${esc(l.sets.map(s=>(num(s.kg)?br(s.kg)+' kg × ':'')+(br(s.reps)||'feita')).join(', '))}</p>`:''}${up?'<p class="hint">Você atingiu o topo da faixa. Aumente a carga.</p>':''}
  <div><div class="set lab" aria-hidden="true"><span></span><span>kg</span><span>${sec(e)?'segundos':'reps'}</span><span></span></div>${e.sets.map((s,j)=>{const p=l&&(l.sets[j]||l.sets[l.sets.length-1]);
    return `<div class="set" data-s="${j}"><span class="mute">${j+1}</span><input id="k${i}-${j}" data-v="kg" inputmode="decimal" maxlength="6" autocomplete="off" aria-label="${esc(e.name)}, série ${j+1}, carga em kg" value="${esc(br(s.kg))}" placeholder="${esc(br(p?.kg))}"><input id="r${i}-${j}" data-v="reps" inputmode="numeric" maxlength="4" autocomplete="off" aria-label="${esc(e.name)}, série ${j+1}, ${sec(e)?'segundos':'repetições'}" value="${esc(br(s.reps))}" placeholder="${esc(br(p?.reps))}"><button class="ok" data-a="done" aria-pressed="${!!s.done}" aria-label="${esc(e.name)}, série ${j+1} feita">${CHECK}</button></div>`}).join('')}</div>
  <div class="row"><button class="link" data-a="more">Adicionar série</button><button class="link" data-a="less" ${e.sets.length<2?'disabled':''}>Remover última</button><button class="link" data-a="swap">Trocar exercício</button></div></div></article>`;
}
function ficha(){
  const L=items(day);
  return shell('Fichas','',days(ORD),`<div class="sec m-0"><div class="head"><h2>${D[day]}</h2><button class="btn main" data-a="new">Adicionar exercício</button></div>${L.length?`<div class="card list">${L.map((p,i)=>`<div data-p="${i}"><span class="t"><strong>${esc(p.name)}</strong><span class="mute">${esc(p.sets)} × ${esc(p.reps)}, pausa de ${esc(p.rest)} s${p.alt?', alternado':''}</span></span><button class="mv" data-a="up" aria-label="Subir ${esc(p.name)}" ${i?'':'disabled'}>↑</button><button class="mv" data-a="down" aria-label="Descer ${esc(p.name)}" ${i<L.length-1?'':'disabled'}>↓</button><button class="link" data-a="edit" aria-label="Editar ${esc(p.name)}">Editar</button></div>`).join('')}</div>`:'<div class="card empty">Dia de descanso. Adicione um exercício para treinar neste dia.</div>'}</div>`);
}
const names=()=>{const m=new Map;sorted().forEach(s=>s.entries.forEach(e=>e.sets.some(x=>x.done)&&!m.has(norm(titleOf(e)))&&m.set(norm(titleOf(e)),titleOf(e))));return[...m.values()].sort((a,b)=>a.localeCompare(b,'pt'))};
function evolucao(){
  const S=sorted(),N=names();
  if(!S.length)return shell('Evolução','','',`<div class="card empty"><h2>Nenhum treino registrado</h2><p>Marque a primeira série e a evolução das cargas aparece aqui.</p><a class="btn main" href="#treino">Ir para o treino</a></div>`);
  if(!N.some(n=>n===exSel))exSel=N[0]||'';
  return shell('Evolução','','',`${`<section class="card end m-0"><div class="two"><label>Exercício<select id="exsel">${N.map(n=>`<option ${n===exSel?'selected':''}>${esc(n)}</option>`).join('')}</select></label><label>Período<select id="per">${[['7','7 dias'],['30','30 dias'],['90','90 dias'],['365','12 meses'],['0','Tudo']].map(([v,t])=>`<option value="${v}" ${v===per?'selected':''}>${t}</option>`).join('')}</select></label></div><h3 id="ctitle"></h3><svg id="chart" role="img" aria-labelledby="ctitle"></svg><p class="mute" id="comparison"></p></section>`}${analytics()}<section class="sec"><h2>Calendário de frequência</h2><div id="month" class="card end">${calendar()}</div></section>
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
function toast(t,fn){$('msg').textContent=t;undoFn=fn||null;$('undo').hidden=!fn;$('toast').hidden=false;clearTimeout(toastT);toastT=setTimeout(()=>$('toast').hidden=true,7000)}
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
const startClock=()=>{clockId||=setInterval(step,250)};
const rest=n=>{if(!(n>0))return;enableSound();alerted=false;restEnd=Date.now()+n*1000;$('rest').hidden=false;tick();startClock()};
$('rest').onclick=e=>{const t=e.target.dataset.t;if(t==null)return;if(t==='0'){restEnd=0;$('rest').hidden=true}else{alerted=false;restEnd=Math.max(Date.now(),Math.max(Date.now(),restEnd)+t*1000);tick()}};

/* módulo de dieta */
const dieta=criarDieta({esc,num,br,clone,uid,put,toast,dlg,shell,today,dm,iso,toD,render,check:CHECK});

/* ações */
const savePlan=d=>put('plan/'+d,plan[d]);
function editEx(i){
  const p=i==null?{name:'',sets:3,reps:'8–12',rest:75,alt:false,tip:''}:items(day)[i],d=day;
  dlg.innerHTML=`<form method="dialog" id="exf"><h2>${i==null?'Novo exercício':'Editar exercício'}</h2><label>Nome<input id="fn" required maxlength="80" autocomplete="off" value="${esc(p.name)}"></label><div class="two"><label>Séries<input id="fs" type="number" min="1" max="12" required value="${esc(p.sets)}"></label><label>Pausa (s)<input id="fp" type="number" min="0" max="600" required value="${esc(p.rest)}"></label></div><label>Repetições ou tempo<input id="fr" required maxlength="24" value="${esc(p.reps)}" placeholder="8–12 ou 30–45 s"></label><label>Grupo muscular<select id="fg"><option value="">Automático</option>${groups.map(g=>`<option ${p.group===g?"selected":""}>${g}</option>`).join("")}</select></label><label>Orientação<input id="ft" maxlength="160" value="${esc(p.tip)}"></label><label class="chk"><input type="checkbox" id="fa" ${p.alt?'checked':''}>Alternar com outro exercício marcado</label><div class="row"><button class="btn main" type="submit">Salvar</button><button class="btn" type="button" data-x>Cancelar</button>${i==null?'':'<button class="btn red" type="button" id="del">Excluir</button>'}</div></form>`;
  $('exf').onsubmit=e=>{e.preventDefault();const n=$('fn').value.trim();if(!n)return;const v={id:p.id||uid(),name:n,group:$('fg').value,sets:+$('fs').value,reps:$('fr').value.trim(),rest:+$('fp').value,alt:$('fa').checked,tip:$('ft').value.trim()};
    const q=clone(plan[d]||{items:[]});const at=p.id?q.items.findIndex(x=>x.id===p.id):-1;at<0?q.items.push(v):q.items[at]=v;plan[d]=q;savePlan(d);dlg.close();render()};
  const del=$('del');if(del)del.onclick=()=>{const old=clone(plan[d]);plan[d]={...clone(plan[d]),items:items(d).filter(x=>x.id!==p.id)};savePlan(d);dlg.close();render();toast('Exercício excluído',()=>{plan[d]=old;savePlan(d);render()})};
  dlg.showModal();
}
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
  if(b.dataset.day){day=+b.dataset.day;if(view==='treino')cur=null;render();app.querySelector(`[data-day="${day}"]`)?.focus();return}
  const a=b.dataset.a,i=+(b.closest('[data-e]')?.dataset.e??-1),e=cur?.entries?.[i];
  if(a==='launch')launch(b.dataset.k);
  else if(a==='backup')backup();
  else if(a==='start'){
    if(cur.startedAt){cur.duration=elapsed(cur);cur.startedAt=null;saveCur()}else begin();
    render();
  }
  else if(a==='next'){const c=app.querySelector('.current');if(c){openEx.delete(exKey(cur.entries[+c.dataset.e]));highlight();c.scrollIntoView({block:'start'})}}
  else if(a==='swap')substitute(e);
  else if(a==='toggle'){const c=b.closest('.ex'),v=!c.classList.contains('open');v===c.classList.contains('current')?openEx.delete(exKey(e)):openEx.set(exKey(e),v);highlight()}
  else if(a==='prevMonth'||a==='nextMonth'){monthOffset+=a==='nextMonth'?1:-1;$('month').innerHTML=calendar()}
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
    if(s.done){if(!cur.startedAt&&!cur.duration&&cur.date===today()) {begin();app.querySelector('[data-a=start]').textContent='Pausar'}for(const f of r.querySelectorAll('input'))if(!f.value&&f.placeholder){f.value=f.placeholder;s[f.dataset.v]=num(f.placeholder)??''}if(!cur.finished)rest(+e.rest);if(s.reps==='')openEx.set(exKey(e),true)}
    b.setAttribute('aria-pressed',s.done);prog();saveCur()}
  else if(a==='more'||a==='less'){if(a==='less'&&touched({sets:e.sets.slice(-1)})&&!confirm('Remover a última série e os valores anotados?'))return;e.customSets=true;openEx.set(exKey(e),true);if(a==='more'){const z=e.sets[e.sets.length-1];e.sets.push({kg:z?.kg??'',reps:'',done:false})}else e.sets.pop();
    const c=b.closest('[data-e]');c.outerHTML=card(e,i);app.querySelector(`[data-e="${i}"] [data-a="${a}"]`)?.focus();prog();saveCur()}
  else if(a==='finish')finish();
  else if(a==='reopen'){cur.finished=false;saveCur();render()}
  else if(a==='new')editEx(null);
  else if(a==='edit')editEx(+b.closest('[data-p]').dataset.p);
  else if(a==='up'||a==='down'){const p=+b.closest('[data-p]').dataset.p,q=p+(a==='up'?-1:1),n=clone(plan[day]);[n.items[p],n.items[q]]=[n.items[q],n.items[p]];plan[day]=n;savePlan(day);render();const f=app.querySelector(`[data-p="${q}"] [data-a="${a}"]`);(f?.disabled?app.querySelector(`[data-p="${q}"] [data-a="edit"]`):f)?.focus()}
  else if(a==='see')see(b.dataset.k);
});
app.addEventListener('input',ev=>{
  const t=ev.target;if(!ready)return;
  if(view==='dieta')return dieta.input(t);
  if(t.dataset.v){const c=t.value.replace(t.dataset.v==='kg'?/[^\d.,]/g:/\D/g,'');if(c!==t.value)t.value=c;cur.entries[+t.closest('[data-e]').dataset.e].sets[+t.closest('[data-s]').dataset.s][t.dataset.v]=num(c)??'';saveCur()}
  else if(t.dataset.f){if(t.id==='cardio')t.value=t.value.replace(/\D/g,'');cur[t.dataset.f]=t.value;saveCur()}
});
app.addEventListener('change',ev=>{
  const t=ev.target;
  if(view==='dieta')return dieta.change(t);
  if(t.id==='date'&&t.value&&t.value<=today()){date=t.value===today()?null:t.value;day=toD(t.value).getDay();if(!items(day).length&&!sess[t.value+'-'+day])day=cur.day;cur=null;render()}
  else if(t.id==='exsel'){exSel=t.value;draw()}else if(t.id==='per'){per=t.value;render()}
});
const route=()=>{
  const h=location.hash.slice(1);
  view=['treino','ficha','dieta','evolucao','perfil'].includes(h)?h:'inicio';
  render();scrollTo(0,0)
};
addEventListener('hashchange',route);
addEventListener('DOMContentLoaded',()=>connect().catch(failLocal));
function failLocal(){
  app.textContent='Não foi possível abrir os dados locais. Confira o armazenamento do navegador e abra o projeto pelo Live Preview.';
}
