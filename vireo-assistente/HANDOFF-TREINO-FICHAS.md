# Handoff • Módulo Treino

**Estado** — Implementado em `vireo-assistente/` (falta rodar os testes com Playwright). Proposta original para o app web. Os trechos abaixo são sugestões parciais. Manter o Android anterior e o arquivo histórico fora deste trabalho.

## Resultado esperado

O menu inferior passa a ter Início, Treino, Dieta, Evolução e Perfil. Dentro de Treino, dois links alternam entre **Treinar** e **Minha ficha**. A pessoa escolhe um dia, consulta a programação, registra séries e volta à ficha sem perder o contexto.

| Treinar | Minha ficha |
| --- | --- |
| Data da sessão, dia da ficha, progresso e descanso | Semana completa, inclusive dias vazios |
| Carga anterior, séries, repetições ou tempo e histórico | Nome, séries, faixa de repetições, pausa, grupo, orientação e alternância |
| Menu por exercício para editar, substituir, mover, adicionar série ou remover | Criar, editar, ordenar, excluir e copiar para outro dia |
| Adicionar exercício, cardio, esforço, notas e conclusão | Treinar este dia ou retomar sessão existente |

O dia da ficha identifica a rotina. A data indica quando ela foi executada. Exemplo de uso para quinta-feira com a rotina de segunda selecionada — registrar na data de quinta e manter segunda como dia da ficha. Nunca converter uma simples troca de modo em início de treino.

## 1. Entregar primeiro a navegação

- Em `index.html`, remover apenas o link de Fichas dentro de `#nav`. Ajustar em `style.css` a distribuição para cinco itens e conferir o layout no celular.
- Conservar os hashes `#treino` e `#ficha` como modos internos. Isso preserva favoritos, Voltar do navegador e as condições de execução em `workout.js`. Manter `route()` e o despacho de `render()` em `app.js`.
- Substituir a atualização de `aria-current` no início de `render()` por uma chamada a `syncMainNav()`. Inserir `trainingModes()` no início do argumento `under` de `shell` em `treino()` e `ficha()`, inclusive no estado vazio. Usar Treino como título do módulo e manter o dia visível.

```js
function syncMainNav() {
  const main = view === 'ficha' ? 'treino' : view
  document.querySelectorAll('#nav a').forEach(a => {
    if (a.hash === '#' + main) a.setAttribute('aria-current', 'page')
    else a.removeAttribute('aria-current')
  })
}

function trainingModes() {
  const links = [['treino', 'Treinar'], ['ficha', 'Minha ficha']]
  return '<nav class="training-modes" aria-label="Modo de treino">' +
    links.map(([id, label]) =>
      '<a href="#' + id + '"' +
      (view === id ? ' aria-current="page"' : '') +
      '>' + label + '</a>'
    ).join('') + '</nav>'
}
```

```css
.training-modes { display: flex; gap: .5rem; }
.training-modes a {
  flex: 1;
  min-height: 44px;
  display: grid;
  place-items: center;
  color: inherit;
}
.training-modes [aria-current] {
  font-weight: 700;
  box-shadow: inset 0 -3px currentColor;
}
```

- Reutilizar `days(ORD)` nos dois modos. Em `treino()`, substituir o desvio automático para `pickDay()` quando o dia escolhido estiver vazio. Usar `pickDay()` só na seleção inicial. Sem itens e sem sessão salva, mostrar “Dia de descanso” e “Montar ficha” para o dia escolhido. Se houver sessão salva, permitir consultá-la mesmo com a ficha removida.
- Em `dashboard.js`, manter o atalho de retomada por chave. Em `workout.js`, revisar `launch(key)`, que hoje consulta os itens do dia civil para decidir se chama `begin()`. Para o botão explícito “Treinar este dia”, validar a rotina selecionada, usar a data de hoje, retomar a chave existente e abrir sessões concluídas sem reiniciá-las. Manter o comportamento de consulta histórica separado.
- Não zerar `restEnd`, a data nem o cronômetro ao mudar de modo. Ao trocar de dia, limpar a referência `cur` depois de garantir que as alterações anteriores foram enfileiradas. Conferir o foco após redesenhar.

## 2. Proteger a sessão antes de liberar edições

**Ponto crítico em app.js** — `open_()` recompõe exercícios de sessões abertas a partir de `items(day)` em cada renderização. Isso pode desfazer uma remoção temporária, mudar a ordem ou substituir o nome de um exercício já registrado. Uma cópia independente da rotina na sessão resolve esses casos.

Proposta de regra para o MVP — a primeira gravação fixa os exercícios daquela sessão. Até lá, a prévia acompanha a ficha. Em `open_()`, logo após atribuir `cur` e antes de reconstruir `entries`, substituir o retorno para sessões concluídas pelo trecho abaixo. Em `saveCur()`, marcar `cur.snapshotVersion = 1` antes de chamar `put`.

```js
if (cur.finished) return
if (f && Array.isArray(f.entries) &&
    (f.snapshotVersion === 1 || real(f) || f.entries.some(e => e.original || e.customSets))) {
  return
}
```

Para sessões antigas com atividade, preservar os registros existentes e marcar a versão apenas no próximo salvamento. Testar rascunhos legados vazios. Se uma sessão puder existir só com alterações de estrutura, verificar também os filtros de retomada do painel e `real()`. Evitar contar um rascunho sem séries como treino concluído. Ao reabrir um treino antigo, marcar a versão antes de renderizar.

| Origem da alteração | Destino |
| --- | --- |
| Minha ficha | Apenas `plan[day].items`. Mostrar que sessões já iniciadas mantêm sua programação. |
| Treinar → Somente hoje | Apenas `cur.entries`, incluindo ordem e séries extras. |
| Treinar → Hoje e próximos treinos | Alterar a sessão aberta e o item correspondente da ficha. |
| Consulta de data anterior | Usar “Somente nesta sessão”. Desabilitar aplicação permanente nesse contexto. |

## 3. Compartilhar o editor e as ações

Extrair de `editEx(i)` o formulário e a validação para uma função que receba valores iniciais e uma função de confirmação. Manter `esc()` nos campos. No menu do card, oferecer escolha de alcance antes de gravar. Cancelar não altera nada. Reutilizar `substitute(e)` para substituições temporárias e preservar `original`. Na cópia para outro dia, gerar novo `uid()`.

Exemplo de edição de parâmetros, sem troca de identidade. A ficha guarda a quantidade de séries como número e a sessão guarda uma lista. O exemplo recebe dados já validados pelo formulário.

```js
function editPrescription(index, fields, permanent = false) {
  if (!cur || cur.finished || cur.day !== day) return
  const entry = cur.entries[index]
  if (!entry) return
  const { sets, rest, reps, tip, alt } = fields
  if (!Number.isInteger(sets) || sets < 1 || sets > 12) return
  if (touched({ sets: entry.sets.slice(sets) })) {
    return toast('Há séries preenchidas. Mantenha essas séries.')
  }
  const source = items(day).find(p => p.id === entry.id)
  if (permanent && (cur.date !== today() || entry.original || !source)) {
    return toast('Edite a rotina em Minha ficha.')
  }
  const patch = { rest, reps, tip, alt: !!alt }
  const rows = Array.from({ length: sets }, (_, i) =>
    entry.sets[i] ?? { kg: '', reps: '', done: false }
  )
  Object.assign(entry, patch, { sets: rows, customSets: true })
  if (permanent) {
    Object.assign(source, patch, { sets })
    savePlan(day)
  }
  saveCur()
  render()
}
```

- Para substituições permanentes, implementar uma ação própria. Localizar a origem por `original || id`, criar uma nova identidade para o exercício diferente e iniciar séries vazias. Se houver registros preenchidos, manter o exercício anterior na sessão e oferecer adicionar o novo separadamente. Nunca transferir cargas automaticamente.
- Para reordenação, localizar os itens da ficha por ID. Os índices podem divergir da sessão. Se o item de referência for temporário, solicitar que a ordem permanente seja definida em Minha ficha.
- Bloquear exclusão de exercício com dados preenchidos sem confirmação explícita. Preservar a opção de desfazer. Impedir alterações em sessão concluída até a ação Reabrir.
- Em `storage.js`, preservar as chaves `plan/<dia>` e `sessions/<data>-<dia>`. As chamadas a `put()` entram na fila com atraso de 400 ms. Validar ambos os destinos antes de alterar qualquer um, testar falha de `flush()` e evitar mensagem de sucesso antes da confirmação de persistência. Conferir se exportação e restauração preservam o campo opcional.

## 4. Critérios de aceite

Executar a partir de `vireo-assistente/` com as dependências dos testes disponíveis. Ajustar `tests/flow.cjs` para selecionar os links internos explicitamente, pois o link de ficha sai do menu principal. Exemplo dentro do fluxo com a página `p` já carregada em Treinar.

```js
await p.locator('.training-modes a[href="#ficha"]').click()
await p.waitForSelector('.training-modes a[href="#ficha"][aria-current="page"]')
assert.equal(await p.locator('#nav a').count(), 5)
assert.equal(await p.locator('#nav [aria-current]').getAttribute('href'), '#treino')
```

```powershell
node tests/flow.cjs
node tests/dieta.cjs
python tests/smoke.py
```

- [ ] Abrir diretamente #ficha, voltar para Treinar e navegar pelo histórico do navegador. Um único item principal permanece ativo.
- [ ] Selecionar um dia vazio, criar exercício e treinar nesse dia sem trocar a rotina selecionada.
- [ ] Registrar carga e repetições, iniciar descanso, alternar modos e voltar. Conferir valores, avanço do relógio e progresso.
- [ ] Remover, adicionar e reordenar apenas hoje. Recarregar e conferir a sessão. Abrir outra data e conferir a ficha intacta.
- [ ] Alterar parâmetros permanentemente. Conferir sessão atual, próxima sessão e histórico concluído anterior.
- [ ] Editar a ficha durante sessão ativa. Conferir que os registros já iniciados permanecem iguais.
- [ ] Restaurar backup anterior, salvar e exportar novamente. Testar retomada, reabertura, Evolução e Dieta.
- [ ] Verificar em largura de 360 px, por teclado e com o cronômetro visível. Conferir foco, rótulos e ausência de sobreposição.

## Sequência de entrega

1. Navegação, seletor comum, estados vazios e atalhos com testes de rota.
2. Preservação de sessões e compatibilidade com backups antigos.
3. Editor compartilhado, menu de ações e alcance das mudanças.
4. Regressão completa e revisão no celular.

Deixar múltiplas fichas, arquivamento, biblioteca, ciclos e relatório semanal de volume para uma etapa posterior.
