# meuapp

O app ativo é `vireo-assistente/`. Antes de mudar qualquer coisa nele, leia [vireo-assistente/HANDOFF.md](vireo-assistente/HANDOFF.md): o arquivo descreve dados, telas e as regras que devem ser mantidas.

## Regras do vireo-assistente

- Tudo em português do Brasil: interface, mensagens, commits e documentação.
- HTML, CSS e JavaScript puro em módulos ES, sem frameworks. A única dependência é o Vite (build), na raiz.
- O código também precisa rodar sem build (o site publicado serve a pasta direto): sem importar pacotes, CSS ou JSON no JS; arquivos de dados via `new URL('./x.json', import.meta.url)`.
- Cada módulo começa importando o anterior para fixar a ordem de execução; não remova essa linha.
- Os dados ficam no `localStorage` (`mt-db`, `mt-profile`, `mt-ai`, `mt-images`). Nunca limpe `mt-db` para atualizar a interface: `ficha.json` só é lida quando a chave não existe.
- Não abra o app por `file://`; sirva a pasta por HTTP, sempre no mesmo endereço.
- Texto do usuário passa por `esc()` antes de entrar no HTML.
- Data do treino é local: nunca use `toISOString()` para ela.
- Quem altera `plan` ou `sess` chama `put()` logo em seguida.
- CSS usa só os tokens de `tokens.css`. Celular primeiro; alvos de toque de 44 px; respeitar `prefers-reduced-motion`.
- Ícone, inclusive novo, vem sempre da biblioteca Lucide animada (`icones.js`/`icones.json`): não desenhe SVG à mão, não use emoji nem outra biblioteca. Detalhes em "Design system" no `HANDOFF.md`.
- `taco.json` e `tbca.json` são bases de referência: não edite sem pedido explícito, e mantenha o crédito da TACO na tela Plano.
- Ao mudar comportamento, telas ou formato de dados, atualize o `HANDOFF.md`.

## Testes

A partir de `vireo-assistente/`: `node tests/flow.cjs`, `node tests/dieta.cjs` (Playwright + Chrome) ou `python3 tests/smoke.py`. O Playwright pode não estar instalado; se faltar, diga isso em vez de afirmar que os testes passaram.

Um hook do projeto (`.claude/hooks/check-syntax.js`) confere a sintaxe de cada `.js` e `.json` editado.
