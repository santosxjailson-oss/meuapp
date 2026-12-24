/* Regras do módulo Estudo sem tela nem armazenamento (testadas em tests/estudo.cjs).
   Fora da corrente de módulos: não importa nada. */
const topics=names=>names.map(([id,name])=>({id,name}));
// Plano pronto, com ids fixos. Só é gravado quando o usuário estuda ou monta outro com IA.
export const BASE={concurso:'',subjects:[
  {id:'por',name:'Português',weight:3,topics:topics([['por-interp','Interpretação de texto'],['por-crase','Crase'],['por-concord','Concordância verbal e nominal'],['por-pont','Pontuação'],['por-regen','Regência'],['por-coesao','Coesão e coerência'],['por-tipos','Tipologia e gêneros textuais'],['por-argum','Argumentação, pressupostos e subentendidos'],['por-semant','Semântica e figuras de linguagem'],['por-sinon','Sinonímia, antonímia, homonímia, paronímia e polissemia'],['por-morfo','Morfologia e classes de palavras'],['por-flexao','Flexão nominal e verbal'],['por-pron','Colocação pronominal'],['por-verbos','Tempos, modos e vozes verbais'],['por-quese','Funções do que e do se'],['por-termos','Termos da oração'],['por-coord','Coordenação e subordinação'],['por-ortog','Ortografia'],['por-acento','Acentuação gráfica'],['por-reescr','Reescrita e equivalência de estruturas'],['por-oficial','Redação oficial']])},
  {id:'const',name:'Direito Constitucional',weight:2,topics:topics([['const-fund','Direitos e garantias fundamentais'],['const-adm','Administração pública na Constituição'],['const-poder','Organização dos Poderes'],['const-conceito','Constituição: conceito, classificação e elementos'],['const-const','Poder constituinte'],['const-normas','Aplicabilidade, eficácia e interpretação das normas'],['const-princ','Princípios fundamentais'],['const-sociais','Direitos sociais e nacionalidade'],['const-polit','Direitos políticos'],['const-acoes','Ações constitucionais'],['const-control','Controle de constitucionalidade'],['const-estado','Organização do Estado'],['const-exec','Poder Executivo'],['const-legis','Poder Legislativo'],['const-proc','Processo legislativo'],['const-judic','Poder Judiciário'],['const-essenc','Funções essenciais à Justiça'],['const-financ','Finanças públicas na Constituição'],['const-ordem','Ordem econômica e social']])},
  {id:'adm',name:'Direito Administrativo',weight:2,topics:topics([['adm-atos','Atos administrativos'],['adm-lic','Licitações e contratos'],['adm-agent','Agentes públicos'],['adm-princ','Princípios e regime jurídico'],['adm-org','Organização administrativa'],['adm-indir','Autarquias, fundações, empresas públicas e sociedades de economia mista'],['adm-terc','Terceiro setor e entidades paraestatais'],['adm-anul','Anulação, revogação, cassação e convalidação'],['adm-poderes','Poderes administrativos'],['adm-policia','Poder de polícia'],['adm-pad','Processo administrativo disciplinar'],['adm-proc','Processo administrativo (Lei 9.784/1999)'],['adm-improb','Improbidade administrativa (Lei 8.429/1992)'],['adm-resp','Responsabilidade civil do Estado'],['adm-control','Controle da administração pública'],['adm-serv','Serviços públicos'],['adm-conces','Concessão, permissão e autorização'],['adm-modal','Licitação: modalidades e critérios de julgamento'],['adm-direta','Contratação direta: dispensa e inexigibilidade'],['adm-lai','Acesso à informação (Lei 12.527/2011)'],['adm-interv','Intervenção do Estado na propriedade']])},
  {id:'log',name:'Raciocínio Lógico',weight:2,topics:topics([['log-prop','Proposições e conectivos'],['log-porc','Porcentagem e proporção'],['log-comb','Análise combinatória e probabilidade'],['log-conj','Conjuntos numéricos, MMC e MDC'],['log-regra3','Regra de três'],['log-equiv','Proposições, equivalências e leis de De Morgan'],['log-diagr','Diagramas lógicos'],['log-argum','Lógica de argumentação'],['log-seq','Raciocínio verbal, sequencial, espacial e temporal'],['log-equac','Equações e sistemas'],['log-graf','Gráficos, tabelas e estatística básica']])},
  {id:'info',name:'Informática',weight:1,topics:topics([['info-seg','Segurança da informação'],['info-office','Planilhas e editores de texto'],['info-redes','Redes e internet'],['info-win','Windows 10 e 11'],['info-ms365','Microsoft 365: Word, Excel e PowerPoint'],['info-nuvem','E-mail, agenda, OneDrive, SharePoint e Teams'],['info-arq','Arquivos, pastas e organização da informação'],['info-malw','Vírus, antivírus, firewall e autenticação'],['info-hard','Hardware e periféricos'],['info-backup','Backup e computação em nuvem']])},
  {id:'ing',name:'Inglês',weight:1,english:true,topics:topics([['ing-interp','Interpretação de texto em inglês'],['ing-voc','Vocabulário e falsos cognatos'],['ing-verb','Tempos verbais'],['ing-phrasal','Phrasal verbs e expressões'],['ing-conect','Conectivos e marcadores do discurso'],['ing-pron','Pronomes e referência textual'],['ing-modal','Verbos modais'],['ing-passiva','Voz passiva'],['ing-condic','Orações condicionais'],['ing-prep','Preposições'],['ing-compar','Comparativos e superlativos']])},
]};

// Ciclo com peso: a cada volta a matéria aparece `weight` vezes, espalhada.
export function queue(subjects){
  const list=subjects.filter(s=>s.topics.length),credit=list.map(()=>0),total=list.reduce((n,s)=>n+s.weight,0),out=[];
  for(let i=0;i<total;i++){
    let best=0;
    list.forEach((s,j)=>{credit[j]+=s.weight;if(credit[j]>credit[best])best=j});
    credit[best]-=total;out.push(list[best]);
  }
  return out;
}

// Matéria treinada, na vez ou fora dela: a da vez avança; a adiantada é descontada quando chegar (até uma volta).
export function advance(pos,order,id){
  let n=pos?.n||0;const ahead=[...(pos?.ahead||[])],count=list=>list.filter(x=>x===id).length;
  if(count(ahead)<count(order.map(s=>s.id)))ahead.push(id);
  for(let k;order.length&&(k=ahead.indexOf(order[n%order.length].id))>=0;n++)ahead.splice(k,1);
  return{n,ahead};
}

export const addDays=(iso,n)=>{const[y,m,d]=iso.split('-').map(Number),x=new Date(y,m-1,d+n);return[x.getFullYear(),x.getMonth()+1,x.getDate()].map(v=>String(v).padStart(2,'0')).join('-')};

// Errou: volta em 1 dia. Acertando as revisões: 7 e 30 dias, e sai da fila.
const GAPS=[1,7,30];
export function answer(q,right,today){
  let step=null;
  if(!right)step=0;
  // Acerto antes da data não adianta a revisão.
  else if(q.due&&q.due>today)step=q.step;
  else if(q.due&&q.step<GAPS.length-1)step=q.step+1;
  const due=step===null?'':right&&q.due>today?q.due:addDays(today,GAPS[step]);
  return{...q,n:(q.n||0)+1,last:right,step,due};
}

// Cartão novo entra na fila para amanhã; daí em diante vale `answer`.
export const newCard=(data,today)=>({...data,step:0,due:addDays(today,1),n:0});

// Arquivo de cartões: "frente<tab>verso" ou "frente;verso", como o Anki exporta em texto.
export function parseCards(text,fronts=[]){
  const src=String(text??'').replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n'),seen=new Set(fronts),cards=[];
  let i=0,skipped=0,repeated=0;
  const match=re=>{re.lastIndex=i;const m=re.exec(src);if(m)i=re.lastIndex;return m};
  // Aspas só valem quando fecham o campo inteiro; senão são texto.
  const field=plain=>{const q=match(/"((?:[^"]|"")*)"(?=[\t;\n]|$)/y);return q?q[1].replace(/""/g,'"'):match(plain)[0]};
  const clean=v=>v.replace(/<br\s*\/?>/gi,'\n').replace(/<\/?[a-z][^<>]*>/gi,'').replace(/&nbsp;/g,' ').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&').trim();
  while(i<src.length){
    if(match(/[ \t]*(#[^\n]*)?(\n|$)/y))continue;
    const end=src.indexOf('\n',i),tab=src.slice(i,end<0?src.length:end).includes('\t');
    const front=clean(field(tab?/[^\t\n]*/y:/[^;\n]*/y)),sep=match(/[\t;]/y)?.[0];
    const back=sep?clean(field(sep==='\t'?/[^\t\n]*/y:/[^\n]*/y)):'';
    match(/[^\n]*\n?/y);
    if(!front||!back||front.length>500||back.length>1500)skipped++;
    else if(seen.has(front))repeated++;
    else{seen.add(front);cards.push({front,back})}
  }
  return{cards,skipped,repeated};
}

// Abaixo de 70% no último bloco concluído do tópico: reforço antes de avançar.
export function needsReview(logs){
  const last=logs.filter(l=>l.done&&l.total).sort((a,b)=>a.date.localeCompare(b.date)||(a.at||0)-(b.at||0)).at(-1);
  return!!last&&last.right*10<last.total*7;
}

// Banca: o id vem do nome, então é o mesmo em qualquer aparelho e ao remover e incluir de novo.
export function bancaId(name){
  const id=String(name??'').normalize('NFD').toLowerCase().replace(/[^a-z0-9]/g,'');
  return/cespe|cebraspe/.test(id)?'cebraspe':id;
}
// Uma banca por linha: "Nome: cargo, cargo".
export function parseBancas(text){
  const out=new Map();
  for(const line of String(text??'').split('\n')){
    const[name,...rest]=line.split(':'),id=bancaId(name);
    if(id&&!out.has(id))out.set(id,{id,name:name.trim().slice(0,40),cargos:rest.join(':').trim().slice(0,200)});
  }
  return[...out.values()].slice(0,8);
}
// Acerto pela última resposta de cada questão respondida.
export function score(questions){
  const seen=questions.filter(q=>q.n);
  return{right:seen.filter(q=>q.last).length,total:seen.length};
}

// Painel: acerto atual pela última resposta; evolução pelos blocos concluídos, que têm tópico
// (revisão e caderno não têm). Soma acertos e totais; nunca faz média de porcentagens.
const sum=list=>list.reduce((a,x)=>({right:a.right+x.right,total:a.total+x.total}),{right:0,total:0});
const monday=date=>{const[y,m,d]=date.split('-').map(Number);return addDays(date,-((new Date(y,m-1,d).getDay()+6)%7))};
export function progress(subjects,questions,logs){
  const known=new Set(subjects.flatMap(s=>s.topics.map(t=>t.id)));
  const stats=has=>{
    const qs=questions.filter(q=>has(q.topic)),ls=logs.filter(l=>l.topic&&has(l.topic));
    const blocks=ls.filter(l=>l.done&&l.total).sort((a,b)=>a.date.localeCompare(b.date)||(a.at||0)-(b.at||0));
    const rate=score(qs),secs=ls.reduce((n,l)=>n+l.secs,0);
    return{rate,secs,blocks,started:!!(rate.total||ls.length)};
  };
  const out=subjects.map(subject=>{
    const topics=subject.topics.map(topic=>{const x=stats(id=>id===topic.id);return{topic,...x,weak:needsReview(x.blocks)}});
    return{subject,topics,...stats(id=>subject.topics.some(t=>t.id===id))};
  });
  const rest=stats(id=>!known.has(id));
  if(rest.started)out.push({subject:{id:'',name:'Outras'},topics:[],...rest});
  return out.map(s=>({...s,weeks:[...new Set(s.blocks.map(l=>monday(l.date)))].map(week=>({week,...sum(s.blocks.filter(l=>monday(l.date)===week))}))}));
}

// Banco importado de provas reais. Valida sem cortar nem embaralhar, cria a matéria e o tópico que
// faltam (pelo nome) e não toca no progresso do que já estava no caderno.
export function mergeBank(plan,bank,existing){
  const text=(v,max)=>typeof v==='string'&&v.trim()&&v.length<=max?v.trim():'';
  const same=(a,b)=>bancaId(a)===bancaId(b);
  const subjects=plan.subjects.map(s=>({...s,topics:[...s.topics]})),known=new Set(subjects.flatMap(s=>s.topics.map(t=>t.id)));
  const questions=[],bancas=new Map();let added=0,skipped=0,changed=false;
  const weightOf=name=>{const w=bank?.subjects?.find(y=>same(y?.name,name))?.weight;return Number.isInteger(w)&&w>=0&&w<=3?w:0};
  const subjectFor=name=>{
    let s=subjects.find(y=>same(y.name,name));
    if(!s){s={id:'imp-'+bancaId(name),name,weight:weightOf(name),topics:[]};subjects.push(s);changed=true}
    return s;
  };
  const topicFor=(s,name)=>{
    let t=s.topics.find(y=>same(y.name,name));
    if(!t){t={id:s.id+'-'+bancaId(name),name};s.topics.push(t);changed=true}
    known.add(t.id);return t;
  };
  // O arquivo pode trazer o programa inteiro, com tópicos que ainda não têm questão.
  for(const y of Array.isArray(bank?.subjects)?bank.subjects:[]){
    const name=text(y?.name,80),names=(Array.isArray(y?.topics)?y.topics:[]).map(n=>text(n,80)).filter(Boolean);
    if(name&&names.length){const s=subjectFor(name);names.forEach(n=>topicFor(s,n))}
  }
  for(const x of Array.isArray(bank?.questions)?bank.questions:[]){
    const stem=text(x?.stem,1500),options=Array.isArray(x?.options)?x.options.map(o=>text(o,400)):[];
    const subject=text(x?.subject,80),topic=text(x?.topic,80),id=String(x?.id??'');
    if(!stem||!subject||!topic||!/^[a-z0-9-]{1,40}$/.test(id)||options.length<2||options.length>5||options.some(o=>!o)||new Set(options).size!==options.length||!Number.isInteger(x.answer)||!options[x.answer]){skipped++;continue}
    const old=existing['q-'+id];
    if(old&&known.has(old.topic))continue;
    const t=topicFor(subjectFor(subject),topic);
    const banca=bancaId(x.banca);
    if(banca)bancas.set(banca,{id:banca,name:String(x.banca).trim().slice(0,40),cargos:''});
    if(!old)added++;
    questions.push({id:'q-'+id,data:old?{...old,topic:t.id}:{topic:t.id,...(banca?{banca}:{}),source:text(x.source,160)||'Questão importada',stem,options,answer:x.answer,why:''}});
  }
  // Programa completo: os pesos passam a ser os do arquivo, e o que não está nele sai do ciclo.
  if(changed&&bank.full===true)subjects.forEach((s,i)=>subjects[i]={...s,weight:weightOf(s.name)});
  return{plan:changed?{...plan,subjects}:null,bancas:[...bancas.values()],questions,added,skipped};
}

// Questão vinda da IA: devolve null se não der para corrigir.
export function question(x,random=Math.random){
  const cut=(v,max)=>String(v??'').trim().slice(0,max);
  const stem=cut(x?.stem,1500),raw=Array.isArray(x?.options)?x.options.map(o=>cut(o,400)):[];
  const right=raw[x?.answer];
  if(!stem||raw.length<2||raw.length>5||!right||raw.some(o=>!o)||new Set(raw).size!==raw.length)return null;
  // Certo/Errado mantém a ordem; o resto é embaralhado para o gabarito não viciar na mesma letra.
  const options=[...raw];
  if(options.length>2)for(let i=options.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[options[i],options[j]]=[options[j],options[i]]}
  return{stem,options,answer:options.indexOf(right),why:cut(x.why,800)};
}
