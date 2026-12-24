// Regras do módulo Estudo, sem navegador: node tests/estudo.cjs
const assert=require('node:assert/strict');
const path=require('node:path');
const{pathToFileURL}=require('node:url');
(async()=>{
  const{BASE,queue,answer,question,needsReview,bancaId,parseBancas,score,advance,progress,mergeBank,newCard,parseCards}=await import(pathToFileURL(path.join(__dirname,'..','ciclo.js')));
  const ids=BASE.subjects.flatMap(s=>s.topics.map(t=>t.id));assert.equal(new Set(ids).size,ids.length);
  const q=queue(BASE.subjects),count=id=>q.filter(s=>s.id===id).length;
  for(const s of BASE.subjects)assert.equal(count(s.id),s.weight);
  assert.notEqual(q[0].id,q[1].id);
  assert.deepEqual(queue([]),[]);
  // Errou: 1 dia; acertando as revisões, 7 e 30, e sai.
  let a=answer({},false,'2026-12-31');assert.equal(a.due,'2027-01-01');
  assert.equal(answer(a,true,'2026-12-31').due,'2027-01-01');
  a=answer(a,true,a.due);assert.equal(a.due,'2027-01-08');
  a=answer(a,true,a.due);assert.equal(a.due,'2027-02-07');
  a=answer(a,true,a.due);assert.equal(a.due,'');
  assert.equal(answer({},true,'2026-12-31').due,'');
  // Questão da IA: o gabarito acompanha o embaralhamento; inválida é descartada.
  const ok=question({stem:'x',options:['a','b','c','d'],answer:2,why:'y'},()=>0);
  assert.equal(ok.options[ok.answer],'c');
  assert.deepEqual(question({stem:'x',options:['Certo','Errado'],answer:1}).options,['Certo','Errado']);
  for(const bad of [{stem:'',options:['a','b'],answer:0},{stem:'x',options:['a'],answer:0},{stem:'x',options:['a','a'],answer:0},{stem:'x',options:['a','b'],answer:2},{stem:'x',options:['a',''],answer:0},null])
    assert.equal(question(bad),null);
  // Regra dos 70%: vale o último bloco concluído com respostas.
  const log=(date,right,total,extra)=>({date,right,total,done:true,...extra});
  assert.equal(needsReview([]),false);
  assert.equal(needsReview([log('2026-12-01',6,10)]),true);
  assert.equal(needsReview([log('2026-12-01',7,10)]),false);
  assert.equal(needsReview([log('2026-12-02',4,5),log('2026-12-01',5,10)]),false);
  assert.equal(needsReview([log('2026-12-01',4,5,{at:1}),log('2026-12-01',3,5,{at:2})]),true);
  assert.equal(needsReview([log('2026-12-01',8,10),log('2026-12-02',0,0),{...log('2026-12-03',0,5),done:false}]),false);
  // Bancas: id estável pelo nome, uma por linha; acerto só das respondidas.
  assert.equal(bancaId('Cespe/UnB'),bancaId('CEBRASPE'));
  assert.equal(bancaId('Vunesp '),'vunesp');
  assert.deepEqual(parseBancas('FGV: Auditor, Analista\n\nfgv\nFCC'),[{id:'fgv',name:'FGV',cargos:'Auditor, Analista'},{id:'fcc',name:'FCC',cargos:''}]);
  assert.deepEqual(score([{n:1,last:true},{n:2,last:false},{}]),{right:1,total:2});
  // Na vez avança; fora da vez é descontada depois; no máximo uma volta adiantada.
  const order=[{id:'a'},{id:'b'},{id:'a'},{id:'c'}];
  assert.deepEqual(advance(null,order,'a'),{n:1,ahead:[]});
  const early=advance(null,order,'b');assert.deepEqual(early,{n:0,ahead:['b']});
  assert.deepEqual(advance(early,order,'a'),{n:2,ahead:[]});
  assert.deepEqual(advance({n:0,ahead:['c']},order,'c'),{n:0,ahead:['c']});
  // Painel: soma, sem média; semana vira no ano; fora do plano em Outras; revisão sem tópico fica fora.
  const plan=[{id:'m',name:'M',topics:[{id:'t1'},{id:'t2'}]}];
  const painel=progress(plan,[{topic:'t1',n:1,last:true},{topic:'t1',n:2,last:false},{topic:'x',n:1,last:true}],[
    log('2027-01-04',9,10,{topic:'t1',secs:60}),log('2026-12-31',0,1,{topic:'t1',secs:60}),log('2027-01-01',1,3,{topic:'t1',secs:60}),
    log('2027-01-02',0,0,{topic:'t1',secs:5}),{...log('2027-01-02',0,5,{topic:'t1',secs:7}),done:false},log('2027-01-02',2,2,{topic:'',secs:99})]);
  assert.deepEqual(painel.map(s=>s.subject.name),['M','Outras']);
  assert.deepEqual(painel[0].rate,{right:1,total:2});
  assert.equal(painel[0].secs,192);
  assert.deepEqual(painel[0].weeks,[{week:'2026-12-28',right:1,total:4},{week:'2027-01-04',right:9,total:10}]);
  assert.deepEqual(painel[0].topics.map(t=>[t.started,t.weak,t.blocks.length]),[[true,false,3],[false,false,0]]);
  assert.equal(progress(plan,[],[]).length,1);
  const solto=progress(plan,[{topic:'t2',n:1,last:false}],[])[0].topics[1];
  assert.deepEqual([solto.started,solto.weak,solto.blocks.length],[true,false,0]);
  // Banco importado: casa pelo nome, recusa o inválido sem cortar e não apaga progresso.
  const item=(id,extra)=>({id,subject:'Português',topic:'Crase',banca:'IBFC',source:'Prova X',stem:'s',options:['a','b'],answer:1,...extra});
  const bank={subjects:[{name:'Penal',weight:0}],questions:[item('a-1'),item('a-2',{subject:'Penal',topic:'Leis'}),item('a-3',{stem:'x'.repeat(1501)}),item('a-4',{answer:2}),item('a-5',{options:['a','a']})]};
  const first=mergeBank(BASE,bank,{});
  assert.deepEqual([first.added,first.skipped,first.questions[0].data.topic,first.questions[0].data.answer],[2,3,'por-crase',1]);
  assert.equal(first.plan.subjects.at(-1).weight,0);
  assert.equal(queue(first.plan.subjects).some(s=>s.name==='Penal'),false);
  assert.equal(BASE.subjects.some(s=>s.name==='Penal'),false);
  const saved=Object.fromEntries(first.questions.map(q=>[q.id,{...q.data,n:3,last:false}]));
  const again=mergeBank(first.plan,bank,saved);
  assert.deepEqual([again.questions.length,again.plan],[0,null]);
  const relinked=mergeBank(BASE,bank,saved);
  assert.deepEqual([relinked.added,relinked.questions.length,relinked.questions[0].data.n],[0,1,3]);
  assert.equal(mergeBank(BASE,null,{}).questions.length,0);
  // Cartões: entram na fila no dia seguinte e seguem 1, 7 e 30.
  let c=newCard({topic:'t',type:'prazo',front:'f',back:'v'},'2026-12-31');
  assert.deepEqual([c.step,c.due,c.n],[0,'2027-01-01',0]);
  c=answer(c,true,c.due);assert.equal(c.due,'2027-01-08');
  c=answer(c,true,c.due);assert.equal(c.due,'2027-02-07');
  assert.equal(answer(c,true,c.due).due,'');
  assert.equal(answer(c,false,c.due).due,'2027-02-08');
  const lote=parseCards('\uFEFF#separator:tab\r\nPrazo?\t10 dias\ttag\r\nA;b;c\r\n<b>X</b>\tum<br>dois\r\nMenor?\tprazo < 10 dias\r\n"Q"\t"linha 1\nlinha ""2"""\r\nsem verso\r\n');
  assert.deepEqual(lote.cards,[{front:'Prazo?',back:'10 dias'},{front:'A',back:'b;c'},{front:'X',back:'um\ndois'},{front:'Menor?',back:'prazo < 10 dias'},{front:'Q',back:'linha 1\nlinha "2"'}]);
  assert.equal(lote.skipped,1);
  assert.deepEqual(parseCards('a;1\na;2\nb;3',['b']),{cards:[{front:'a',back:'1'}],skipped:0,repeated:2});
  assert.equal(parseCards('x'.repeat(501)+';v\nf;'+'y'.repeat(1501)).skipped,2);
  // Resumo base: todo tópico do plano pronto tem um, sem sobra, completo e com fonte https.
  const resumos=require('../resumos.json'),topicIds=BASE.subjects.flatMap(s=>s.topics.map(t=>t.id));
  assert.deepEqual(Object.keys(resumos).sort(),[...topicIds].sort());
  for(const r of Object.values(resumos)){
    assert.ok(r.what&&r.rules.length&&r.examples.length&&r.traps.length&&r.fontes.length);
    assert.ok(r.fontes.every(f=>f.nome&&f.url.startsWith('https://')));
  }
  console.log('estudo ok');
})().catch(e=>{console.error(e);process.exit(1)});
