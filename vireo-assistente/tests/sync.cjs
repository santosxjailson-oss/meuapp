// Sincronização sem navegador: node tests/sync.cjs
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
// Os módulos rodam juntos num contexto vm, sem import/export.
const code=['storage.js','cloud.js'].map(f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8').replace(/^import .*$/gm,'').replace(/^export /gm,'').replace(/import\.meta\.url/g,"''"));
const P='data/users/local/lists/';

// Servidor falso: repete a regra do gatilho (o mais antigo não vence) e pagina em 1000.
const table=new Map();let tick=Date.parse('2026-12-01'),online=true,pushed=0,aiRow,aiPushed=0;
async function fetch(url,{body}){
  if(!online)throw TypeError('offline');
  const u=new URL(url);
  if(u.pathname.endsWith('/ai_keys')){
    if(body){aiPushed++;const [r]=JSON.parse(body);if(!(aiRow?.updated_at>r.updated_at))aiRow=r}
    return {ok:true,text:async()=>body?'':JSON.stringify(aiRow?[aiRow]:[])};
  }
  if(body){
    for(const r of JSON.parse(body)){
      pushed++;
      if(!(table.get(r.path)?.updated_at>r.updated_at))table.set(r.path,{...r,synced_at:new Date(tick+=1000).toISOString()});
    }
    return {ok:true,text:async()=>''};
  }
  const since=u.searchParams.get('synced_at')?.slice(3)||'',from=+u.searchParams.get('offset');
  const rows=[...table.values()].filter(r=>r.synced_at>since).sort((a,b)=>a.synced_at<b.synced_at?-1:1).slice(from,from+1000);
  return {ok:true,text:async()=>JSON.stringify(rows)};
}
function device(db={}){
  const store=new Map([['mt-db',JSON.stringify(db)],['mt-cloud',JSON.stringify({access:'t',refresh:'r',expires:Date.now()+1e7,user:'u1',email:'a@b'})]]);
  const el={addEventListener(){},open:false};
  const c={console,fetch,URL,Date,JSON,setTimeout:()=>0,clearTimeout(){},addEventListener(){},navigator:{},
    document:{addEventListener(){},activeElement:null},$:()=>null,app:el,dlg:el,view:'inicio',ready:true,plan:{},sess:{},
    render(){},toast(){},route(){},setPlan:v=>c.plan=v,setSess:v=>c.sess=v,setReady:v=>c.ready=v,clone:o=>JSON.parse(JSON.stringify(o)),dieta:{stores:{}},confirm:()=>true,location:{reload(){}},
    localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)}};
  c.aiConfig=()=>JSON.parse(store.get('mt-ai')||'{}');
  c.aiSave=p=>(store.set('mt-ai',JSON.stringify({...c.aiConfig(),...p})),true);
  c.iso=()=>'';c.toD=()=>null;
  vm.createContext(c);code.forEach(s=>vm.runInContext(s,c));
  const run=s=>vm.runInContext(s,c);
  run("mem=JSON.parse(localStorage.getItem(dbKey));$=()=>({});");
  return {c,run,store,
    put:(p,d)=>{run(`put(${JSON.stringify(p)},${JSON.stringify(d)});flush()`)},
    get:p=>JSON.parse(store.get('mt-db'))[P+p],
    sync:()=>run('sync()')};
}

(async()=>{
  // Primeiro aparelho sobe o que tinha antes do login, inclusive a ficha inicial sem data.
  const a=device({[P+'plan/1']:{items:['inicial']},[P+'plan/2']:{items:['inicial']}});
  await a.sync();
  assert.equal(table.size,2);
  a.put('plan/1',{items:['editada']});await a.sync();

  // Aparelho novo: a ficha inicial dele não passa por cima da nuvem.
  const b=device({[P+'plan/1']:{items:['inicial']}});
  await b.sync();
  assert.deepEqual(b.get('plan/1').items,['editada']);

  // Série marcada sem internet sobe quando a conexão volta.
  online=false;a.put('sessions/2026-12-23-3',{kg:30});await a.sync();
  assert.ok(!table.has('sessions/2026-12-23-3'));
  online=true;await a.sync();await b.sync();
  assert.equal(b.get('sessions/2026-12-23-3').kg,30);

  // Exclusão chega ao outro aparelho e não volta.
  a.put('sessions/2026-12-23-3',null);await a.sync();await b.sync();await a.sync();
  assert.equal(b.get('sessions/2026-12-23-3'),undefined);
  assert.equal(a.get('sessions/2026-12-23-3'),undefined);

  // Edição antiga feita offline não substitui a mais nova.
  a.put('plan/2',{items:['velha']});
  await new Promise(r=>setImmediate(r));
  const t=Date.now();while(Date.now()===t);
  b.put('plan/2',{items:['nova']});await b.sync();await a.sync();
  assert.deepEqual(a.get('plan/2').items,['nova']);
  assert.deepEqual(table.get('plan/2').data.items,['nova']);

  // Mais de 1000 registros chegam inteiros.
  for(let i=0;i<2500;i++)table.set('foods/f'+i,{path:'foods/f'+i,data:{name:'x',updatedAt:1},updated_at:1,synced_at:new Date(tick+=1).toISOString()});
  const d=device();await d.sync();
  assert.ok(d.get('foods/f2499'));

  // Campo em foco: o envio segue e a mudança de fora espera.
  const e=device();await e.sync();
  e.c.document.activeElement={tagName:'INPUT'};
  e.put('plan/5',{items:['do e']});
  table.set('plan/6',{path:'plan/6',data:{items:['de fora'],updatedAt:2},updated_at:2,synced_at:new Date(tick+=1000).toISOString()});
  await e.sync();
  assert.deepEqual(table.get('plan/5').data.items,['do e']);
  assert.equal(e.get('plan/6'),undefined);
  e.c.document.activeElement=null;await e.sync();
  assert.deepEqual(e.get('plan/6').items,['de fora']);

  // Outra conta no mesmo aparelho: nada é enviado.
  d.put('plan/1',{items:['de u1']});
  d.store.set('mt-cloud',JSON.stringify({...JSON.parse(d.store.get('mt-cloud')),user:'u2'}));
  const before=pushed;await d.sync();
  assert.equal(pushed,before);
  // Chave antiga, sem data, sobe e chega ao aparelho novo, sem entrar em mt-db.
  const ai=x=>x.c.aiConfig();
  const f=device(),g=device();f.c.aiSave({key:'sk-velha'});await f.sync();await g.sync();
  assert.equal(ai(g).key,'sk-velha');
  assert.ok(!g.store.get('mt-db').includes('sk-'));

  // Troca e exclusão chegam ao outro aparelho; a chave apagada não volta.
  g.c.aiSave({key:'sk-nova',keyAt:Date.now()+1000});await g.sync();await f.sync();
  assert.equal(ai(f).key,'sk-nova');
  f.c.aiSave({key:'',keyAt:Date.now()+2000});await f.sync();await g.sync();await f.sync();
  assert.equal(ai(g).key,'');
  assert.equal(aiRow.key,'');

  // Preferência local não gera envio; outra conta não recebe nem envia a chave.
  const sent=aiPushed;g.c.aiSave({auto:true});await g.sync();
  d.c.aiSave({key:'sk-u2',keyAt:Date.now()+3000});await d.sync();
  assert.equal(aiPushed,sent);
  console.log('OK');
})().catch(e=>{console.error(e);process.exitCode=1});
