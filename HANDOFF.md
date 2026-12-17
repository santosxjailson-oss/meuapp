# Meu treino: handoff

App pessoal de musculação, em português do Brasil. O usuário monta a ficha por dia da semana, registra cada série e acompanha a evolução das cargas.

## Estado atual

- Página única em HTML, CSS e JavaScript puro, sem dependências nem build.
- Os dados ficam no `localStorage` do navegador. Login, servidor e sincronização não existem nesta versão.
- A ficha inicial (`ficha.json`) só é lida se a chave `mt-db` ainda não existe. Não limpe os dados para atualizar a interface.

## Arquivos

| Arquivo | Conteúdo |
|---|---|
| `index.html` | Marcação |
| `tokens.css` | Tokens do design system: cores (claro e escuro), tipografia, espaço, raio, sombra, tamanhos, camadas e fallback sem vidro. Carregado antes de `style.css` |
| `style.css` | Componentes e layout, só com tokens: celular primeiro, desktop a partir de 900 px |
| `design-system.html` | Referência visual dos tokens e componentes, com troca de tema. Não é usada pelo app |
| `storage.js` | Leitura, gravação, backup e restauração. Ainda migra rascunhos antigos (chaves `meu-treino:`) |
| `app.js` | Telas de treino, fichas e evolução, edição, séries, histórico, descanso e relógio |
| `workout.js` | Cronômetro do treino, substituições, resumo, som, vibração e tela ligada. A duração exclui pausas |
| `dashboard.js` | Início, perfil, calendário e indicadores. Recordes são aumentos da maior carga anterior; a meta semanal é a quantidade de dias da ficha |
| `ficha.json` | Ficha inicial. Chave = dia da semana (0 = domingo, 1 = segunda) |
| `tests/flow.cjs`, `tests/smoke.py` | Testes com Playwright |

## Como rodar

Abra `index.html` pelo Live Preview do VS Code, ou sirva a pasta por HTTP. Não abra por `file://`. Use sempre o mesmo navegador, protocolo, host e porta, porque cada endereço tem seu próprio armazenamento.

Testes: `node tests/flow.cjs` (Playwright e Chrome) ou `python3 tests/smoke.py` (Playwright e Chromium). O Playwright não está instalado neste computador.

## Telas

| Rota | O que faz |
|---|---|
| início (sem rota) | Treino do dia, semana e números dos últimos 30 dias |
| `#treino` | Séries do dia com kg, repetições e conclusão; última marca; aviso de aumento de carga; descanso; cardio, esforço e observações |
| `#ficha` | Adicionar, editar, reordenar e excluir exercícios nos sete dias, com desfazer na exclusão |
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
    "sets": [{ "kg": 27.5, "reps": 10, "done": true }] }], "updatedAt": 1797455526218 }
```

- `reps` da ficha é texto: aceita `8–12`, `8–10/lado` e `30–45 s`.
- `kg` e `reps` da série são número ou `""`. A tela usa vírgula decimal; o dado salvo usa ponto.
- `rest` está em segundos. `alt` marca exercícios feitos de forma alternada no mesmo dia.
- `cardio` e `effort` são texto. `updatedAt` é em milissegundos e pode faltar na ficha inicial.

## Regras que devem ser mantidas

- No treino, só o exercício atual abre sozinho. Os outros abrem com um toque no nome (`openEx`).

1. **Preenchimento rápido:** marcar uma série vazia copia carga e repetições da última vez.
2. **Última vez:** busca a sessão anterior mais recente com o mesmo `id` ou o mesmo nome, ignorando maiúsculas.
3. **Aumentar a carga:** o aviso aparece quando a última sessão teve ao menos o número de séries atual, alguma com carga, e todas atingiram o topo da faixa. Não vale para exercícios por tempo.
4. **Descanso:** começa ao marcar a série e usa horário de término, então não atrasa com a aba em segundo plano.
5. **Ficha alterada:** exercícios sem registro seguem a ficha nova. Os já registrados são preservados. Treino concluído não muda.
6. **Data local:** nunca usar `toISOString()` para a data do treino.
7. **Gravação:** espera 400 ms sem alterações e grava tudo de uma vez a partir da cópia em memória (`mem`). Grava também ao ocultar ou fechar a página. Se falhar, repete a cada 5 s.
8. **Texto do usuário:** passar por `esc()` antes de entrar no HTML.
9. **Resultados guardados:** `memo` é descartado em `put()` e `loadRecords()`. Quem alterar `plan` ou `sess` precisa chamar `put()` logo em seguida.

## Interface

- Estética de vidro do iOS: fundo com cor suave, superfícies translúcidas com desfoque, cantos arredondados e verde só em ações e progresso. Temas claro e escuro.
- Prioridade para o celular, entrada rápida e poucos campos obrigatórios.
- No máximo três cards por linha no desktop e dois no celular.
- Sem ícones decorativos, emojis, contadores ou subtítulos redundantes.
- Barra de navegação inferior no celular e menu lateral fixo no desktop. Modais centralizados.
- Alvos de toque de 44 px, foco visível e respeito a `prefers-reduced-motion`.

## Limitações conhecidas

- Sem internet, a página não abre, porque ainda não há service worker.
- Os dados ficam só em um navegador; a cópia em JSON é o único backup.
- O gráfico agrupa pelo nome atual do exercício na ficha. Um exercício excluído e criado de novo com outro nome fica com o histórico separado.
- Não há semana de descarga automática. O plano prevê cortar 30% a 40% das séries na semana 9.
- Não há registro de peso e cintura.
- O histórico lista as 60 sessões mais recentes. O `localStorage` tem cerca de 5 MB, o que dá uns 4.000 treinos.
- Testado em Chromium, com dados de exemplo. Falta testar em Safari e em aparelho real.

## Próximos passos sugeridos

1. Tornar o app instalável e utilizável sem internet (PWA).
2. Definir onde publicar e qual será o login.
3. Criar o backend. Sugestão, ainda não aprovada pelo usuário: Supabase, com tabelas `plans` e `sessions`, e RLS limitando cada linha ao próprio `user_id`. A troca fica concentrada em `storage.js`.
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
- Antes de criar classe, use um componente existente: `.btn` (`.main`, `.red`), `.link`, `.card`, `.hero`, `.metrics`, `.days`, `.list`, `.set`/`.ok`, `.empty`, `dialog`, `#float`. Utilitários: `.m-0`, `.divided`.
- Estilo inline só para valor calculado em tempo de execução (largura do progresso, altura das barras).
- Pontos de quebra fixos: 380 px, 599 px e 900 px.
- Ao mudar tokens ou componentes, atualize `design-system.html`.
