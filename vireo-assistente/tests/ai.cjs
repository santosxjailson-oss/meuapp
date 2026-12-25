// Chamada à IA nos dois provedores, sem navegador nem chave real: node tests/ai.cjs
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'..','ai.js'),'utf8').replace(/\r/g,'');
const cut=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b));
// Só a configuração, a chamada e a leitura da resposta.
const code=(cut("const AI_STORE","export function aiSettings")+cut('/* chamada */','/* o que a IA devolve')).replace(/^export /gm,'');

let sent,reply,key;
const c={JSON,Error,AbortSignal,toast(){},addEventListener(){},localStorage:{getItem:()=>JSON.stringify({key})},
  fetch:async(url,o)=>{sent={url,headers:o.headers,body:o.body&&JSON.parse(o.body)};return reply}};
vm.createContext(c);vm.runInContext(code,c);
const ask=()=>vm.runInContext("aiAsk('t',{type:'object'},'sistema',{a:1})",c);
const ok=body=>({ok:true,json:async()=>body});

(async()=>{
  key='sk-ant-x';reply=ok({stop_reason:'end_turn',content:[{type:'thinking',thinking:''},{type:'text',text:'{"n":1}'}]});
  assert.equal((await ask()).n,1);
  assert.equal(sent.url,'https://api.anthropic.com/v1/messages');
  assert.equal(sent.headers['x-api-key'],key);
  assert.equal(sent.headers['anthropic-dangerous-direct-browser-access'],'true');
  assert.equal(sent.headers.Authorization,undefined);
  assert.equal(sent.body.system,'sistema');
  assert.equal(sent.body.output_config.format.type,'json_schema');
  reply=ok({stop_reason:'refusal',content:[]});await assert.rejects(ask(),/não completou/);
  reply={ok:false,status:400,text:async()=>'Your credit balance is too low'};await assert.rejects(ask(),/falta de crédito/);

  key='sk-proj-x';reply=ok({status:'completed',output:[{type:'message',content:[{type:'output_text',text:'{"n":2}'}]}]});
  assert.equal((await ask()).n,2);
  assert.equal(sent.url,'https://api.openai.com/v1/responses');
  assert.equal(sent.headers.Authorization,'Bearer '+key);
  assert.equal(sent.headers['x-api-key'],undefined);
  reply={ok:false,status:401,text:async()=>''};await assert.rejects(ask(),/recusou a chave/);
  // Antes de salvar: recusada não passa; sem resposta, passa com aviso.
  const check=k=>vm.runInContext('checkKey('+JSON.stringify(k)+')',c);
  reply=ok({});assert.equal(await check('sk-ant-nova'),'');
  assert.equal(sent.url,'https://api.anthropic.com/v1/models/claude-opus-5-6');
  reply={ok:false,status:401,text:async()=>''};await assert.rejects(check('sk-ant-ruim'),/O Claude recusou a chave/);
  reply={ok:false,status:529,text:async()=>''};assert.match(await check('sk-nova'),/sobrecarregado/);
  // Macros da dieta: tabela, medida caseira, valor informado, proporção, recálculo e sem correspondência.
  const table=[{name:'Arroz',qty:100,unit:'g',kcal:128,p:2.5,c:28,g:0.2,src:'TACO'}];
  const m={norm:x=>x.toLowerCase(),dieta:{candidates:async()=>table},obj(){},list(){},int:{},aiAsk:async(n,sc,sy,d)=>({choices:d.itens.map(i=>({id:i.id,choice:i.nome==='Nada'?-1:0}))})};
  vm.createContext(m);vm.runInContext(cut('/* Macros da dieta','/* diálogo: conversa').replace(/^export /gm,''),m);
  const it=(name,qty,unit,w,extra)=>({name,qty,unit,w,kcal:7,p:1,c:1,g:1,...extra});
  const items=[it('Arroz',150,'g',0),it('Concha',2,'concha',80),it('Lido',100,'g',0,{informado:true}),it('Whey',40,'g',0),it('Velho',100,'g',0,{recalcular:true}),it('Nada',10,'g',0)];
  m.meals=[{options:[{items}]}];m.known=[it('Lido',100,'g',0),it('Whey',30,'g',0,{kcal:120}),it('Velho',100,'g',0)];
  await vm.runInContext('aiMacros(meals,known)',m);
  assert.deepEqual(items.map(x=>[Math.round(x.kcal),x.src]),[[192,'TACO'],[205,'TACO'],[7,'informado'],[160,undefined],[128,'TACO'],[7,'estimativa']]);
  console.log('OK');
})().catch(e=>{console.error(e);process.exitCode=1});
