import './ai.js'; // ordem de execução: não remova
import { ICON } from './icones.js';
/* Módulo Estudo: ciclo com peso, resumo e questões gerados pela IA, revisão em 1, 7 e 30 dias
   caderno de questões e bancas. Coleção `study`: plan, pos, bancas, guia-<banca>, sum-<tópico>,
   q-<id>, c-<id> (flashcards) e log-<data>-<id>.
   Só grava quando a pessoa age; o que a IA devolve passa por question() ou clean() e por esc(). */
import { $, app, clone, dlg, esc, fold, render, shell, toast, today, iso, uid, view } from './app.js';
import { flush, put, study } from './storage.js';
import { metrics } from './dashboard.js';
import { aiAsk, aiButton, aiConfig, aiTo, clean, list as list_, obj, str, int } from './ai.js';
import { BASE, answer, needsReview, question, queue, parseBancas, score, advance, progress, mergeBank, newCard, parseCards } from './ciclo.js';

export const studyPlan=()=>study.plan||BASE;
const save=(id,data)=>{if(data)study[id]=data;else delete study[id];put('study/'+id,data)};
export function replaceStudyPlan(next){
  const old=study.plan&&clone(study.plan);save('plan',next);
  return()=>save('plan',old||null);
}
const all=prefix=>Object.entries(study).filter(([id])=>id.startsWith(prefix)).map(([id,v])=>({id,...v}));
const logs=()=>all('log-');
const subjectOf=topic=>studyPlan().subjects.find(s=>s.topics.some(t=>t.id===topic));
const topicName=id=>subjectOf(id)?.topics.find(t=>t.id===id)?.name||'Tópico fora do plano';
const questions=()=>all('q-').filter(q=>!q.bad);
const due=()=>questions().filter(q=>q.due&&q.due<=today()).sort((a,b)=>a.due<b.due?-1:1);
const bancas=()=>study.bancas?.list||[];
const selected=()=>bancas().find(b=>b.id===study.bancas?.sel)?.id||'';
const bancaName=id=>bancas().find(b=>b.id===id)?.name||id||'Sem banca';
const ofBanca=(q,banca)=>!banca||q.banca===banca;
const fresh=(topic,banca)=>questions().filter(q=>q.topic===topic&&!q.n&&ofBanca(q,banca));
const qkey=()=>'q-'+s.topic+'-'+(s.banca||'');

function nextBlock(){
  const q=queue(studyPlan().subjects);
  if(!q.length)return null;
  return pick(q[(study.pos?.n||0)%q.length]);
}
function pick(subject){
  const done=logs().filter(l=>l.done);
  const of=t=>done.filter(l=>l.topic===t.id),weak=subject.topics.find(t=>needsReview(of(t)));
  return{subject,weak:!!weak,topic:weak||subject.topics.reduce((a,b)=>of(b).length<of(a).length?b:a)};
}

/* sessão: fica na memória, para a sincronização poder redesenhar a tela no meio dela */
// shortcut: fechar a aba perde a tela da sessão (o tempo já fica gravado); persistir se incomodar.
let s=null;
const elapsed=()=>Math.min(10800,Math.round((s.ms+(s.since?Date.now()-s.since:0))/1000));
function begin(mode,extra){s={mode,screen:'quiz',ms:0,since:Date.now(),log:'log-'+today()+'-'+uid(),date:today(),ids:[],i:0,size:10,pick:{},chosen:{},...extra}}
function saveLog(done=study[s?.log]?.done){
  if(!s)return;
  const answered=Object.entries(s.chosen).filter(([id])=>study[id]&&!study[id].bad);
  const secs=elapsed();
  if(secs<60&&!answered.length&&!done&&!study[s.log])return;
  save(s.log,{date:s.date,at:study[s.log]?.at||Date.now(),topic:s.topic||'',secs,total:answered.length,right:answered.filter(([id,c])=>study[id].answer===c).length,done:!!done});
}
const leave=()=>{if(s&&s.screen!=='end')saveLog();s=null};
function stopClock(){if(s?.since){s.ms+=Date.now()-s.since;s.since=0}}
function resumeClock(){if(s&&!s.since&&s.screen!=='end'){s.since=Date.now();s.auto=false}}
// Sair da aba Estudo ou ocultar a página pausa; voltar retoma só o que foi pausado assim.
function presence(){
  if(!s||s.screen==='end')return;
  if(document.hidden||location.hash!=='#estudo'){
    if(s.since){stopClock();s.auto=true}
    saveLog();flush();
  }else if(s.auto){resumeClock();redraw()}
}
addEventListener('hashchange',presence);
addEventListener('pagehide',()=>{if(s&&s.screen!=='end'){stopClock();s.auto=true;saveLog();flush()}});
document.addEventListener('visibilitychange',presence);

/* IA */
const running=new Map(),errors=new Map();
// Resumos base (resumos.json): só leitura, nunca vão para mt-db; o resumo salvo pela pessoa vale mais.
let base={};
fetch(new URL('./resumos.json',import.meta.url)).then(r=>r.ok?r.json():{}).then(d=>{base=d;redraw()}).catch(()=>{});
let stale=false;
function redraw(){
  if(dlg.open)stale=true;
  else if(view==='estudo')render();
}
dlg.addEventListener('close',()=>{if(stale){stale=false;redraw()}});
function once(key,fn){
  if(running.has(key))return;
  errors.delete(key);
  running.set(key,fn().catch(e=>errors.set(key,e.message)).finally(()=>{running.delete(key);redraw()}));
}
const context=topic=>({concurso:studyPlan().concurso||'não informado',materia:subjectOf(topic)?.name,topico:topicName(topic)});
const textList=(v,max)=>(Array.isArray(v)?v:[]).slice(0,max).map(x=>clean(x,600)).filter(Boolean);
function makeSummary(topic){
  once('sum-'+topic,async()=>{
    const out=await aiAsk('resumo',obj({what:str,rules:list_(str),examples:list_(str),traps:list_(str)}),
      'Você prepara um resumo de estudo para concurso público, em português do Brasil. what explica o tópico em poucas frases; rules são as regras principais; examples são exemplos curtos; traps são as pegadinhas comuns de prova. Em tópico de Inglês, explique em português com exemplos em inglês. Não invente lei, artigo nem jurisprudência: na dúvida, omita. Sem HTML nem markdown.',context(topic));
    const sum={what:clean(out.what,1500),rules:textList(out.rules,10),examples:textList(out.examples,8),traps:textList(out.traps,8)};
    if(!sum.what)throw Error('A IA devolveu um resumo vazio. Tente de novo.');
    save('sum-'+topic,sum);
  });
}
function makeQuestions(topic){
  // Só o que falta para o bloco, para não sobrar questão feita antes dos erros.
  const banca=s.banca||'',n=s.size-fresh(topic,banca).length;
  if(n<=0)return;
  const erros=questions().filter(q=>q.topic===topic&&q.last===false&&ofBanca(q,banca)).slice(-10).map(q=>q.stem.slice(0,200));
  once(qkey(),async()=>{
    const out=await aiAsk('questoes',obj({questions:list_(obj({stem:str,options:list_(str),why:str,answer:int}))}),
      'Crie '+n+' questões inéditas de concurso público sobre o tópico, em português do Brasil (nos tópicos de Inglês, textos e alternativas em inglês). Siga o estilo e o formato da banca (ex.: Cebraspe usa Certo/Errado); se vier o campo banca, ele prevalece sobre a citada no concurso. Use 4 ou 5 alternativas sem letra na frente, ou as duas "Certo" e "Errado" se a banca for assim. why explica por que a correta está certa e as outras erradas, sem citar letras nem posições. answer é o índice da correta, começando em 0. Não atribua a questão a prova real nem invente lei ou artigo. Não repita os enunciados de jaExistem. Se vier erros (questões que a pessoa errou), concentre as novas nas mesmas regras e pegadinhas.',
      {...context(topic),...(banca?{banca:bancaName(banca)}:{}),jaExistem:all('q-').filter(q=>q.topic===topic).slice(-30).map(q=>q.stem.slice(0,120)),erros});
    const good=(out.questions||[]).slice(0,n).map(x=>question(x)).filter(Boolean);
    if(!good.length)throw Error('A IA não devolveu questões válidas. Tente de novo.');
    good.forEach(q=>save('q-'+uid(),{topic,...(banca?{banca}:{}),...q}));
  });
}

/* bancas: a pessoa confirma a lista; a IA só sugere e orienta */
function bancasDialog(){
  const list=bancas(),line=b=>b.name+(b.cargos?': '+b.cargos:'');
  dlg.innerHTML=`<form class="stk" id="bancaf"><h2>Bancas dos meus cargos</h2>${aiConfig().key?`<label>Cargos que você almeja<input id="bcargos" maxlength="300" value="${esc([...new Set(list.map(b=>b.cargos).filter(Boolean))].join(', ').slice(0,300))}"></label><button class="btn" type="button" id="bsug">Sugerir bancas com IA</button><p class="mute">Os cargos vão ${esc(aiTo())}. A sugestão pode errar: confira no edital.</p>`:needKey()}<label>Uma banca por linha (Nome: cargos)<textarea id="blist" rows="6" maxlength="1500">${esc(list.map(line).join('\n'))}</textarea></label><p role="status" id="bwait"></p><p role="alert" id="berr"></p><div class="row"><button class="btn main">Salvar</button><button class="btn" type="button" data-x>Cancelar</button></div></form>`;
  const form=$('bancaf');
  if($('bsug'))$('bsug').onclick=async()=>{
    const cargos=$('bcargos').value.trim(),button=$('bsug');
    if(!cargos)return $('bcargos').focus();
    button.disabled=true;$('berr').textContent='';$('bwait').textContent='Gerando…';
    try{
      const out=await aiAsk('bancas',obj({bancas:list_(obj({name:str,cargos:str}))}),
        'Indique, em português do Brasil, até 5 bancas que mais organizam concursos para os cargos informados. name é o nome curto da banca; cargos são os cargos informados que ela costuma organizar. Não invente banca.',{cargos,concurso:studyPlan().concurso||''});
      if($('bancaf')!==form)return;
      const found=(out.bancas||[]).map(b=>line({name:clean(b.name,40).replace(/:/g,''),cargos:clean(b.cargos,200)}));
      $('blist').value=parseBancas([$('blist').value,...found].join('\n')).map(line).join('\n');
    }catch(e){if($('bancaf')===form)$('berr').textContent=e.message}
    button.disabled=false;if($('bancaf')===form)$('bwait').textContent='';
  };
  if($('bcargos'))$('bcargos').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();$('bsug').click()}};
  form.onsubmit=e=>{e.preventDefault();save('bancas',{list:parseBancas($('blist').value),sel:study.bancas?.sel||''});dlg.close();render()};
  dlg.showModal();
}
function makeGuide(banca){
  once('guia-'+banca,async()=>{
    const mine=questions().filter(q=>q.banca===banca);
    const materias=studyPlan().subjects.map(sub=>({materia:sub.name,...score(mine.filter(q=>sub.topics.some(t=>t.id===q.topic)))})).filter(m=>m.total);
    const erros=mine.filter(q=>q.last===false).slice(-15).map(q=>({topico:topicName(q.topic),enunciado:q.stem.slice(0,200)}));
    const out=await aiAsk('orientacoes',obj({style:str,tips:list_(str)}),
      'Você orienta quem estuda para concurso, em português do Brasil, sem HTML nem markdown. style descreve como a banca costuma cobrar (formato, pegadinhas, correção). tips são até 6 orientações práticas para esta pessoa nesta banca, com base no acerto por matéria e nos erros; sem respostas ainda, oriente pelo estilo da banca. Na dúvida sobre a banca, diga.',
      {banca:bancaName(banca),concurso:studyPlan().concurso||'não informado',materias,erros});
    const guide={style:clean(out.style,1500),tips:textList(out.tips,6),date:today()};
    if(!guide.style)throw Error('A IA devolveu uma orientação vazia. Tente de novo.');
    save('guia-'+banca,guide);
  });
}
function bancaSection(Q){
  const ids=[...new Set([...bancas().map(b=>b.id),...Q.map(q=>q.banca||'')])];
  const rate=r=>r.total?r.right+' de '+r.total+' · '+pct(r.right,r.total):'Sem respostas';
  const block=id=>{
    const mine=Q.filter(q=>(q.banca||'')===id),guide=study['guia-'+id],key='guia-'+id;
    const subs=studyPlan().subjects.map(sub=>[sub.name,score(mine.filter(q=>sub.topics.some(t=>t.id===q.topic)))]).filter(([,r])=>r.total);
    const cargos=bancas().find(b=>b.id===id)?.cargos;
    const action=running.has(key)?'<p class="mute" role="status">Gerando orientações…</p>':(errors.has(key)?`<p role="alert">${esc(errors.get(key))}</p>`:'')+(id&&aiConfig().key?`<button class="btn" data-st="guide" data-id="${esc(id)}">${guide?'Atualizar orientações':'Orientações com IA'}</button>`:'');
    return`<div class="divided study"><p><strong>${esc(bancaName(id))}</strong>${cargos?` <span class="mute">${esc(cargos)}</span>`:''}<br><span class="mute">${rate(score(mine))}</span>${subs.map(([name,r])=>`<br><span class="mute">${esc(name)}: ${rate(r)}</span>`).join('')}</p>${guide?`<p>${esc(guide.style)}</p><ul>${guide.tips.map(t=>`<li>${esc(t)}</li>`).join('')}</ul><p class="mute">Gerado por IA em ${esc(guide.date.split('-').reverse().join('/'))}. Confira no edital.</p>`:''}${action}</div>`;
  };
  return fold('bancas','Bancas e desempenho',`<span class="mute">${bancas().length||''}</span>`,`${ids.map(block).join('')}<button class="btn" data-st="bancas">${bancas().length?'Editar bancas':'Incluir bancas'}</button>`);
}

/* banco de questões de provas reais, lido de um arquivo da pessoa */
function importBank(file){
  file.text().then(text=>{
    const out=mergeBank(studyPlan(),JSON.parse(text),study);
    if(!out.questions.length&&!out.plan)return toast(out.skipped?'Nenhuma questão válida no arquivo':'Essas questões já estão no caderno');
    const before=[['plan',study.plan],['bancas',study.bancas],...out.questions.map(q=>[q.id,study[q.id]])].map(([id,v])=>[id,v&&clone(v)]);
    if(out.plan)save('plan',out.plan);
    const list=[...bancas(),...out.bancas.filter(b=>!bancas().some(x=>x.id===b.id))];
    save('bancas',{...study.bancas,list});
    out.questions.forEach(q=>save(q.id,q.data));
    redraw();
    toast(out.added+' questões importadas'+(out.plan?' · plano atualizado':'')+(out.skipped?' · '+out.skipped+' ignoradas':''),()=>{before.forEach(([id,v])=>save(id,v));redraw()});
  }).catch(()=>toast('Não consegui ler o arquivo de questões'));
}

/* perguntar e explicar de outro jeito */
// A conversa de cada tópico (ou questão) fica na memória até "Fechar"; Esc ou toque fora só escondem.
const chats=new Map();
// Com `quiz` (questão já corrigida) a conversa é com o tutor e leva a questão junto.
function askDialog(topic,preset,quiz){
  const key=quiz?'q:'+quiz.id:topic;
  if(!chats.has(key))chats.set(key,[]);
  const chat=chats.get(key),busy=()=>chat.some(x=>x.a===null);
  const questao=quiz&&{enunciado:quiz.q.stem,alternativas:quiz.q.options,correta:quiz.q.options[quiz.q.answer],marcada:quiz.q.options[quiz.chosen]||'Não sei',explicacao:quiz.q.why};
  dlg.innerHTML=`<form class="stk" id="askf" data-chat="${esc(key)}"><h2>${quiz?'Tutor':'Tirar dúvida'}</h2><p class="mute">${quiz?'A questão, sua resposta e a conversa':'O tópico e a conversa'} vão ${esc(aiTo())}. A resposta pode ter erros. A conversa fica aqui até você tocar em Fechar.</p><div id="askout" role="log" aria-label="Conversa" tabindex="0"></div><label>Sua dúvida<textarea id="askq" rows="3" maxlength="600" required></textarea></label><div class="row"><button class="btn main" id="askgo">Enviar</button><button class="btn" type="button" data-x id="askclose">Fechar</button></div></form>`;
  const paint=()=>{
    // A resposta pode chegar com outro diálogo, ou outra conversa, na tela.
    if($('askf')?.dataset.chat!==key)return;
    $('askout').innerHTML=chat.map(x=>`<div class="divided"><p><strong>${esc(x.q)}</strong></p><p class="pre">${x.a===null?'Gerando…':esc(x.a)}</p></div>`).join('');
    $('askgo').disabled=busy();
    $('askout').lastElementChild?.scrollIntoView({block:'start'});
  };
  const send=async(shown,doubt)=>{
    const conversa=chat.filter(x=>x.ok).slice(-6).map(x=>({pergunta:x.q,resposta:x.a}));
    const turn={q:shown,a:null};chat.push(turn);paint();
    try{turn.a=clean((await aiAsk('explicar',obj({answer:str}),'Você é o tutor de quem estuda para concurso. Responda em português do Brasil, de forma curta e clara, sem markdown. conversa é o que já foi perguntado e respondido. Se vier uma questão, explique a partir dela e da alternativa marcada; se o gabarito parecer errado, diga. Se não tiver certeza, diga.',{...context(topic),...(quiz?{questao}:{}),conversa,pedido:doubt})).answer,3000);turn.ok=true}
    catch(e){turn.a=e.message}
    paint();
  };
  $('askclose').onclick=()=>chats.delete(key);
  $('askf').onsubmit=e=>{e.preventDefault();const q=$('askq').value.trim();if(q&&!busy()){$('askq').value='';send(q,q)}};
  dlg.showModal();paint();
  if(preset&&!busy())send('Explicar de outro jeito',preset);
}

/* flashcards: registros c-<id>, com a mesma agenda das questões; não geram log nem contam tempo */
const KINDS={lei:'Lei seca',prazo:'Prazo',excecao:'Exceção'};
const cards=()=>all('c-');
const dueCards=()=>cards().filter(c=>c.due&&c.due<=today()).sort((a,b)=>a.due<b.due?-1:1);
let rc=null; // revisão em andamento: { ids, i, show }
const topicSelect=current=>`<label>Tópico<select name="topic">${current&&!subjectOf(current)?`<option value="${esc(current)}" selected>${esc(topicName(current))}</option>`:''}${studyPlan().subjects.map(sub=>`<optgroup label="${esc(sub.name)}">${sub.topics.map(t=>`<option value="${esc(t.id)}"${t.id===current?' selected':''}>${esc(t.name)}</option>`).join('')}</optgroup>`).join('')}</select></label>`;
const kindSelect=current=>`<label>Tipo<select name="type">${Object.entries(KINDS).map(([id,name])=>`<option value="${id}"${id===current?' selected':''}>${name}</option>`).join('')}</select></label>`;
const formEnd=label=>`<p role="alert"></p><div class="row"><button class="btn main">${label}</button><button class="btn" type="button" data-x>Cancelar</button></div>`;
function cardDialog(){
  dlg.innerHTML=`<form class="stk" id="cardf"><h2>Novo cartão</h2>${topicSelect()}${kindSelect()}<label>Frente<textarea name="front" rows="3" maxlength="500" required></textarea></label><label>Verso (inclua a fonte, como o artigo)<textarea name="back" rows="4" maxlength="1500" required></textarea></label>${formEnd('Salvar')}</form>`;
  const form=$('cardf');
  form.onsubmit=ev=>{
    ev.preventDefault();
    const data=Object.fromEntries(new FormData(form));
    data.front=data.front.trim();data.back=data.back.trim();
    if(!data.topic||!data.front||!data.back){form.querySelector('[role=alert]').textContent='Preencha o tópico, a frente e o verso.';return}
    save('c-'+uid(),newCard(data,today()));
    dlg.close();render();
  };
  dlg.showModal();
}
function cardImport(){
  dlg.innerHTML=`<form class="stk" id="cimpf"><h2>Importar cartões</h2><p class="mute">Arquivo de texto com um cartão por linha: frente, tabulação ou ponto e vírgula, e verso.</p>${topicSelect()}${kindSelect()}<label>Arquivo<input type="file" name="file" accept=".txt,.tsv,.csv,text/plain" required></label>${formEnd('Importar')}</form>`;
  const form=$('cimpf');
  form.onsubmit=async ev=>{
    ev.preventDefault();
    const{topic,type,file}=Object.fromEntries(new FormData(form)),button=form.querySelector('.main'),alert=form.querySelector('[role=alert]');
    button.disabled=true;
    let out;
    try{
      // O Excel em português salva CSV em Windows-1252; ler como UTF-8 estragaria os acentos.
      const bytes=await file.arrayBuffer();
      let text;
      try{text=new TextDecoder('utf-8',{fatal:true}).decode(bytes)}catch{text=new TextDecoder('windows-1252').decode(bytes)}
      out=parseCards(text,cards().filter(c=>c.topic===topic).map(c=>c.front))}
    catch{alert.textContent='Não consegui ler o arquivo.';button.disabled=false;return}
    if($('cimpf')!==form||!dlg.open)return;
    const{repeated,skipped}=out,note=(repeated?' · '+repeated+(repeated>1?' repetidos':' repetido'):'')+(skipped?' · '+skipped+(skipped>1?' recusados':' recusado'):'');
    if(!out.cards.length){alert.textContent='Nenhum cartão novo no arquivo'+note+'.';button.disabled=false;return}
    const ids=out.cards.map(card=>{const id='c-'+uid();save(id,newCard({topic,type,...card},today()));return id});
    dlg.close();render();
    toast(ids.length+(ids.length>1?' cartões importados':' cartão importado')+note,()=>{ids.forEach(id=>save(id,null));redraw()});
  };
  dlg.showModal();
}
function cardList(){
  return fold('cartoes','Meus cartões',`<span class="mute">${cards().length}</span>`,'<p class="mute">Cartões de lei seca, prazos e exceções. Voltam em 1, 7 e 30 dias.</p><div class="row"><button class="btn" data-st="newcard">Novo cartão</button><button class="btn" data-st="importcards">Importar</button></div>');
}
function cardScreen(){
  const c=study[rc.ids[rc.i]],main=(label,a,extra='')=>`<button class="btn${extra} wide" data-st="${a}">${label}</button>`;
  return shell('Cartões',`<button class="link" data-st="endcards">${ICON.left} Ciclo</button>`,'',`<div class="study">
  <p class="mute">${rc.i+1} de ${rc.ids.length} · ${esc(topicName(c.topic))}</p>
  <section class="card study flash" aria-live="polite"><p class="mute">${rc.show?'Resposta':KINDS[c.type]||''}</p><p class="pre">${esc(rc.show?c.back:c.front)}</p></section>
  <div class="quizfoot">${rc.show?main('Acertei','hit',' main')+main('Errei','miss'):main('Mostrar resposta','show',' main')}</div></div>`);
}
// Cartão excluído (aqui ou em outro aparelho) é pulado; no fim a revisão se encerra.
function skipCards(){
  while(rc&&rc.i<rc.ids.length&&!study[rc.ids[rc.i]]){rc.i++;rc.show=false}
  if(rc&&rc.i>=rc.ids.length){rc=null;toast('Cartões de hoje revisados')}
}

/* telas */
const minutes=secs=>{const m=Math.round(secs/60);return m<60?m+' min':Math.floor(m/60)+'h'+String(m%60).padStart(2,'0')};
const clockText=secs=>String(Math.floor(secs/60)).padStart(2,'0')+':'+String(secs%60).padStart(2,'0');
const pct=(n,total)=>total?Math.round(n/total*100)+'% de acerto':'';
const needKey=()=>'<p class="mute">Para gerar com IA, salve sua chave em <a class="link" href="#perfil">Perfil</a>.</p>';
function waiting(key,label){
  if(running.has(key))return`<p class="mute" role="status">${label}…</p>`;
  if(errors.has(key))return`<p role="alert">${esc(errors.get(key))}</p><button class="btn" data-st="retry">Tentar de novo</button>`;
  return aiConfig().key?'<button class="btn" data-st="retry">Gerar com IA</button>':needKey();
}
const weekLogs=()=>{
  const monday=new Date();monday.setDate(monday.getDate()-(monday.getDay()+6)%7);
  return logs().filter(l=>l.date>=iso(monday));
};
/* dados de hoje para a tela Início; o bloco sai da lista depois de um concluído no dia */
export function studyToday(){
  const next=nextBlock(),done=logs().some(l=>l.date===today()&&l.topic&&l.done);
  return{review:due().length,cards:dueCards().length,next:next&&!done?{subject:next.subject.name,topic:next.topic.name}:null};
}
function home(){
  const next=nextBlock(),review=due(),flash=dueCards().length,Q=questions(),plan=studyPlan();
  const week=weekLogs();
  const rows=plan.subjects.map(sub=>{
    const mine=Q.filter(q=>sub.topics.some(t=>t.id===q.topic)&&ofBanca(q,selected())),seen=Q.filter(q=>q.n&&sub.topics.some(t=>t.id===q.topic));
    return{sub,mine,wrong:mine.filter(q=>q.last===false),rate:pct(seen.filter(q=>q.last).length,seen.length),secs:week.filter(l=>sub.topics.some(t=>t.id===l.topic)).reduce((n,l)=>n+l.secs,0)};
  });
  const train=!!(selected()&&aiConfig().key);
  const orphans=Q.filter(q=>!subjectOf(q.topic)&&ofBanca(q,selected())),active=rows.filter(r=>r.secs||r.rate);
  const book=[...rows,{sub:{id:'',name:'Outras'},mine:orphans,wrong:orphans.filter(q=>q.last===false)}].filter(r=>r.mine.length||train&&r.sub.id);
  return shell('Estudo','',views(),`<div class="study">
  ${next?`<section class="hero"><p class="eyebrow">${next.weak?'Reforço · abaixo de 70%':'Próximo no ciclo'}</p><div class="herorow"><div><h2>${esc(next.subject.name)}</h2><p>${esc(next.topic.name)}</p></div><button class="btn main" data-st="start" aria-label="Começar" title="Começar">${ICON.play}</button></div></section>`:'<div class="card empty"><h2>Plano sem tópicos</h2><p>Monte outro plano com IA.</p></div>'}
  ${bancas().length?`<label>Banca das questões<select id="sbanca"><option value="">Qualquer banca</option>${bancas().map(b=>`<option value="${esc(b.id)}"${b.id===selected()?' selected':''}>${esc(b.name)}</option>`).join('')}</select></label>`:''}
  ${review.length||flash?`<section class="card study"><h2>Revisar hoje</h2><p class="mute">${[review.length&&review.length+(review.length>1?' questões':' questão'),flash&&flash+(flash>1?' cartões':' cartão')].filter(Boolean).join(' · ')}</p>${review.length?'<button class="btn wide" data-st="review">Revisar questões</button>':''}${flash?'<button class="btn wide" data-st="cards">Revisar cartões</button>':''}</section>`:''}
  <section class="card study"><h2>Semana · ${minutes(week.reduce((n,l)=>n+l.secs,0))}</h2>${active.length?`<div class="list nested">${active.map(r=>`<div><span class="t">${esc(r.sub.name)}<br><span class="mute">${r.rate||'Sem respostas'}</span></span><span class="mute">${minutes(r.secs)}</span></div>`).join('')}</div>`:'<p class="mute">O tempo e o acerto por matéria aparecem aqui.</p>'}</section>
  ${fold('caderno','Caderno de questões',`<span class="mute">${Q.length}</span>`,`${book.length?'':'<p class="mute">Nenhuma questão desta banca ainda. Toque em Começar.</p>'}<div class="list nested">${book.map(r=>`<div class="wrap"><span class="t"><strong>${esc(r.sub.name)}</strong><span class="mute">${r.mine.length} ${r.mine.length===1?'questão':'questões'}</span></span>${train&&r.sub.id?`<button class="btn" data-st="train" data-id="${esc(r.sub.id)}">Treinar</button>`:''}${r.mine.length?`<button class="btn" data-st="book" data-id="${esc(r.sub.id)}">Responder</button>`:''}${r.wrong.length?`<button class="btn" data-st="wrong" data-id="${esc(r.sub.id)}">Só as que errei (${r.wrong.length})</button>`:''}</div>`).join('')}</div><button class="btn" data-st="import">Importar questões</button>`)}
  ${cardList()}
  ${bancaSection(Q)}
  </div>`);
}
/* painel: plano, desempenho e evolução por disciplina e tópico */
let panel=false;
const views=()=>`<div class="days" role="group" aria-label="Visualização">${[['closepanel','Ciclo',!panel],['panel','Plano e desempenho',panel]].map(([a,t,on])=>`<button data-st="${a}" aria-pressed="${on}">${t}</button>`).join('')}</div>`;
addEventListener('hashchange',()=>{if(location.hash!=='#estudo')panel=false});
const share=r=>Math.round(r.right/r.total*100);
const hits=r=>r.total?r.right+' de '+r.total+' · '+share(r)+'%':'Sem respostas';
function panelScreen(){
  const plan=studyPlan(),rows=progress(plan.subjects,questions(),logs()),mine=rows.filter(r=>r.subject.id);
  const topics=mine.flatMap(r=>r.topics);
  // Preenchimento do tópico: questões salvas que já foram respondidas.
  const saved=questions(),done=id=>{const list=saved.filter(q=>q.topic===id);return list.length?Math.round(list.filter(q=>q.n).length/list.length*100):0};
  const fill=t=>`style="--done:${done(t.topic.id)}%"`;
  const state=t=>{const n=done(t.topic.id);return n===100?', resolvido':n?', em andamento':''};
  const topic=t=>`<div class="divided fill" ${fill(t)}><p><strong>${esc(t.topic.name)}</strong><br><span class="mute">${t.weak?'Reforço · abaixo de 70%':t.blocks.length?'Em dia':'Iniciado, sem bloco concluído'} · ${hits(t.rate)} · ${minutes(t.secs)}</span>${t.blocks.length?`<br><span class="mute">Últimos blocos: ${t.blocks.slice(-6).map(l=>share(l)+'%').join(' → ')}</span>`:''}</p><button class="link" data-st="topic" data-id="${esc(t.topic.id)}" aria-label="Estudar ${esc(t.topic.name)}">Estudar</button></div>`;
  const chip=t=>`<button class="btn fill" ${fill(t)} aria-label="${esc(t.topic.name)+state(t)}" data-st="topic" data-id="${esc(t.topic.id)}">${esc(t.topic.name)}</button>`;
  const fresh=list=>list.length?`<div class="divided"><div class="chips">${list.map(chip).join('')}</div></div>`:'';
  const weak=topics.filter(t=>t.weak);
  const hint=r=>{
    const started=r.topics.filter(t=>t.started).length,low=r.topics.filter(t=>t.weak).length;
    if(r.subject.id&&!started)return'';
    return[r.subject.id&&started+' de '+r.topics.length,low&&low+' em reforço',r.rate.total&&share(r.rate)+'%'].filter(Boolean).join(' · ');
  };
  const block=r=>fold('painel-'+r.subject.id,esc(r.subject.name),`<span class="mute">${hint(r)}</span>`,
    `<p class="mute">${r.subject.id&&!r.subject.weight?'Fora do ciclo · ':''}${hits(r.rate)} · ${minutes(r.secs)}</p>
    ${r.rate.total?`<progress max="100" value="${share(r.rate)}" aria-label="Acerto em ${esc(r.subject.name)}"></progress>`:''}
    ${r.weeks.length?`<h3>Acerto nos blocos, por semana</h3>${r.weeks.slice(-8).map(w=>{const day=w.week.split('-').reverse().slice(0,2).join('/');return`<div class="distribution weekly"><span>${day}</span><progress max="100" value="${share(w)}" aria-label="Semana de ${day}: ${share(w)}% nos blocos"></progress><b>${share(w)}%</b></div>`}).join('')}`:''}
    ${r.topics.filter(t=>t.started).map(topic).join('')}${fresh(r.topics.filter(t=>!t.started))}`);
  return shell('Estudo','',views(),`<div class="study">
  ${plan.concurso||aiButton('estudo')?`<div class="row">${plan.concurso?`<p class="mute">Concurso: ${esc(plan.concurso)}</p>`:''}${aiButton('estudo')}</div>`:''}
  ${metrics([['Tópicos iniciados',topics.filter(t=>t.started).length+' de '+topics.length],['Em reforço',weak.length],['Acerto',hits(score(questions()))],['Tempo de estudo',minutes(logs().reduce((n,l)=>n+l.secs,0))]])}
  ${weak.length?`<section class="card study"><h2>Precisa de reforço</h2><div class="list nested">${weak.map(t=>`<div><span class="t">${esc(t.topic.name)}<br><span class="mute">Último bloco: ${share(t.blocks.at(-1))}%</span></span><button class="btn" data-st="topic" data-id="${esc(t.topic.id)}" aria-label="Treinar ${esc(t.topic.name)}">Treinar</button></div>`).join('')}</div></section>`:''}
  <h2>Disciplinas</h2>
  ${topics.some(t=>t.started)?'':'<p class="mute">Abra uma disciplina e escolha um tópico para começar.</p>'}
  ${rows.map(block).join('')}
  <p class="mute">O acerto conta a última resposta de cada questão. Revisão e caderno não entram na evolução nem no tempo por disciplina.</p></div>`);
}
const part=(title,rows)=>rows?.length?`<section class="card"><h3>${title}</h3><ul>${rows.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></section>`:'';
const TABS={resumo:'Resumo',examples:'Exemplos',traps:'Pegadinhas'};
const back=`<button class="link" data-st="home">${ICON.left} Ciclo</button>`;
function studyScreen(){
  const own=study['sum-'+s.topic],sum=own||base[s.topic],key=!!aiConfig().key,gen='sum-'+s.topic;
  const goal=subjectOf(s.topic)?.english?15:50,tab=s.tab||'resumo';
  const body=()=>tab==='resumo'?`<section class="card"><h3>O que é</h3><p>${esc(sum.what)}</p></section>${part('Regras',sum.rules)}`:part(TABS[tab],tab==='examples'?sum.examples:sum.traps)||'<p class="mute">Nada aqui neste resumo.</p>';
  return shell(esc(topicName(s.topic)),back,'',`<div class="study">
  <section class="card study"><div class="timer"><strong id="stime">${clockText(elapsed())}</strong><span class="mute">de ${goal} min</span><button class="link" data-st="pause">${s.since?'Pausar':'Retomar'}</button></div><div class="prog"><i id="sbar" data-goal="${goal*60}" style="width:${Math.min(100,elapsed()/goal/60*100)}%"></i></div></section>
  ${sum?`<div class="days kinds" role="group" aria-label="Parte do resumo">${Object.entries(TABS).map(([id,name])=>`<button data-st="tab" data-t="${id}" aria-pressed="${id===tab}">${name}</button>`).join('')}</div>${body()}${own?'<p class="mute">Gerado por IA. Confira na gramática ou na lei.</p>':`<p class="mute">Resumo base escrito por IA. Para conferir: ${sum.fontes.map(f=>`<a class="link" href="${esc(f.url)}" target="_blank" rel="noopener">${esc(f.nome)}</a>`).join(', ')}</p>${key?waiting(gen,'Gerando o resumo'):''}`}`:`<section class="card study">${waiting('sum-'+s.topic,'Gerando o resumo')}</section>`}
  ${key?'<div class="row"><button class="btn" data-st="other">Explicar de outro jeito</button><button class="btn" data-st="ask">Perguntar</button></div>':''}
  <button class="btn main wide" data-st="quiz">Ir para as questões</button></div>`);
}
function card(id,n){
  const q=study[id];
  if(!q)return'';
  if(q.bad)return`<section class="card"><p class="mute">Questão ${n} contestada, fora do placar.</p></section>`;
  const done=s.chosen[id]!==undefined,chosen=done?s.chosen[id]:s.pick[id];
  const option=(o,i)=>`<button class="choice${done&&i===q.answer?' right':done&&i===chosen?' wrong':''}" data-st="pick" data-id="${esc(id)}" data-i="${i}" aria-pressed="${i===chosen}"${done?' disabled':''}><span>${esc(o)}</span>${done&&i===q.answer?'<b>Correta</b>':done&&i===chosen?'<b>Sua resposta</b>':''}</button>`;
  return`<p class="mute">${n} de ${s.ids.length} · ${s.mode==='list'?esc(topicName(q.topic))+' · ':''}${q.source?esc(q.source):(q.banca?'Estilo '+esc(bancaName(q.banca))+' · ':'')+'Gerada por IA'}</p><p class="pre">${esc(q.stem)}</p>
  ${q.options.map(option).join('')}${option('Não sei',-1)}
  ${done?`<section class="card"><h3>${chosen===q.answer?'Você acertou':'Você errou'}</h3><p class="pre">${q.why?esc(q.why):'Gabarito oficial da banca, sem comentário.'}</p></section>`:''}
  ${done&&aiConfig().key?`<button class="btn" data-st="tutor" data-id="${esc(id)}">Perguntar ao tutor</button>`:''}
  <button class="link" data-st="contest" data-id="${esc(id)}">Contestar questão</button>`;
}
// s.i é a questão na tela; o bloco são as 5 em volta dela.
const start=()=>s.i-s.i%5;
const page=()=>s.ids.slice(start(),start()+5);
const open=()=>page().filter(id=>study[id]&&!study[id].bad&&s.chosen[id]===undefined);
function mark(id){
  const q=study[id];
  if(!q||q.bad)return[ICON.minus,'contestada'];
  if(s.chosen[id]!==undefined)return s.chosen[id]===q.answer?[ICON.check,'certa']:[ICON.close,'errada'];
  return s.pick[id]===undefined?['','sem resposta']:[ICON.dot,'respondida'];
}
function quizScreen(){
  if(!s.ids.length&&s.mode!=='list'&&!running.has(qkey()))s.ids=fresh(s.topic,s.banca).slice(0,s.size).map(q=>q.id);
  if(!page().length)return shell('Questões',back,'',`<div class="study"><section class="card study">${waiting(qkey(),'Gerando as questões')}</section><button class="btn wide" data-st="end">Concluir sem questões</button></div>`);
  const id=s.ids[s.i],ids=page(),pending=open(),missing=pending.filter(x=>s.pick[x]===undefined).length;
  const graded=ids.filter(x=>s.chosen[x]!==undefined&&study[x]&&!study[x].bad),right=graded.filter(x=>study[x].answer===s.chosen[x]).length;
  const main=(label,data)=>`<button class="btn main wide" ${data}>${label}</button>`,go=k=>'data-st="go" data-k="'+k+'"';
  let primary;
  if(pending.length&&!missing)primary=main('Corrigir','data-st="check"');
  else if(s.i<start()+ids.length-1)primary=main('Próxima',go(s.i+1));
  else if(!pending.length)primary=main(start()+5<s.ids.length?'Próximo bloco':'Ver resultado','data-st="next"');
  else if(!pending.includes(id))primary=main('Responder as que faltam',go(s.ids.indexOf(pending[0])));
  else primary=main('Faltam '+missing+' para corrigir','disabled');
  return shell(s.mode==='list'?'Questões':esc(topicName(s.topic)),back,'',`<div class="study">
  <div class="days kinds" role="group" aria-label="Questões do bloco">${ids.map((x,k)=>{const n=start()+k,[sign,name]=mark(x);return`<button ${go(n)} aria-pressed="${n===s.i}" aria-label="Questão ${n+1}, ${name}">${n+1} ${sign}</button>`}).join('')}</div>
  ${card(id,s.i+1)}
  <div role="status">${graded.length?`<p class="mute">${right} de ${graded.length} ${graded.length>1?'corrigidas certas':'corrigida certa'} neste bloco.</p>`:''}</div>
  <div class="quizfoot">${primary}${missing&&missing<pending.length?'<button class="btn wide" data-st="check">Corrigir agora</button>':''}</div></div>`);
}
function endScreen(){
  const l=study[s.log]||{total:0,right:0,secs:0},wrong=l.total-l.right,next=nextBlock(),weak=s.mode!=='list'&&needsReview([l]);
  return shell('Bloco concluído','','',`<div class="study">
  <section class="card empty"><h2>${l.total?l.right+' de '+l.total:'Sem questões'}</h2><p class="mute">${l.total?'acertos em ':''}${minutes(l.secs)}</p></section>
  ${wrong?`<p>${wrong} ${wrong>1?'erradas voltam':'errada volta'} para revisão amanhã.</p>`:''}
  ${weak?'<p>Abaixo de 70%. Faça o reforço antes de avançar neste tópico.</p><button class="btn main wide" data-st="reinforce">Fazer reforço (5 questões)</button>':''}
  ${next?`<p class="mute">Próximo no ciclo: ${esc(next.subject.name)}</p><button class="btn${weak?'':' main'} wide" data-st="start">Continuar ciclo</button>`:''}
  <button class="btn wide" data-st="home">Parar por hoje</button></div>`);
}
export function studyView(){
  tickOn();
  if(!s&&rc){skipCards();if(rc)return cardScreen()}
  return!s?(panel?panelScreen():home()):s.screen==='study'?studyScreen():s.screen==='end'?endScreen():quizScreen();
}
let ticking=0;
function tickOn(){
  ticking||=setInterval(()=>{const el=$('stime');if(!el){clearInterval(ticking);ticking=0}else if(s){el.textContent=clockText(elapsed());const bar=$('sbar');bar.style.width=Math.min(100,elapsed()/bar.dataset.goal*100)+'%'}},1000);
}

/* ações */
function finish(){
  // Só avança o ciclo uma vez por bloco; o reforço pedido no fim não avança.
  if(s.mode==='block'&&!study[s.log]?.done)save('pos',advance(study.pos,queue(studyPlan().subjects),subjectOf(s.topic)?.id));
  saveLog(s.mode!=='list');
  stopClock();s.screen='end';
}
function startBlock(next=nextBlock()){
  if(!next)return;
  const topic=next.topic.id;
  begin('block',{topic,banca:selected(),screen:'study',size:next.weak?5:10});
  if(!aiConfig().key)return;
  if(!study['sum-'+topic]&&!base[topic])makeSummary(topic);
  makeQuestions(topic);
}
function reinforce(){
  const{topic,banca}=s;
  begin('reinforce',{topic,banca,screen:'quiz',size:5});
  if(aiConfig().key)makeQuestions(topic);
}
function startList(items){
  if(!items.length)return;
  begin('list',{ids:items.slice(0,10).map(q=>q.id)});
}
const inSubject=id=>{
  const pool=questions().filter(q=>ofBanca(q,selected()));
  if(!id)return pool.filter(q=>!subjectOf(q.topic));const topics=studyPlan().subjects.find(x=>x.id===id)?.topics.map(t=>t.id)||[];return pool.filter(q=>topics.includes(q.topic))};
// Blocos do Início: o link leva a #estudo já na resolução. Bloco em andamento continua de onde parou.
app.addEventListener('click',ev=>{
  const open=ev.target.closest('[data-home]')?.dataset.home;
  if(open==='next'){
    if(!s||s.screen==='end'||s.mode==='list'){leave();startBlock()}
    if(s){s.screen='quiz';resumeClock()}
  }else if(open==='review'){
    leave();
    if(due().length)startList(due());
    else rc={ids:dueCards().map(c=>c.id),i:0,show:false};
  }
});
app.addEventListener('change',ev=>{
  if(view!=='estudo'||ev.target.id!=='sbanca')return;
  save('bancas',{...study.bancas,sel:ev.target.value});render();$('sbanca')?.focus({preventScroll:true});
});
app.addEventListener('click',ev=>{
  if(view!=='estudo')return;
  const b=ev.target.closest('[data-st]');if(!b)return;
  const a=b.dataset.st;
  if(a==='start')startBlock();
  else if(a==='train'){const sub=studyPlan().subjects.find(x=>x.id===b.dataset.id);if(sub?.topics.length)startBlock(pick(sub))}
  else if(a==='topic'){const subject=subjectOf(b.dataset.id),topic=subject?.topics.find(t=>t.id===b.dataset.id);if(topic){panel=false;startBlock({subject,topic,weak:needsReview(logs().filter(l=>l.done&&l.topic===topic.id))})}}
  else if(a==='review')startList(due());
  // Primeiro as nunca respondidas e as respondidas menos vezes.
  else if(a==='book')startList(inSubject(b.dataset.id).sort((x,y)=>(x.n||0)-(y.n||0)));
  else if(a==='wrong')startList(inSubject(b.dataset.id).filter(q=>q.last===false));
  else if(a==='bancas')return bancasDialog();
  else if(a==='import'){const input=Object.assign(document.createElement('input'),{type:'file',accept:'.json,application/json'});input.onchange=()=>input.files[0]&&importBank(input.files[0]);input.click();return}
  else if(a==='guide')makeGuide(b.dataset.id);
  else if(a==='panel'||a==='closepanel')panel=a==='panel';
  else if(a==='newcard')return cardDialog();
  else if(a==='importcards')return cardImport();
  else if(a==='cards'){const ids=dueCards().map(c=>c.id);if(ids.length)rc={ids,i:0,show:false}}
  else if(a==='endcards')rc=null;
  else if(a==='show'||a==='hit'||a==='miss'){
    // Toque duplo não pode mostrar e responder de uma vez.
    if(!rc||ev.detail>1)return;
    const id=rc.ids[rc.i];
    if(a==='show')rc.show=true;
    else if(study[id]){save(id,answer(study[id],a==='hit',today()));rc.i++;rc.show=false}
    render();
    app.querySelector('.quizfoot .main')?.focus({preventScroll:true});
    return;
  }
  else if(!s)return;
  else if(a==='home')leave();
  else if(a==='pause'){if(s.since){stopClock();saveLog()}else resumeClock()}
  else if(a==='tab')s.tab=b.dataset.t;
  else if(a==='quiz'){resumeClock();s.screen='quiz';if(aiConfig().key&&!s.ids.length&&!errors.has(qkey()))makeQuestions(s.topic)}
  else if(a==='retry'){const t=s.topic;if(s.screen==='study')makeSummary(t);else makeQuestions(t)}
  else if(a==='other')return askDialog(s.topic,'Explique este tópico de outro jeito, mais simples, com uma analogia ou exemplo novo.');
  else if(a==='ask')return askDialog(s.topic);
  else if(a==='tutor'){const{id}=b.dataset,q=study[id];if(q)askDialog(q.topic,null,{id,q,chosen:s.chosen[id]});return}
  else if(a==='pick'){
    const{id,i}=b.dataset;
    if(!study[id]||s.chosen[id]!==undefined)return;
    s.pick[id]=+i;render();
    app.querySelector('[data-st="pick"][data-id="'+CSS.escape(id)+'"][data-i="'+i+'"]')?.focus({preventScroll:true});
    return;
  }
  else if(a==='check'){
    // Corrige o que já foi respondido; o resto do bloco continua aberto.
    const ids=open().filter(id=>s.pick[id]!==undefined);
    if(!ids.length)return;
    for(const id of ids){const q=study[id];s.chosen[id]=s.pick[id];save(id,answer(q,s.pick[id]===q.answer,today()))}
    s.i=s.ids.indexOf(ids.find(id=>s.chosen[id]!==study[id].answer)??ids[0]);
    saveLog();
  }
  else if(a==='contest'){
    const{id}=b.dataset,session=s;
    save(id,{...study[id],bad:true});saveLog();
    toast('Questão fora da revisão e do placar',()=>{
      save(id,{...study[id],bad:false});
      if(s===session)saveLog();
      redraw();
    });
  }
  else if(a==='next'){if(start()+5<s.ids.length)s.i=start()+5;else finish()}
  else if(a==='go')s.i=+b.dataset.k;
  else if(a==='reinforce')reinforce();
  else if(a==='end')finish();
  render();
  if(['panel','closepanel','topic','next','start','train','quiz','end','reinforce','go','check'].includes(a))scrollTo(0,0);
  if(a==='cards'||a==='endcards')scrollTo(0,0);
  if(a==='panel'||a==='closepanel')app.querySelector('[data-st="'+a+'"]')?.focus({preventScroll:true});
  if(a==='go'||a==='check')app.querySelector('[data-st="go"][aria-pressed="true"]')?.focus({preventScroll:true});
});
