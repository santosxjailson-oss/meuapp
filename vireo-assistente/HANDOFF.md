# Vireo: handoff

App pessoal de musculação, em português do Brasil. O usuário monta a ficha por dia da semana, registra cada série, acompanha a evolução das cargas anota a alimentação e estuda para concurso (com inglês em paralelo).

## Estado atual

- Página única em HTML, CSS e JavaScript puro (módulos ES). O Vite, na raiz do repositório, gera o `dist/`; o código também roda sem build.
- Os dados ficam no `localStorage` do navegador. Com login em Perfil, são copiados para o Supabase e sincronizados entre aparelhos (ver Nuvem). Sem login, o app funciona como antes.
- Publicado como site estático no Render: https://meu-treino-txnf.onrender.com (pasta `vireo-assistente`, atualiza a cada push na `main`).
- A ficha inicial (`ficha.json`) só é lida se a chave `mt-db` ainda não existe. Não limpe os dados para atualizar a interface.

## Arquivos

| Arquivo | Conteúdo |
|---|---|
| `index.html` | Marcação. Carrega só `cloud.js`, que importa os demais |
| `pwa/` | Manifest e ícones (logo do app: `icone-192/512` transparentes; `apple-touch-icon` e `icone-maskable` com fundo branco, porque iOS e Android preenchem a transparência; o `style.css` usa o `icone-192.png` ao lado do nome no cabeçalho e no menu) para instalar no celular (`start_url` = pasta do app). Não abre sem internet (o `sw.js` não faz cache). O `vite.config` copia a pasta e o `sw.js` para o `dist/` |
| `package.json` | Só declara os `.js` como módulos, para o `node --check` |
| `../vite.config.mjs` | Build, saída em `dist/` e porta 8765 |
| `tokens.css` | Tokens do design system: cores (claro e escuro), tipografia, espaço, raio, sombra, tamanhos, camadas e fallback sem vidro. Carregado antes de `style.css` |
| `style.css` | Componentes e layout, só com tokens: celular primeiro, desktop a partir de 900 px |
| `design-system.html` | Referência visual dos tokens e componentes, com troca de tema. Não é usada pelo app |
| `storage.js` | Leitura, gravação e exportação da cópia. Ainda migra rascunhos antigos (chaves `meu-treino:`) |
| `cloud.js` | Conta (card em Perfil) e sincronização com o Supabase, por REST e sem biblioteca |
| `login.js` | Tela de login: e-mail e senha (com "Mostrar senha"), abaixo o botão só com o ícone do Google (OAuth com PKCE, sem biblioteca), "Continuar sem conta" e, quando aberta por "Entrar" na Perfil, "Voltar" |
| `push.js`, `sw.js` | Aviso do fim do descanso com a tela bloqueada (Web Push, preferência `push`, só com conta). `app.js` chama `onRest()` sempre que o descanso começa, muda ou é cancelado; a RPC `rest_schedule` grava o horário em `rest_push` (uma linha por aparelho), o `pg_cron` chama a função `rest-push` a cada 5 s e ela envia um push sem corpo. Precisa do segredo `VAPID_JWK`; a chave pública fica em `push.js`, e trocar o par exige ativar o aviso de novo |
| `app.js` | Rotas, tela de evolução, ações das séries, histórico, descanso e relógio |
| `treino.js` | Módulo Treino: modos Treinar (`#treino`), Minha ficha (`#ficha`) e Evolução (`#evolucao`, tela em `app.js`), cartões de exercício, formulário de exercício e edição da sessão e da ficha |
| `imagens.js` | Liga o nome do exercício a duas fotos do [Free Exercise DB](https://github.com/yuhonas/free-exercise-db), carregadas pelo jsDelivr. Para outros exercícios, o formulário busca no catálogo completo (termos em português são traduzidos por `TERMS`) e grava o id em `img`, na ficha e na sessão. Sem escolha, vale o nome. **Direitos das imagens não confirmados** (ver README do projeto): revisar antes de publicar |
| Desenhos | Workout Guide (CC BY-SA 4.0, crédito obrigatório no cartão), três quadros. `DRAWINGS` liga os nomes da ficha; para os demais, a IA procura o equivalente. O cartão alterna Desenho/Foto (preferência em `mt-view`) |
| Imagens | `imageOf()`: escolha do usuário (`img`), nome conhecido e, por fim, achado da IA em `mt-images` (fora do backup). Sem correspondência e com chave salva, a IA procura no Free Exercise DB e depois no Wikimedia Commons (com autor e licença). O desenho do músculo é próprio, em `muscleMap()`. No cartão, tudo fica em "Ver execução", recolhido; as duas fotos alternam como animação (lado a lado com movimento reduzido) |
| `ai.js` | IA da OpenAI (API Responses, `gpt-6-luna`) ou do Claude (API Messages, `claude-opus-5-6`): o provedor sai do começo da chave (`sk-ant-` é Claude), então há uma chave por vez e a sincronização não muda. Ao salvar, a chave é conferida no provedor: recusada (401, 403, 404) não é salva; sem resposta, é salva com aviso. Com chave salva, o card mostra só o provedor e o fim dela, com "Trocar" e "Apagar" (com Desfazer); chave em Perfil (`mt-ai`, fora do backup), "Montar com IA" em Minha ficha e em Dieta → Plano (no bloco Refeições; "Com IA" quando o plano do dia está vazio, ao lado de "Importar" e "Adicionar", em uma linha), prévia, Aplicar e Desfazer. "Importar ficha" (Minha ficha, em `treino.js`) lê dia da semana + "nome 4x8-12 90s" sem IA; "Organizar com IA" aceita texto livre. Em "Importar dieta", "Organizar com IA" estrutura o texto colado (quantidade, unidade, peso da medida, calorias, opções). A chamada sai direto do navegador: antes de publicar para outras pessoas, mover a chave para um servidor Na Ficha e na Dieta, com chave, "Montar com IA" substitui "Importar" (texto colado é transcrito fielmente; a Ficha só muda os dias citados). Macros da IA na Dieta (`aiMacros`): valor escrito pelo usuário vale (origem "informado"); item já existente (mesmo nome e unidade) mantém os seus, na proporção da quantidade, salvo pedido de recálculo; novo é calculado pela tabela (ou alimento salvo) que a IA escolhe numa segunda chamada entre até 10 parecidos (`dieta.candidates`), usando os gramas (`qty`, ou `qty` × `w`); sem correspondência, fica a estimativa. A prévia mostra kcal e origem por item e o total por refeição. Na refeição pronta, com chave, "Adicionar com IA" (`aiReadFoods`) lê os alimentos escritos (ou, com o campo vazio, os itens só em texto), calcula os macros como na Dieta e os acrescenta à lista; só grava em "Salvar". Os "Montar com IA" são uma conversa num diálogo com rolagem própria: cada envio parte do rascunho anterior, nada é salvo antes de "Aplicar" (ou na hora, com aplicar automático) e fechar descarta a conversa. |
| `workout.js` | Cronômetro do treino, substituições, resumo, som, vibração e tela ligada. A duração exclui pausas |
| `dashboard.js` | Início, perfil, calendário e indicadores. Recordes são aumentos da maior carga anterior; a meta semanal é a quantidade de dias da ficha. No destaque do Início e no do Estudo, iniciar ou continuar é um botão de play ao lado do título. A logo (cabeçalho no celular, menu no desktop) leva ao Início. O estudo tem dois blocos fixos abaixo, "Questões do dia" (matéria e tópico do ciclo) e "Revisão" (questões e cartões vencidos), ambos abrindo direto a resolução (questões do bloco, ou a revisão: primeiro questões, depois cartões); sem nada pendente, só levam a `#estudo` |
| `dieta.js` | Aba Dieta: diário, plano, alimentos, metas e cálculo. Expõe `criarDieta(api)`, chamado em `app.js` |
| `estudo.js` | Aba Estudo (`#estudo`): tela, sessão, cronômetro e chamadas à IA |
| `ciclo.js` | Regras do Estudo sem tela: plano pronto (`BASE`), fila com peso, revisão, regra dos 70% e validação de questão. Fora da corrente de módulos |
| `icones.js`, `icones.json` | Biblioteca Lucide animada (ISC/MIT, licença dentro do JSON; mantenha). `await icone('bell', 22)` devolve o SVG e injeta o CSS uma vez; anima no hover/foco do botão ou link, ou dentro de `.anima`. Os ícones das telas (nav, check, sincronizar, mais) são cópias estáticas no HTML/JS, com o CSS no fim de `style.css`, para não baixar o JSON na abertura; `app.js` liga `.anima` por 2,4 s ao tocar, focar ou passar o ponteiro. Fora da corrente de módulos (sem dependências) |
| `taco.json` | 591 alimentos por 100 g: `[nome, kcal, proteína, carboidrato, gordura]` |
| `ficha.json` | Ficha inicial. Chave = dia da semana (0 = domingo, 1 = segunda) |
| `tests/flow.cjs`, `tests/smoke.py`, `tests/dieta.cjs` | Testes com Playwright |
| `tests/push.cjs` | Teste da função `rest-push`, só com Node, com servidor falso |
| `tests/sync.cjs` | Teste da sincronização, só com Node (`node tests/sync.cjs`), com servidor falso |
| `../supabase/` | Configuração da CLI e migrações do banco |

## Como rodar

Na raiz do repositório: `npm install` e `npm run dev` (http://localhost:8765). `npm run build` gera `dist/`; `npm run preview` serve o resultado. Também dá para servir esta pasta por HTTP sem build. Não abra por `file://`. Use sempre o mesmo navegador, protocolo, host e porta, porque cada endereço tem seu próprio armazenamento.

Testes, a partir de `vireo-assistente/`: `node tests/estudo.cjs`, `node tests/login.cjs` e `node tests/icones.cjs` (sem navegador), `node tests/flow.cjs` (Playwright e Chrome) ou `python3 tests/smoke.py` (Playwright e Chromium). O Playwright não está instalado neste computador.

### Módulos

A ordem de execução é `storage` → `dashboard` → `dieta` → `app` → `imagens` → `treino` → `workout` → `ai` → `estudo` → `cloud` → `login`. Há dependências circulares, então a primeira linha de cada módulo importa o anterior; um módulo novo entra nessa corrente (exceções: `icones.js` e `ciclo.js`, que não importam nada nem fazem nada ao carregar). Para alterar uma variável de outro módulo, use o `set…` exportado por ele. Arquivos de dados são lidos com `new URL('./x.json', import.meta.url)`.

## Telas

| Rota | O que faz |
|---|---|
| início (sem rota) | Visão do dia: cartão "Agora" com o primeiro item pendente e lista "Ainda hoje". Ordem: treino em andamento, refeição da hora (de 2 h atrás a 1 h à frente), revisão, treino do dia (ou convite para criar a ficha), bloco de estudo (sai depois de um concluído no dia), demais refeições e, em dia de descanso, a próxima ficha. Refeição fora da hora aparece no cartão como "Próxima refeição" ou "Refeição pendente"; "Registrar" abre essa refeição no Diário. Sem pendências: "Tudo feito por hoje". Semana e números de 30 dias ficam em Evolução e Estudo |
| `#treino` | Aba Treino, modo Treinar. Data no topo com o mesmo seletor da Dieta (`dayNav()` de `app.js`: setas ou calendário, até hoje; o dia da semana acompanha a data, salvo se não houver ficha nem registro). Séries do dia com kg, repetições e conclusão; última marca; adicionar, editar, mover, trocar e remover exercício (só hoje ou também nos próximos); o exercício avulso, mesmo fora da ficha, é incluído pela busca dos já usados, pelo catálogo do Free Exercise DB (a partir de 2 letras; nomes em inglês; precisa de internet) ou pelo nome digitado (ajustes para novos recolhidos), com desfazer, e também em dia de descanso ("Treinar avulso"); aviso de aumento de carga; descanso; cardio, esforço e observações; "Cancelar treino" (depois de iniciado e não concluído) pede confirmação, apaga a sessão do dia e oferece desfazer; o bloco de tempo (com botões só de ícone para adicionar exercício, iniciar/pausar e concluir, além do próximo exercício e do progresso) flutua embaixo, acima da nav, e o aviso de descanso aparece acima dele; ao marcar uma série a tela rola até a próxima, acima do descanso |
| `#ficha` | Aba Treino, modo Minha ficha. Adicionar, editar, reordenar e excluir exercícios nos sete dias, copiar para outro dia e treinar o dia escolhido na data de hoje, com desfazer na exclusão |
| `#dieta` | Diário (plano do dia, marcar refeição, ajustar, observações, últimos 7 dias) e Plano (metas, refeições, alimentos salvos) |
| `#estudo` | Próximo bloco do ciclo (resumo com cronômetro; perguntar e explicar de outro jeito na mesma conversa, guardada na memória por tópico até "Fechar"; uma questão por tela em blocos de 5, "Não sei", correção e reforço), revisão do dia, semana (tempo e acerto por matéria), caderno de questões (responder ou só as erradas), banca das questões, bancas e desempenho (por banca e matéria, com orientações da IA) e, na segunda aba do seletor no topo (Ciclo / Plano e desempenho), o painel (disciplina e tópico: acerto, tempo, situação e evolução; "Montar com IA") |
| `#evolucao` | Aba Treino, modo Evolução. Gráfico por exercício, indicadores, calendário, séries por semana (8 semanas) e histórico com ver, abrir e excluir |
| `#perfil` | Blocos recolhíveis (todos fechados ao abrir o app): Preferências, IA, Seus dados (exportar cópia em JSON; não há restauração pela tela) e Conta. Usam `fold()` de `app.js`, o mesmo da Dieta. O resumo de cada bloco mostra o estado atual; uma coluna em qualquer largura; "Sair" pede confirmação |

## Dados

Tudo fica no `localStorage`: a chave `mt-db` guarda ficha e sessões, com caminhos `data/users/local/lists/...`, e `mt-profile` guarda as preferências (inclusive `theme`: `light`, `dark` ou vazio para seguir o sistema, alternado pelo botão ao lado da logo: sistema, claro, escuro).

**`plan/<dia>`**

```json
{ "items": [{ "id": "d1e0", "name": "Supino reto com halteres", "sets": 4, "reps": "6–10", "rest": 90, "alt": false, "tip": "Pés firmes" }], "updatedAt": 0 }
```

**`sessions/<AAAA-MM-DD>-<dia>`**

```json
{ "date": "2026-12-16", "day": 3, "finished": false, "cardio": "10", "effort": "7", "note": "",
  "entries": [{ "id": "d3e0", "name": "Step-up em banco baixo", "reps": "8–10/lado", "rest": 75, "alt": false, "tip": "",
    "sets": [{ "kg": 27.5, "reps": 10, "done": true }] }], "snapshotVersion": 1, "updatedAt": 1797455526218 }
```

- `reps` da ficha é texto: aceita `8–12`, `8–10/lado` e `30–45 s`.
- `kg` e `reps` da série são número ou `""`. A tela usa vírgula decimal; o dado salvo usa ponto.
- `rest` está em segundos. `alt` marca exercícios feitos de forma alternada no mesmo dia.
- `cardio` e `effort` são texto. `updatedAt` é em milissegundos e pode faltar na ficha inicial.

**Dieta** (mesmos caminhos):

- `diet/plan`: `{ goal: {kcal,p,c,g}, meals: [{id,name,time,items:[{id,name,qty,unit,kcal,p,c,g}]}] }`
- `dietlog/<AAAA-MM-DD>`: `{ date, note, meals }`. Cada refeição tem ainda `done`, `own` (alterada no dia) e `skip` (oculta no dia).
- `foods/<id>`: `{ name, unit, qty, kcal, p, c, g, uses }`, com a última quantidade usada e o número de vezes. Com a busca vazia, aparecem os seis mais usados.

Uma refeição pode ter `options: [{id,name,items}]` e `option` (id da opção atual); `items` é sempre a cópia dessa opção. Item descrito em texto tem `text: true`, sem calorias. O plano pode ter `tips` (orientações).

`kcal`, `p`, `c` e `g` valem para a quantidade do item e podem ser `""`. A cópia em JSON inclui as três coleções.

**Estudo** (mesmos caminhos, coleção `study`):

- `study/plan`: `{ concurso, subjects: [{id,name,weight,english,topics:[{id,name}]}] }`. Sem o registro vale `BASE` (ciclo.js), que nunca é gravado ao abrir, para não apagar o plano de outro aparelho.
- `study/pos`: `{ n, ahead }`, posição no ciclo e matérias treinadas antes da vez (`advance`).
- `study/sum-<tópico>`: `{ what, rules, examples, traps }`.
- `study/log-…` guarda também `at` (hora da criação), usado para saber qual bloco é o último.
- `study/bancas`: `{ list: [{id,name,cargos}], sel }`. `id` vem do nome (`bancaId`; Cespe e Cebraspe são a mesma); `sel` é a banca escolhida (`''` = qualquer). Fica fora de `plan` para "Montar com IA" não apagar.
- `study/guia-<banca>`: `{ style, tips, date }`, orientações da IA.
- `study/q-<id>`: `{ banca?, topic, stem, options, answer, why, n, last, step, due, bad }`. Um registro por questão. `bad` = contestada, fora da revisão e do placar.
  - Questão importada de prova real (Caderno de questões → Importar questões): leva `source` (concurso, ano e número), `why` vazio e id fixo vindo do arquivo. Formato do arquivo: `{ full, subjects: [{name,weight,topics:[nome]}], questions: [{id,subject,topic,banca,source,stem,options,answer}] }`. `mergeBank` (ciclo.js) casa matéria e tópico pelo nome, cria o que faltar, recusa item inválido ou longo sem cortar e não apaga progresso ao reimportar. Matéria com `weight` 0 fica fora do ciclo; cada tópico pode ser aberto por "Estudar" em Plano e desempenho. Os tópicos de `subjects` entram mesmo sem questão. Com `full: true`, quando há novidade, os pesos passam a ser os do arquivo e o que não está nele sai do ciclo. O arquivo é pessoal e não entra na pasta publicada.
- `study/log-<data>-<id>`: `{ date, topic, secs, total, right, done }`.
- `study/c-<id>`: `{ topic, type, front, back, step, due, n, last }`, um flashcard (`type`: `lei`, `prazo` ou `excecao`). Criado à mão ou importado (Meus cartões → Importar) de texto com um cartão por linha, `frente<tab>verso` ou `frente;verso`; `#` no início é ignorado, marcas HTML saem, frente até 500 e verso até 1500 caracteres, frente repetida no tópico é ignorada (`parseCards`).

A cópia em JSON inclui `study`.

## Regras do estudo

1. Cada matéria aparece no ciclo `weight` vezes por volta; inglês tem peso 1 e sempre está no plano montado pela IA.
2. Questão errada volta em 1 dia; acertando as revisões, em 7 e 30 dias, e sai.
   Flashcard é diferente: todo cartão novo entra na fila para o dia seguinte (`newCard`) e segue a mesma sequência; ao sair da fila continua guardado. "Meus cartões" mostra só o total e os botões de criar e importar, sem listar os cartões (não há edição nem exclusão avulsa). A revisão de cartões não gera `log-` nem conta tempo.
3. A IA só é chamada depois de um toque; a resposta passa por `question()` ou `clean()` e por `esc()`. As questões são marcadas como geradas por IA.
4. O ciclo avança ao concluir o bloco. Um bloco conta no máximo 3 horas (meta mostrada: 50 min, inglês 15). Sair de `#estudo` ou ocultar a página pausa o cronômetro; voltar retoma.
5. Sem chave de IA, o que já foi salvo continua disponível, e cada tópico do plano pronto tem um resumo base em `resumos.json` (`{ <tópico>: { what, rules, examples, traps, fontes: [{nome,url}] } }`, escrito por IA, com link para conferência). Ele é só leitura, nunca vai para `mt-db`; o resumo salvo em `study/sum-<tópico>` vale mais, e com base a IA só gera resumo se a pessoa tocar em "Gerar com IA".
6. Questões de matérias que saíram do plano ficam no caderno, em "Outras".
7. Uma questão por tela, em blocos de 5 (os números no topo mostram o estado e permitem voltar). Nada é revelado nem gravado antes de "Corrigir"; "Corrigir agora" corrige só as já respondidas, sem fechar o bloco. "Não sei" conta como erro. Depois de corrigir, "Perguntar ao tutor" abre uma conversa sobre a questão (não fica salva).
8. O bloco do ciclo tem 10 questões. Se o último bloco concluído de um tópico ficou abaixo de 70% (`needsReview`), a matéria repete esse tópico com um reforço de 5; o reforço pedido no fim do bloco não avança o ciclo. A geração envia à IA os enunciados errados do tópico.
9. Com uma banca escolhida, o bloco do ciclo só usa e gera questões dela (e avança o ciclo normalmente), e o caderno é filtrado por ela. Com chave de IA, o caderno também oferece "Treinar" em cada matéria: é um bloco do ciclo, e a matéria treinada fora da vez é descontada quando a vez chegar. A revisão do dia, a semana e o painel usam todas. Questões sem `banca` aparecem em "Sem banca"; o desempenho é pela última resposta (`score`).
10. Painel (`progress`, ciclo.js): o acerto é o da última resposta; a evolução (8 últimas semanas por disciplina, 6 últimos blocos por tópico) vem dos blocos concluídos com respostas. Revisão e caderno não têm tópico no registro e ficam fora da evolução e do tempo por tópico (o tempo total os inclui). Tópicos fora do plano aparecem em "Outras". No topo, "Precisa de reforço" lista os tópicos abaixo de 70%, com "Treinar" (reforço de 5). Na disciplina, os tópicos iniciados têm linha própria e os demais aparecem juntos como botões. Cada tópico se preenche de aqua (`--progress-fill`, sem número) conforme a fração das questões salvas dele que já foram respondidas. Abrir o painel não grava nada.

## Nuvem

Projeto Supabase `ijzwkkxluoiemoklmyup`. A URL e a chave publicável ficam em `cloud.js` (são públicas; uma página sem build não lê arquivo `.env`). Chave secreta nunca vai para o código.

- Tabela `records (user_id, path, data, updated_at, synced_at)`: cada caminho de `mt-db` é uma linha. `data` nulo marca exclusão. RLS limita cada conta às próprias linhas; `anon` não tem acesso.
- `updated_at` é o relógio do aparelho. A alteração mais nova vence **o registro inteiro**; um gatilho impede que a mais antiga a substitua.
- `mt-outbox` guarda o que falta enviar, `mt-sync` a conta dona do aparelho e o ponto da última leitura, `mt-cloud` o login. Nada disso entra na cópia em JSON.
- Sincroniza ao abrir, depois de gravar, ao voltar a conexão ou a aba. Não aplica dados com diálogo aberto ou campo em foco.
- A tela de login abre quando não há conta nem a chave `mt-guest` (gravada por "Continuar sem conta"). Em Perfil, "Sair" e "Entrar" a abrem.
- Google: o provedor precisa estar ativo no Supabase e o endereço do app em Redirect URLs (`http://localhost:8765/**`, `https://meu-treino-txnf.onrender.com/`). O verificador PKCE fica em `sessionStorage` (`mt-pkce`). Com o cadastro desligado, só entra o Google com o mesmo e-mail de uma conta existente.
- `mt-profile` e `mt-images` ficam só no aparelho.
- Chave da IA (OpenAI ou Claude): com login, vai para a tabela `ai_keys (user_id, key, updated_at, synced_at)`, uma linha por conta, com RLS; `key` vazia marca exclusão e `keyAt` em `mt-ai` data a última troca. `aiauto` continua só no aparelho, e a chave não entra em `mt-db` nem na cópia em JSON. Sem login, fica só no aparelho.
- Não há tela de cadastro: a conta é criada no painel do Supabase, com o cadastro público desligado.
- Não use `supabase config push`: o `config.jsonc` gerado pode sobrescrever ajustes do projeto.

## Regras da dieta

1. Mudar o plano atualiza só refeições não marcadas nem alteradas.
2. Ajuste no Diário nunca altera o Plano.
3. Mudar a quantidade recalcula na proporção; mudar a unidade apaga os valores.
4. Calorias vazias são estimadas por 4 × proteína + 4 × carboidrato + 9 × gordura. Sem valor, o item fica "sem calorias" e a tela avisa.
5. As metas são definidas só na aba Plano (o Diário apenas as mostra). O formulário de metas mostra quanto os macros somam e a diferença para a meta.
6. `2.000` é dois mil; `2,5` e `2.5` são dois e meio.
7. O app não sugere metas, não diagnostica e não cobra. Passar da meta não muda a cor. A diferença aparece em texto neutro ("Restam X kcal", "X kcal acima da meta"), só para hoje.
8. Exclusões têm desfazer.
9. No Diário, só a próxima refeição não feita abre sozinha; as outras abrem pelo nome. No Plano todas começam fechadas; a recém-criada abre. Ações menos usadas (editar, opções, mudar só neste dia, excluir) ficam no menu ⋯ da refeição. "Mudar só neste dia" pede confirmação.
13. Cada refeição do Plano pode valer só em alguns dias da semana (`days`, números de `Date.getDay()`; sem o campo, todos). "Mudar só neste dia" separa uma cópia (`from` aponta a original) para que o diário não mostre as duas. A meta é a mesma todos os dias.
14. Medidas caseiras guardam `w` (gramas em 1 medida). Os pesos sugeridos em `MEASURES` (dieta.js) são aproximados, não vêm da TACO e são editáveis; o peso salvo pelo usuário tem prioridade.
11. "Copiar refeições de ontem" e "Repetir de ontem" copiam o que foi feito no dia anterior ao exibido, deixam a refeição por marcar, não sobrescrevem as já feitas, não alteram o Plano e têm desfazer.
12. A tela Início mostra o consumo de hoje e as refeições pendentes quando há meta de calorias ou refeições.
10. No formulário de alimento, a prévia de calorias e macros fica sempre visível; os campos ficam em "Editar valores manualmente" e abrem sozinhos quando é preciso preenchê-los (sem resultado na busca ou unidade trocada). O formulário tem duas telas: a 1ª escolhe a refeição (lista `select#dmeal`, só ao incluir) e o alimento (busca, resultado ou "Usar … como novo alimento"; busca sem resultado também avança); a 2ª conclui o cadastro (quantidade, unidade, valores) e tem "Trocar alimento" para voltar. Quantidade tem botões − e +, a unidade é uma lista (`select#du`) e as quantidades comuns são pílulas.
15. No Plano, escolher uma opção só muda a exibição; o Diário sugere a primeira. No Diário, tocar numa opção a escolhe e marca a refeição como feita (tocar de novo na opção escolhida desmarca); a opção escolhida aparece na linha de resumo da refeição feita. Isso não altera o Plano.
16. Com chave de IA, a Dieta não mostra "Importar": "Montar com IA" abre uma conversa que recebe tanto uma dieta colada (transcrita fiel, envio automático ao colar várias linhas) quanto pedidos e perguntas. A prévia "Sai/Entra" vale até "Aplicar". Sem chave, "Importar dieta" reconhece títulos "REFEIÇÃO n – Nome", "Opção X", uma linha por item e um bloco "Dicas". Itens em texto não entram na soma nem contam como "sem calorias".
17. Ao incluir um alimento no Diário dá para trocar a refeição; as que faltam no dia aparecem como "+ Nome", só são criadas ao adicionar o alimento e já nascem feitas. Em refeição existente e não marcada, o alimento só conta depois de marcá-la (intencional). O "+" ao lado de um alimento salvo o lança como da última vez e mantém o formulário aberto.

## Fonte dos alimentos

Tabela Brasileira de Composição de Alimentos (TACO), 4ª ed., NEPA/UNICAMP, 2011. A reprodução é permitida com citação da fonte: **mantenha o crédito na tela Plano.** Extraída do pacote npm `taco-br-mcp` 0.2.0 (MIT); só seis alimentos foram conferidos, contra a edição de 2006. Seis dos 597 ficaram de fora por não terem energia. "Traço" virou 0 e ausente virou `null`.

## Regras que devem ser mantidas

- No treino, só o exercício atual abre sozinho. Os outros abrem com um toque no nome (`openEx`).

1. **Preenchimento rápido:** marcar uma série vazia copia carga e repetições da última vez.
2. **Última vez:** busca a sessão anterior mais recente com o mesmo `id` ou o mesmo nome, ignorando maiúsculas.
3. **Aumentar a carga:** o aviso aparece quando a última sessão teve ao menos o número de séries atual, alguma com carga, e todas atingiram o topo da faixa. Não vale para exercícios por tempo.
4. **Descanso:** começa ao marcar a série e usa horário de término, então não atrasa com a aba em segundo plano.
5. **Ficha alterada:** a primeira gravação fixa os exercícios da sessão (`snapshotVersion: 1`); até lá, a tela segue a ficha. Mudanças em Minha ficha não alteram sessões iniciadas. Sessões antigas com atividade são preservadas e ganham o campo ao salvar.
10. **Alcance da edição em Treinar:** "Somente hoje" altera só a sessão. "Hoje e próximos treinos" altera também a ficha, e só existe na data de hoje para exercício que veio dela. Trocar de forma permanente cria um exercício novo, sem cargas copiadas. Exercício com registros não é trocado, e só é removido após confirmação.
6. **Data local:** nunca usar `toISOString()` para a data do treino.
7. **Gravação:** espera 400 ms sem alterações e grava tudo de uma vez a partir da cópia em memória (`mem`). Grava também ao ocultar ou fechar a página. Se falhar, repete a cada 5 s.
8. **Texto do usuário:** passar por `esc()` antes de entrar no HTML.
9. **Resultados guardados:** `memo` é descartado em `put()` e `loadRecords()`. Quem alterar `plan` ou `sess` precisa chamar `put()` logo em seguida.

## Interface

- Estética de vidro do iOS: fundo com cor suave e duas ondas no rodapé, mais altas à direita (verde e azul-água), que deslizam devagar e param com "reduzir movimento", superfícies translúcidas com desfoque, cantos arredondados e azul-água (Pantone 14-4812 Aqua Splash) só em ações e progresso (botão principal na cor pura, `--cta-bg`, com texto escuro; é a cor Pantone do ano 2027). Verde da logo (`--ok`) só em concluído: série marcada, exercício completo e linha do tempo. No tema escuro a logo do cabeçalho e do menu vira uma silhueta branca, sem fundo (`--logo-filter`). Temas claro e escuro.
- Prioridade para o celular, entrada rápida e poucos campos obrigatórios.
- No máximo três cards por linha no desktop e dois no celular.
- Sem ícones decorativos, emojis, contadores ou subtítulos redundantes.
- Barra de navegação inferior no celular e menu lateral fixo no desktop. Modais centralizados; na Dieta, até 599 px, viram painel inferior (`dialog.sheet`).
- Na Dieta, a ação principal fica num botão fixo acima da nav: "Registrar alimento" (abre na refeição de horário mais próximo; sem horários, ou em outro dia, na que corresponde à hora atual) no Diário e "Adicionar refeição" no Plano.
- Alvos de toque de 44 px, foco visível e respeito a `prefers-reduced-motion`.

## Limitações conhecidas

- Sem internet, a página não abre, porque ainda não há service worker.
- Sem login, os dados ficam só em um navegador; a cópia em JSON serve só de consulta: o app não a restaura.
- O mesmo registro editado em dois aparelhos sem internet não é mesclado.
- O gráfico agrupa pelo nome atual do exercício na ficha. Um exercício excluído e criado de novo com outro nome fica com o histórico separado.
- Não há semana de descarga automática. O plano prevê cortar 30% a 40% das séries na semana 9.
- Não há registro de peso e cintura.
- O histórico lista as 60 sessões mais recentes. O `localStorage` tem cerca de 5 MB, o que dá uns 4.000 treinos.
- Testado em Chromium, com dados de exemplo. Falta testar em Safari e em aparelho real.

- Na dieta: um plano único para todos os dias, sem medidas caseiras nem produtos de marca. Uma refeição do plano excluída no Diário só volta pelo "Desfazer".

## Próximos passos sugeridos

1. Tornar o app instalável e utilizável sem internet (PWA).
2. Revisar os direitos das fotos dos exercícios, já que o site é público.
3. Conferir a sincronização em dois aparelhos reais.
4. Avaliar, com o usuário: semana de descarga, peso e cintura.
5. Remover a migração das chaves `meu-treino:` quando nenhum navegador tiver mais dados antigos.

## Critérios de aceite da migração

- O teste de fumaça passa.
- Uma série marcada no celular aparece no computador com a mesma conta.
- Uma conta não lê nem altera dados de outra.
- Uma série marcada sem internet, com o app aberto, é salva quando a conexão volta.
- Nenhuma chave secreta vai para o código do navegador.

## Design system

- `tokens.css` é a única fonte de valores. Cor em hex só existe lá; `style.css`, HTML e JS usam `var(--token)`.
- Valor novo (cor, espaço, raio, sombra, tamanho) entra primeiro como token. Espaço usa `--sp-N`, onde N é o valor em px.
- Antes de criar classe, use um componente existente: `.btn` (`.main`, `.red`), `.link`, `.card`, `.hero`, `.metrics`, `.days`, `.list`, `.set`/`.ok`, `.empty`, `dialog` (`.sheet`), `#float`. Da Dieta: `.sum`/`.ring`/`.macros`, `.tl`/`.meal`, `.fab`, `.units`, `.stepper`, `.preview`. Recolhível (Dieta e Perfil): `.fold`, criado por `fold()`; na Perfil, o provedor de IA usa o controle segmentado `.days`. Utilitários: `.m-0`, `.divided`.
- Estilo inline só para valor calculado em tempo de execução (largura do progresso, altura das barras).
- Ícones: sempre da biblioteca (`icones.json`, pelo `icone()` de `icones.js`), inclusive os novos; nada de SVG desenhado à mão, emoji ou outra biblioteca. Tela que precisa do ícone sem esperar o JSON usa cópia fixa da saída de `icone()` (`ICON` em `icones.js`, `CHECK` em `app.js`, nav em `index.html`), com o CSS da animação no fim de `style.css`. Botão só com ícone leva `aria-label` e `title`.
- Cabeçalho: toda tela usa `shell(título, controle, menu, corpo)` de `app.js`, inclusive módulos novos; não monte `.top` à mão. A linha do título mede `--head-h` e o controle ao lado do título não pode passar disso, senão o menu desce só naquela tela.
- Pontos de quebra fixos: 380 px, 599 px e 900 px.
- Ao mudar tokens ou componentes, atualize `design-system.html`.
