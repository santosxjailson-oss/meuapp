// Execute com Node e Playwright a partir da pasta vireo-assistente.
const { chromium }=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
(async()=>{
 const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome'});
 try{
  const p=await browser.newPage({viewport:{width:390,height:844}});
  p.setDefaultTimeout(3500);
  await p.addInitScript(()=>localStorage.setItem('mt-guest','1'));
  const errors=[];
  p.on('pageerror',e=>{errors.push(e);console.error(e)});
  await p.route('http://localhost/**',route=>{
    const file=new URL(route.request().url()).pathname.substring(1)||'index.html';
    if(!/^[\w.-]+\.(js|css|html|json)$/.test(file))return route.abort();
    return route.fulfill({path:file});
  });
  const click=s=>p.locator(s).first().click();
  const nav=id=>click('a[href="#'+id+'"]');
  const check=async name=>{
    const width=p.viewportSize().width;
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width);
    if(process.env.PREVIEW)await p.screenshot({path:path.join(process.env.PREVIEW,name+'.png')});
  };
  await p.goto('http://localhost/');
  await p.waitForSelector('.hero');
  await check('inicio');
  await click('[data-a=launch]');
  await click('[data-day="1"]');
  await check('treino');
  await p.fill('#k0-0','27,5');await p.fill('#r0-0','10');await click('.ok');
  await click('[data-t="15"]');await click('[data-t="0"]');
  assert.equal(await p.evaluate(()=>Object.values(JSON.parse(localStorage['mt-db'])).filter(x=>x.startedAt).length),1);
  await click('[data-a=start]');
  assert.equal(await p.getAttribute('[data-a=start]','aria-label'),'Retomar treino');
  await click('[data-a=start]');
  await click('[data-e="1"] .toggle');await click('[data-e="1"] [data-a=swap]');
  await p.fill('#altName','Exercício alternativo');await click('#swap .main');
  await click('[data-e="2"] .toggle');await click('[data-e="2"] [data-a=more]');
  const n=await p.locator('.set[data-s]').count();
  await p.reload();await click('[data-day="1"]');
  assert.equal(await p.inputValue('#k0-0'),'27,5');
  assert.equal(await p.locator('.set[data-s]').count(),n);
  assert.equal(await p.innerText('[data-e="1"] h3'),'Exercício alternativo');
  assert.equal(await p.locator('#nav a').count(),5);
  // Ajuste só de hoje, com o formulário compartilhado.
  await click('[data-e="0"] [data-a=adjust]');await p.fill('#fp','33');await click('#exf .main');
  assert.match(await p.innerText('[data-e="0"]'),/pausa de 33 s/);
  // Exercício fora da ficha, vindo do catálogo (simulado): entra só hoje.
  await p.route('**/dist/exercises.json',r=>r.fulfill({json:[{id:'Cable_Crossover',name:'Cable Crossover',equipment:'cable',primaryMuscles:['chest']}],headers:{'access-control-allow-origin':'*'}}));
  const ficha=()=>p.evaluate(()=>JSON.stringify(Object.entries(JSON.parse(localStorage['mt-db'])).filter(([k])=>k.startsWith('plan/'))));
  const antes=await ficha();
  await click('[data-a=add]');await p.fill('#axq','crossover');await click('#axres [data-r]');
  assert.equal(await p.locator('.ex h3').last().innerText(),'Cable Crossover');
  await p.waitForTimeout(600);assert.equal(await ficha(),antes);
  await click('#undo');
  // Cancelar descarta o treino; Desfazer devolve.
  const gravado=async()=>{await p.waitForTimeout(600);return p.evaluate(()=>Object.keys(JSON.parse(localStorage['mt-db'])).some(k=>/sessions\/.*-1$/.test(k)))};
  p.once('dialog',d=>d.accept());await click('[data-a=cancel]');
  assert.equal(await gravado(),false);assert.equal(await p.inputValue('#k0-0'),'');
  await click('#undo');assert.equal(await gravado(),true);assert.equal(await p.inputValue('#k0-0'),'27,5');
  await click('[data-a=finish]');
  assert.match(await p.innerText('dialog'),/275 kg/);
  await click('dialog [data-x]');
  await nav('ficha');await click('[data-a=edit]');await p.fill('#fn','Supino novo');await click('#exf .main');
  await click('[data-a=new]');await p.fill('#fn','Teste');await click('#exf .main');
  assert.equal(await p.locator('[data-p]').count(),6);
  await nav('evolucao');await p.waitForSelector('#ctitle');
  assert.equal(await p.locator('#nav a[aria-current]').getAttribute('href'),'#treino');
  assert.match(await p.innerText('#ctitle'),/27,5 kg/);
  assert.equal(await p.locator('#exsel option').first().innerText(),'Supino novo');
  await p.selectOption('#per','7');await check('evolucao');
  await nav('perfil');await check('perfil');
  assert.equal(await p.locator('.profile>details:not([open])').count(),4);
  await click('[data-fold=data] summary');const downloaded=p.waitForEvent('download');await click('[data-a=backup]');
  const file=await (await downloaded).path();
  const buffer=fs.readFileSync(file);
  const data=JSON.parse(buffer);
  const sample=Object.values(data.sessions).find(x=>x.finished);
  for(let i=1;i<=12;i++){
    const dt=new Date(sample.date+'T12:00:00Z');
    dt.setUTCDate(dt.getUTCDate()-i);
    const s=structuredClone(sample);
    s.date=dt.toISOString().slice(0,10);
    s.entries[0].sets[0].kg=25;
    data.sessions[s.date+'-'+s.day]=s;
  }
  await p.evaluate(sessions=>{
    const db=JSON.parse(localStorage['mt-db']);
    for(const [k,v] of Object.entries(sessions))db['data/users/local/lists/sessions/'+k]=v;
    localStorage['mt-db']=JSON.stringify(db);
  },data.sessions);
  await p.reload();await p.waitForSelector('#app .card');
  await nav('treino');await nav('evolucao');await p.waitForSelector('#ctitle');
  assert.match(await p.innerText('#ctitle'),/Subiu 2,5 kg/);
  assert.equal(await p.locator('#chart circle').count(),13);
  await p.selectOption('#per','7');
  assert.equal(await p.locator('#chart circle').count(),7);
  assert.match(await p.innerText('#app'),/Recordes recentes/);
  for(const width of [320,1280]){
    await p.setViewportSize({width,height:850});
    for(const id of ['inicio','treino','ficha','evolucao','perfil']){
      await nav(id);await p.waitForSelector('a[href="#'+id+'"][aria-current]');await check(id+width);
    }
  }
  assert.deepEqual(errors,[]);
  console.log('OK');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
