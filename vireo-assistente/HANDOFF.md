# Meu treino: handoff

App pessoal de musculação, em português do Brasil. O usuário monta a ficha por dia da semana, registra cada série, acompanha a evolução das cargas e anota a alimentação.

## Estado atual

- Página única em HTML, CSS e JavaScript puro (módulos ES). O Vite, na raiz do repositório, gera o `dist/`; o código também roda sem build.
- Os dados ficam no `localStorage` do navegador. Com login em Perfil, são copiados para o Supabase e sincronizados entre aparelhos (ver Nuvem). Sem login, o app funciona como antes.
- Publicado como site estático no Render: https://meu-treino-txnf.onrender.com (pasta `vireo-assistente`, atualiza a cada push na `main`).
- A ficha inicial (`ficha.json`) só é lida se a chave `mt-db` ainda não existe. Não limpe os dados para atualizar a interface.

## Arquivos

| Arquivo | Conteúdo |
|---|---|
| `index.html` | Marcação. Carrega só `cloud.js`, que importa os demais |
| `package.json` | Só declara os `.js` como módulos, para o `node --check` |
| `../vite.config.mjs` | Build, saída em `dist/` e porta 8765 |
| `tokens.css` | Tokens do design system: cores (claro e escuro), tipografia, espaço, raio, sombra, tamanhos, camadas e fallback sem vidro. Carregado antes de `style.css` |
| `style.css` | Componentes e layout, só com tokens: celular primeiro, desktop a partir de 900 px |
| `design-system.html` | Referência visual dos tokens e componentes, com troca de tema. Não é usada pelo app |
| `storage.js` | Leitura, gravação, backup e restauração. Ainda migra rascunhos antigos (chaves `meu-treino:`) |
| `cloud.js` | Conta (card em Perfil) e sincronização com o Supabase, por REST e sem biblioteca |
| `app.js` | Rotas, tela de evolução, ações das séries, histórico, descanso e relógio |
| `treino.js` | Módulo Treino: modos Treinar (`#treino`) e Minha ficha (`#ficha`), cartões de exercício, formulário de exercício e edição da sessão e da ficha |
| `imagens.js` | Liga o nome do exercício a duas fotos do [Free Exercise DB](https://github.com/yuhonas/free-exercise-db), carregadas pelo jsDelivr. Para outros exercícios, o formulário busca no catálogo completo (termos em português são traduzidos por `TERMS`) e grava o id em `img`, na ficha e na sessão. Sem escolha, vale o nome. **Direitos das imagens não confirmados** (ver README do projeto): revisar antes de publicar |
| Desenhos | Workout Guide (CC BY-SA 4.0, crédito obrigatório no cartão), três quadros. `DRAWINGS` liga os nomes da ficha; para os demais, a IA procura o equivalente. O cartão alterna Desenho/Foto (preferência em `mt-view`) |
| Imagens | `imageOf()`: escolha do usuário (`img`), nome conhecido e, por fim, achado da IA em `mt-images` (fora do backup). Sem correspondência e com chave salva, a IA procura no Free Exercise DB e depois no Wikimedia Commons (com autor e licença). O desenho do músculo é próprio, em `muscleMap()`. No cartão, tudo fica em "Ver execução", recolhido; as duas fotos alternam como animação (lado a lado com movimento reduzido) |
| `ai.js` | IA da OpenAI (API Responses): chave em Perfil (`mt-ai`, fora do backup), "Montar com IA" em Minha ficha e em Dieta → Plano, prévia, Aplicar e Desfazer. "Importar ficha" (Minha ficha, em `treino.js`) lê dia da semana + "nome 4x8-12 90s" sem IA; "Organizar com IA" aceita texto livre. Em "Importar dieta", "Organizar com IA" estrutura o texto colado (quantidade, unidade, peso da medida, calorias, opções). A chamada sai direto do navegador: antes de publicar para outras pessoas, mover a chave para um servidor |
| `workout.js` | Cronômetro do treino, substituições, resumo, som, vibração e tela ligada. A duração exclui pausas |
| `dashboard.js` | Início, perfil, calendário e indicadores. Recordes são aumentos da maior carga anterior; a meta semanal é a quantidade de dias da ficha |
| `dieta.js` | Aba Dieta: diário, plano, alimentos, metas e cálculo. Expõe `criarDieta(api)`, chamado em `app.js` |
| `taco.json` | 591 alimentos por 100 g: `[nome, kcal, proteína, carboidrato, gordura]` |
| `ficha.json` | Ficha inicial. Chave = dia da semana (0 = domingo, 1 = segunda) |
| `tests/flow.cjs`, `tests/smoke.py`, `tests/dieta.cjs` | Testes com Playwright |
| `tests/sync.cjs` | Teste da sincronização, só com Node (`node tests/sync.cjs`), com servidor falso |
| `../supabase/` | Configuração da CLI e migrações do banco |

## Como rodar

Na raiz do repositório: `npm install` e `npm run dev` (http://localhost:8765). `npm run build` gera `dist/`; `npm run preview` serve o resultado. Também dá para servir esta pasta por HTTP sem build. Não abra por `file://`. Use sempre o mesmo navegador, protocolo, host e porta, porque cada endereço tem seu próprio armazenamento.

Testes, a partir de `vireo-assistente/`: `node tests/flow.cjs` (Playwright e Chrome) ou `python3 tests/smoke.py` (Playwright e Chromium). O Playwright não está instalado neste computador.

### Módulos

A ordem de execução é `storage` → `dashboard` → `dieta` → `app` → `imagens` → `treino` → `workout` → `ai` → `cloud`. Há dependências circulares, então a primeira linha de cada módulo importa o anterior; um módulo novo entra nessa corrente. Para alterar uma variável de outro módulo, use o `set…` exportado por ele. Arquivos de dados são lidos com `new URL('./x.json', import.meta.url)`.

## Telas

| Rota | O que faz |
|---|---|
| início (sem rota) | Treino do dia, semana e números dos últimos 30 dias |
| `#treino` | Aba Treino, modo Treinar. Séries do dia com kg, repetições e conclusão; última marca; adicionar, editar, mover, trocar e remover exercício (só hoje ou também nos próximos); o exercício avulso é incluído pela busca dos já usados (ajustes para novos recolhidos), com desfazer, e também em dia de descanso ("Treinar avulso"); aviso de aumento de carga; descanso; cardio, esforço e observações |
| `#ficha` | Aba Treino, modo Minha ficha. Adicionar, editar, reordenar e excluir exercícios nos sete dias, copiar para outro dia e treinar o dia escolhido na data de hoje, com desfazer na exclusão |
| `#dieta` | Diário (plano do dia, marcar refeição, ajustar, observações, últimos 7 dias) e Plano (metas, refeições, alimentos salvos) |
| `#evolucao` | Gráfico por exercício, indicadores, calendário, séries por semana (8 semanas) e histórico com ver, abrir e excluir |
| `#perfil` | Preferências, exportar e restaurar cópia em JSON |

## Dados

Tudo fica no `localStorage`: a chave `mt-db` guarda ficha e sessões, com caminhos `data/users/local/lists/...`, e `mt-profile` guarda as preferências.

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

`kcal`, `p`, `c` e `g` valem para a quantidade do item e podem ser `""`. A cópia em JSON inclui as três coleções; restaurar uma cópia sem elas mantém a dieta atual.

## Nuvem

Projeto Supabase `ijzwkkxluoiemoklmyup`. A URL e a chave publicável ficam em `cloud.js` (são públicas; uma página sem build não lê arquivo `.env`). Chave secreta nunca vai para o código.

- Tabela `records (user_id, path, data, updated_at, synced_at)`: cada caminho de `mt-db` é uma linha. `data` nulo marca exclusão. RLS limita cada conta às próprias linhas; `anon` não tem acesso.
- `updated_at` é o relógio do aparelho. A alteração mais nova vence **o registro inteiro**; um gatilho impede que a mais antiga a substitua.
- `mt-outbox` guarda o que falta enviar, `mt-sync` a conta dona do aparelho e o ponto da última leitura, `mt-cloud` o login. Nada disso entra na cópia em JSON.
- Sincroniza ao abrir, depois de gravar, ao voltar a conexão ou a aba. Não aplica dados com diálogo aberto ou campo em foco.
- Restaurar uma cópia envia tudo e apaga na nuvem o que a cópia não tem.
- `mt-profile`, `mt-ai` e `mt-images` ficam só no aparelho.
- Não há tela de cadastro: a conta é criada no painel do Supabase, com o cadastro público desligado.
- Não use `supabase config push`: o `config.jsonc` gerado pode sobrescrever ajustes do projeto.

## Regras da dieta

1. Mudar o plano atualiza só refeições não marcadas nem alteradas.
2. Ajuste no Diário nunca altera o Plano.
3. Mudar a quantidade recalcula na proporção; mudar a unidade apaga os valores.
4. Calorias vazias são estimadas por 4 × proteína + 4 × carboidrato + 9 × gordura. Sem valor, o item fica "sem calorias" e a tela avisa.
5. O formulário de metas mostra quanto os macros somam e a diferença para a meta.
6. `2.000` é dois mil; `2,5` e `2.5` são dois e meio.
7. O app não sugere metas, não diagnostica e não cobra. Passar da meta não muda a cor. A diferença aparece em texto neutro ("Restam X kcal", "X kcal acima da meta"), só para hoje.
8. Exclusões têm desfazer.
9. No Diário, só a próxima refeição não feita abre sozinha; as outras abrem pelo nome. No Plano todas começam fechadas; a recém-criada abre. Ações menos usadas (editar, opções, mudar só neste dia, excluir) ficam no menu ⋯ da refeição. "Mudar só neste dia" pede confirmação.
13. Cada refeição do Plano pode valer só em alguns dias da semana (`days`, números de `Date.getDay()`; sem o campo, todos). "Mudar só neste dia" separa uma cópia (`from` aponta a original) para que o diário não mostre as duas. A meta é a mesma todos os dias.
14. Medidas caseiras guardam `w` (gramas em 1 medida). Os pesos sugeridos em `MEASURES` (dieta.js) são aproximados, não vêm da TACO e são editáveis; o peso salvo pelo usuário tem prioridade.
11. "Copiar refeições de ontem" e "Repetir de ontem" copiam o que foi feito no dia anterior ao exibido, deixam a refeição por marcar, não sobrescrevem as já feitas, não alteram o Plano e têm desfazer.
12. A tela Início mostra o consumo de hoje e a próxima refeição quando há meta de calorias ou refeições.
10. No formulário de alimento, a prévia de calorias e macros fica sempre visível; os campos ficam em "Editar valores manualmente" e abrem sozinhos quando é preciso preenchê-los (sem resultado na busca ou unidade trocada). O formulário tem duas telas: a 1ª escolhe a refeição (lista `select#dmeal`, só ao incluir) e o alimento (busca, resultado ou "Usar … como novo alimento"; busca sem resultado também avança); a 2ª conclui o cadastro (quantidade, unidade, valores) e tem "Trocar alimento" para voltar. Quantidade tem botões − e +, a unidade é uma lista (`select#du`) e as quantidades comuns são pílulas.
15. No Plano, escolher uma opção só muda a exibição; o Diário sugere a primeira. No Diário, tocar numa opção a escolhe e marca a refeição como feita (tocar de novo na opção escolhida desmarca); a opção escolhida aparece na linha de resumo da refeição feita. Isso não altera o Plano.
16. "Importar dieta" reconhece títulos "REFEIÇÃO n – Nome", "Opção X", uma linha por item e um bloco "Dicas". Itens em texto não entram na soma nem contam como "sem calorias".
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

- Estética de vidro do iOS: fundo com cor suave, superfícies translúcidas com desfoque, cantos arredondados e verde só em ações e progresso. Temas claro e escuro.
- Prioridade para o celular, entrada rápida e poucos campos obrigatórios.
- No máximo três cards por linha no desktop e dois no celular.
- Sem ícones decorativos, emojis, contadores ou subtítulos redundantes.
- Barra de navegação inferior no celular e menu lateral fixo no desktop. Modais centralizados; na Dieta, até 599 px, viram painel inferior (`dialog.sheet`).
- Na Dieta, a ação principal fica num botão fixo acima da nav: "Registrar alimento" (abre na refeição de horário mais próximo; sem horários, ou em outro dia, na que corresponde à hora atual) no Diário e "Adicionar refeição" no Plano.
- Alvos de toque de 44 px, foco visível e respeito a `prefers-reduced-motion`.

## Limitações conhecidas

- Sem internet, a página não abre, porque ainda não há service worker.
- Sem login, os dados ficam só em um navegador; a cópia em JSON é o único backup.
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
- Antes de criar classe, use um componente existente: `.btn` (`.main`, `.red`), `.link`, `.card`, `.hero`, `.metrics`, `.days`, `.list`, `.set`/`.ok`, `.empty`, `dialog` (`.sheet`), `#float`. Da Dieta: `.sum`/`.ring`/`.macros`, `.tl`/`.meal`, `.fold`, `.fab`, `.units`, `.stepper`, `.preview`. Utilitários: `.m-0`, `.divided`.
- Estilo inline só para valor calculado em tempo de execução (largura do progresso, altura das barras).
- Pontos de quebra fixos: 380 px, 599 px e 900 px.
- Ao mudar tokens ou componentes, atualize `design-system.html`.
