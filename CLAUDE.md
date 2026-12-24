# meuapp

O app ativo é `vireo-assistente/`. Antes de mudar qualquer coisa nele, leia [vireo-assistente/HANDOFF.md](vireo-assistente/HANDOFF.md): o arquivo descreve dados, telas e as regras que devem ser mantidas. `treino24-android/` (Capacitor) e `arquivo/` são versões antigas; só mexa nelas se for pedido.

## Regras do vireo-assistente

- Tudo em português do Brasil: interface, mensagens, commits e documentação.
- HTML, CSS e JavaScript puro, sem dependências, sem build e sem frameworks.
- Os dados ficam no `localStorage` (`mt-db`, `mt-profile`, `mt-ai`, `mt-images`). Nunca limpe `mt-db` para atualizar a interface: `ficha.json` só é lida quando a chave não existe.
- Não abra o app por `file://`; sirva a pasta por HTTP, sempre no mesmo endereço.
- Texto do usuário passa por `esc()` antes de entrar no HTML.
- Data do treino é local: nunca use `toISOString()` para ela.
- Quem altera `plan` ou `sess` chama `put()` logo em seguida.
- CSS usa só os tokens de `tokens.css`. Celular primeiro; alvos de toque de 44 px; respeitar `prefers-reduced-motion`.
- `taco.json` e `tbca.json` são bases de referência: não edite sem pedido explícito, e mantenha o crédito da TACO na tela Plano.
- Ao mudar comportamento, telas ou formato de dados, atualize o `HANDOFF.md`.

## Testes

A partir de `vireo-assistente/`: `node tests/flow.cjs`, `node tests/dieta.cjs` (Playwright + Chrome) ou `python3 tests/smoke.py`. O Playwright pode não estar instalado; se faltar, diga isso em vez de afirmar que os testes passaram.

Um hook do projeto (`.claude/hooks/check-syntax.js`) confere a sintaxe de cada `.js` e `.json` editado.
