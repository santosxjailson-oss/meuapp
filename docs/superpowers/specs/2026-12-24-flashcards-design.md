# Flashcards com revisão espaçada

## Intenção

Revisar em 1, 7 e 30 dias lei seca, prazos e exceções, dentro do Vireo. Hoje a agenda só vale para questões erradas.

## Objetivos

- Criar, editar e excluir cartões; importar de arquivo de texto.
- Revisar os cartões vencidos pela aba Estudo.

## Fora desta versão

- Gerar cartões com IA (proposta: depois).
- Ler `.apkg` ou exportar para o Anki.
- Biblioteca externa ou baralhos embutidos.

## Caminhos considerados

- **A. Cartões no app** (escolhido, com o layout aprovado): reaproveita agenda e sincronização.
- B. Exportar para o Anki: menor, mas a revisão sai do app e não segue 1/7/30.
- C. Os dois: soma dos custos.

## Dados

`study/c-<id>`: `{ topic, type, front, back, step, due, n, last }`

- `type`: `'lei'`, `'prazo'` ou `'excecao'`.
- Sincronização e cópia em JSON já cobrem a coleção `study`.

## Agenda

- Cartão novo entra com `step: 0` e `due` = amanhã.
- A revisão usa a função `answer()` de `ciclo.js`, sem mudá-la: "Acertei" leva a 7 e depois 30 dias, e então o cartão sai da fila; "Errei" volta para amanhã.
- Cartão que saiu da fila continua em "Meus cartões".

## Telas

- **Aba Estudo:** "Revisar hoje" mostra a contagem de questões e de cartões, com um botão para cada. "Meus cartões" mostra o total, com "Novo cartão", "Importar" e a lista para editar ou excluir (excluir tem "Desfazer").
- **Revisão:** frente com "Mostrar resposta"; verso com "Errei" e "Acertei", **sem o prazo nos botões**. Todos os vencidos, um por tela.
- **Início:** o aviso de revisão passa a contar questões e cartões (`dashboard.js`).

## Cadastro e importação

- Formulário: tópico, tipo, frente e verso (a fonte, como o artigo, vai no verso).
- Arquivo de texto: uma linha por cartão, separada por tabulação ou, na falta dela, pelo primeiro `;`. Linhas começadas por `#` são ignoradas e marcas HTML são removidas.
- Na importação a pessoa escolhe o tópico e o tipo do lote.
- Linha sem frente ou verso, ou longa demais (frente 500, verso 1500 caracteres), é recusada e contada no aviso. Frente repetida no mesmo tópico é ignorada.

## Restrições

As do `CLAUDE.md`: JavaScript puro, `esc()` em todo texto, data local, tokens de CSS, alvos de 44 px.

## Arquivos

`ciclo.js` (leitura do arquivo de texto), `estudo.js`, `dashboard.js`, `style.css` se faltar classe, `tests/estudo.cjs`, `HANDOFF.md`.

## A critério de quem implementar

Nomes de funções e detalhes de marcação, seguindo o padrão de `estudo.js`.
