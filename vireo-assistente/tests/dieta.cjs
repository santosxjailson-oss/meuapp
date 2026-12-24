// Teste de fumaça da aba Dieta. Execute com Node e Playwright a partir da raiz do projeto.
const { chromium }=require('playwright');
const assert=require('node:assert/strict');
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
  const total=()=>p.locator('#dkcal').innerText();
  await p.goto('http://localhost/#dieta');
  await click('[data-tab=plano]');

  // metas: "2.000" é dois mil, e a soma dos macros é conferida (valores fictícios)
  await click('[data-a=goal]');
  for(const [k,v] of Object.entries({kcal:'2.000',p:'150',c:'200',g:'60'}))await p.fill('#dg-'+k,v);
  assert.match(await p.innerText('#dsum'),/somam 1\.940 kcal/);
  await click('#df [type=submit]');

  // alimento da tabela, proporcional à quantidade
  await click('[data-a=newmeal]');await p.fill('#dn','Almoço');await p.fill('#dt','12:30');await click('#df [type=submit]');
  await click('[data-a=add]');await p.fill('#dn','arroz tipo 1 cozido');await click('[data-r]');await p.fill('#dq','150');
  assert.equal(await p.inputValue('#dv-kcal'),'192');
  await click('#df [type=submit]');

  // alimento próprio: calorias estimadas; texto não vira HTML
  await click('[data-a=add]');await p.fill('#dn','Whey <b>X</b>');await p.selectOption('#du','dose');await p.fill('#dq','1');
  for(const [k,v] of Object.entries({p:'24',c:'3',g:'2'}))await p.fill('#dv-'+k,v);
  await click('#df [type=submit]');
  assert.match(await p.innerText('.ex'),/Whey <b>X<\/b>/);
  assert.match(await p.innerText('.ex .head .mute'),/318 kcal/);

  // diário: só conta quando marcado; ajuste no dia não altera o plano
  await click('[data-tab=dia]');assert.equal(await total(),'0');
  await click('[data-a=done]');assert.equal(await total(),'318');
  assert.equal(await p.locator('[data-a=item]').first().isVisible(),false);
  await click('[data-a=toggle]');
  await click('[data-a=item]');await p.fill('#dq','100');await click('#df [type=submit]');
  assert.equal(await total(),'254');
  await click('[data-tab=plano]');assert.match(await p.innerText('.ex .head .mute'),/318 kcal/);
  await click('[data-tab=dia]');

  // excluir e desfazer
  await click('[data-a=item]');await click('#ddel');assert.equal(await total(),'126');
  await click('#undo');assert.equal(await total(),'254');

  await p.waitForTimeout(900);await p.reload();await p.waitForSelector('#dkcal');
  assert.equal(await total(),'254');
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),390);

  // salvos aparecem com a busca vazia; "adicionar outro" mantém o formulário aberto
  await click('[data-a=toggle]');await click('[data-a=add]');
  assert.equal(await p.locator('[data-r]').count(),2);
  await click('[data-r]');await click('#df [value=more]');
  assert.match(await p.innerText('#dsaved'),/adicionado/);
  await click('dialog [data-x]');

  // refeição excluída no dia continua no plano
  await click('[data-a=menu]');await click('dialog [data-a=delmeal]');assert.equal(await p.locator('.ex').count(),0);
  await click('[data-tab=plano]');assert.equal(await p.locator('.ex').count(),1);
  // ontem feito, hoje copiado sem marcar; setas e card da Início
  await click('[data-tab=dia]');await click('[data-a=prevday]');await click('[data-a=done]');
  await click('[data-a=nextday]');assert.equal(await p.locator('[data-a=nextday]').isDisabled(),true);
  await click('[data-a=copyday]');assert.equal(await p.locator('.ex').count(),1);assert.equal(await total(),'0');
  assert.match(await p.innerText('#dleft'),/Restam 2\.000 kcal/);
  await click('a[href="#inicio"]');assert.match(await p.innerText('#app'),/Almoço/);assert.match(await p.innerText('#dhome'),/Restam 2\.000 kcal/);assert.match(await p.innerText('#app'),/Questões do dia/);
  // plano por dia da semana e medidas caseiras
  await p.goto(p.url().replace(/#.*$/,'#dieta'));await click('[data-tab=plano]');
  const n=await p.locator('.ex').count();await click('[data-a=menu]');await click('dialog [data-a=asksplit]');await click('dialog [data-a=split]');assert.equal(await p.locator('.ex').count(),n);
  await click('[data-a=toggle]');await click('[data-a=add]');await p.fill('#dn','arroz tipo 1 cozido');await click('[data-r]');
  await p.selectOption('#du','colher');assert.equal(await p.inputValue('#dw'),'25');assert.equal(await p.inputValue('#dv-kcal'),'32');
  await p.fill('#dq','2');assert.equal(await p.inputValue('#dv-kcal'),'64');
  await p.fill('#dw','30');assert.equal(await p.inputValue('#dv-kcal'),'77');await click('#df .btn.main');
  assert.match(await p.innerText('.ex'),/2 colheres \(60 g\)/);
  // importação de texto com opções; o Diário troca de opção sem mexer no Plano
  await click('[data-a=import]');
  await p.fill('#dimp','REFEIÇÃO 1 – CAFÉ DA MANHÃ\nOpção A\n• 2 fatias de pão\nOPÇÃO B:\n - Iogurte <b>natural</b>\nDicas Extras:\n• Beba água');
  assert.match(await p.innerText('#dprev'),/Café da manhã: opções A, B/);
  await click('#dgo');assert.equal(await p.locator('.ex').count(),1);assert.equal(await p.inputValue('#dtips'),'• Beba água');
  await click('[data-tab=dia]');await click('.meal:has-text("Café da manhã") [data-a=toggle]');await click('.ex [aria-label="Opção B"]');
  assert.match(await p.innerText('.meal:has-text("Café da manhã") .list'),/Iogurte <b>natural<\/b>/);
  await click('[data-tab=plano]');assert.match(await p.innerText('.meal:has-text("Café da manhã") .list'),/2 fatias de pão/);
  // refeição pronta: monta uma vez, registra com um toque e desfaz
  await click('[data-fold=combos] summary');await click('[data-a=newcombo]');await p.fill('#dcn','Tapioca com queijo');
  await click('#dcadd');await p.fill('#dn','Goma de tapioca');await p.fill('#dv-kcal','240');await click('#df .btn.main');
  await click('#dcadd');await p.fill('#dn','Queijo coalho');await click('[data-new]');await p.fill('#dv-kcal','100');await click('#df .btn.main');
  assert.match(await p.innerText('dialog'),/2 itens, 340 kcal/);await click('#df .btn.main');
  const before=await p.locator('.ex [data-a=item]').count();
  if(!await p.locator('.ex [data-a=add]').isVisible())await click('[data-a=toggle]');
  await click('[data-a=add]');await p.fill('#dn','tapioca');await click('[data-r]');
  assert.equal(await p.locator('.ex [data-a=item]').count(),before+2);
  await click('#undo');assert.equal(await p.locator('.ex [data-a=item]').count(),before);
  await click('[data-a=menu]');await click('dialog [data-a=savecombo]');await p.fill('#dcn','Café');await click('#df .btn.main');
  await p.waitForTimeout(900);await p.reload();await p.waitForSelector('[data-fold=combos]');
  await click('[data-fold=combos] summary');assert.equal(await p.locator('[data-a=editcombo]').count(),2);
  assert.deepEqual(errors,[]);
  console.log('OK');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
