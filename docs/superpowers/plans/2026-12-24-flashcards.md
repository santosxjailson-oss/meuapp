# Flashcards com revisão espaçada: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** criar, importar e revisar cartões de lei seca, prazos e exceções em 1, 7 e 30 dias.

**Architecture:** as regras puras ficam em `ciclo.js`; as telas em `estudo.js`; os cartões são registros `study/c-<id>`. A agenda usa o `answer()` que já existe.

**Tech Stack:** JavaScript puro em módulos ES, sem dependências novas.

**Spec:** `docs/superpowers/specs/2026-12-24-flashcards-design.md`

## Global Constraints

- Tudo em português do Brasil, inclusive commits.
- Sem pacotes nem imports de CSS/JSON no JS; não remover o primeiro import de cada módulo.
- Todo texto da pessoa passa por `esc()`. Data sempre local (`today()`), nunca `toISOString()`.
- Gravar sempre com `save(id,data)` de `estudo.js` (chama `put()`).
- CSS só com tokens de `tokens.css`; alvos de 44 px.
- Frente até 500 caracteres, verso até 1500. Botões "Errei" e "Acertei", sem prazo.
- Antes de começar: há mudanças sem commit em `estudo.js`, `dashboard.js` e outros. A pessoa precisa commitá-las (ou liberar), e o trabalho vai num branch, não em `main`.

## Review Focus

- Texto com `<` que não é marca HTML ("prazo < 10 dias"): fica intacto (teste na Task 1).
- Campo exportado pelo Anki entre aspas, com quebra de linha: vira um cartão só (Task 1).
- Arquivo com BOM e `\r\n`: não sobra caractere estranho (Task 1).
- Importar o mesmo arquivo duas vezes: nada duplica (Task 1).
- Cartão excluído em outro aparelho no meio da revisão: é pulado, sem erro (Task 3).

---

### Task 1: regras em `ciclo.js`

**Files:** Modify `vireo-assistente/ciclo.js`; Test `vireo-assistente/tests/estudo.cjs`

**Interfaces — Produces:**
- `newCard({topic,type,front,back}, today) -> {topic,type,front,back,step:0,due,n:0}`
- `parseCards(text, fronts=[]) -> {cards:[{front,back}], skipped:number, repeated:number}`; `fronts` são as frentes já existentes no tópico.

- [ ] **Step 1: teste que falha** (acrescentar `newCard,parseCards` ao import do teste)

```js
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
```

- [ ] **Step 2:** `node tests/estudo.cjs` (em `vireo-assistente/`). Esperado: falha, `newCard is not a function`.
- [ ] **Step 3:** implementar. `due` com `addDays(today,1)`. Separador: tabulação se a linha tiver, senão o primeiro `;`. Aspas só quando o campo começa com `"`. Remover apenas `</?letra...>`; `<br>` vira `\n`; decodificar `&nbsp; &lt; &gt; &amp;`.
- [ ] **Step 4:** mesmo comando. Esperado: `estudo ok`.
- [ ] **Step 5:** commit `Adiciona regras dos flashcards`.

### Task 2: cadastro e lista

**Files:** Modify `vireo-assistente/estudo.js`

**Interfaces — Consumes:** `newCard`. **Produces:** `cards()` (via `all('c-')`), `dueCards()` (`due&&due<=today()`, por data), `cardDialog(id?)`.

- [ ] **Step 1:** em `home()`, seção dobrável `fold('cartoes','Meus cartões',…)` com o total, "Novo cartão" e, por tópico, a frente de cada um com "Editar" e "Excluir".
- [ ] **Step 2:** `cardDialog`: tópico (`select` agrupado por matéria), tipo (Lei seca, Prazo, Exceção), frente e verso com `maxlength`. Novo grava `'c-'+uid()` com `newCard`; editar mantém `step`, `due` e `n`.
- [ ] **Step 3:** excluir com `save(id,null)` e `toast('Cartão excluído', desfazer)`.
- [ ] **Step 4:** conferir no navegador (servidor HTTP, celular): criar, editar, excluir, desfazer, recarregar.
- [ ] **Step 5:** commit `Adiciona cadastro de flashcards`.

### Task 3: revisão e Início

**Files:** Modify `vireo-assistente/estudo.js`, `vireo-assistente/dashboard.js`

**Interfaces — Consumes:** `dueCards()`, `answer()`. **Produces:** `studyToday() -> {review, cards, next}`.

- [ ] **Step 1:** estado próprio `let rc=null` (`{ids,i,show}`), separado de `s`: revisão de cartão não gera `log-` nem conta tempo. Tratar as ações antes do `else if(!s)return`.
- [ ] **Step 2:** "Revisar hoje" mostra "N questões · M cartões" e um botão para cada (só o que houver).
- [ ] **Step 3:** tela frente ("Mostrar resposta") e verso ("Errei", "Acertei"), como no layout aprovado, com "‹ Ciclo". Cada resposta grava `answer(card,right,today())`. Ids que sumiram são pulados. No fim, volta à aba com um aviso.
- [ ] **Step 4:** em `dashboard.js:66`, título "Revisar" e detalhe com as duas contagens (omitindo a zerada). `grep "Revisar questões" tests/` e ajustar o que houver.
- [ ] **Step 5:** conferir no navegador, temas claro e escuro. Para vencer um cartão, ajustar `due` só em dados de teste, numa origem sem dados reais.
- [ ] **Step 6:** `node tests/estudo.cjs` e commit `Adiciona revisão de flashcards`.

### Task 4: importação e documentação

**Files:** Modify `vireo-assistente/estudo.js`, `vireo-assistente/HANDOFF.md`

**Interfaces — Consumes:** `parseCards`, `newCard`.

- [ ] **Step 1:** botão "Importar" em "Meus cartões": diálogo com tópico, tipo e arquivo `.txt,.tsv,.csv`. Passar a `parseCards` as frentes do tópico.
- [ ] **Step 2:** `toast` com importados, repetidos e recusados, e "Desfazer" que remove o lote.
- [ ] **Step 3:** conferir no navegador importando o mesmo arquivo duas vezes.
- [ ] **Step 4:** no `HANDOFF.md`, registrar `study/c-<id>`, a regra da agenda dos cartões e o formato do arquivo.
- [ ] **Step 5:** `node tests/estudo.cjs`; `node tests/flow.cjs` se houver Playwright (senão, informar). Commit `Adiciona importação de flashcards`.
