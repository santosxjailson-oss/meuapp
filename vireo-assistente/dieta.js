import './dashboard.js'; // ordem de execução: não remova
import { ICON } from './icones.js';
import { aiButton, aiConfig, aiReadFoods, aiRound, aiTo, amountOf } from './ai.js';
/* Módulo Dieta do app Vireo. Expõe window.criarDieta(api); quem chama é o app.js.
   Não depende de bibliotecas. Todo texto do usuário passa por esc() antes de virar HTML. */
window.criarDieta = (api) => {
  const { esc, num, br, clone, uid, put, toast, dlg, shell, today, dm, iso, toD, render, check, fold, shift, dayNav } = api;
  const $ = (i) => document.getElementById(i);
  const stores = { diet: {}, dietlog: {}, foods: {}, combos: {} }; // espelho das coleções, preenchido por loadRecords (storage.js)
  const K = [['kcal', 'Calorias', 'kcal'], ['p', 'Proteína', 'g'], ['c', 'Carboidratos', 'g'], ['g', 'Gorduras', 'g']];
  const UNITS = ['g', 'ml', 'unidade', 'fatia', 'colher', 'concha', 'copo', 'dose', 'porção'];
  const MEALS = ['Café da manhã', 'Lanche da manhã', 'Almoço', 'Lanche da tarde', 'Pré-treino', 'Pós-treino', 'Jantar', 'Ceia'];
  // dias da semana na ordem de Date.getDay(); a tela começa na segunda
  const WD = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'], WDL = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'], ORDER = [1, 2, 3, 4, 5, 6, 0];
  // Pesos aproximados de medidas caseiras, em gramas. Não vêm da TACO: o usuário pode ajustar.
  const MEASURES = [
    [/^arroz.*cozido/, { colher: 25 }], [/^feijao.*cozido/, { colher: 20, concha: 80 }],
    [/^ovo, de galinha, inteiro/, { unidade: 50 }], [/^ovo, de galinha, clara/, { unidade: 33 }], [/^ovo, de galinha, gema/, { unidade: 17 }], [/^ovo, de codorna/, { unidade: 10 }],
    [/^pao, trigo, frances/, { unidade: 50 }], [/^pao.*forma/, { fatia: 25 }],
    [/^banana, prata/, { unidade: 70 }], [/^banana, nanica/, { unidade: 90 }], [/^banana, maca/, { unidade: 65 }], [/^maca, .*crua/, { unidade: 130 }], [/^laranja, .*crua/, { unidade: 140 }],
    [/^aveia/, { colher: 15 }], [/^acucar/, { colher: 12 }], [/^(azeite|oleo),/, { colher: 10 }], [/^(manteiga|margarina)/, { colher: 15 }],
    [/^queijo, (mozarela|prato)/, { fatia: 20 }], [/^queijo, minas, frescal/, { fatia: 30 }], [/^queijo, requeijao/, { colher: 30 }],
    [/^frango, peito, sem pele, (cozido|grelhado)/, { unidade: 100 }],
  ];
  // arquivo e sigla de cada tabela de composição (100 g: [nome, kcal, proteína, carboidrato, gordura])
  const SOURCES = [[new URL('./taco.json', import.meta.url), 'TACO'], [new URL('./tbca.json', import.meta.url), 'TBCA']];
  const PLURAL = { unidade: 'unidades', fatia: 'fatias', colher: 'colheres', concha: 'conchas', copo: 'copos', dose: 'doses', 'porção': 'porções' };
  let tab = 'dia', date = null, log = null, taco = null, planDay = null;
  const viewing = new Map(); // opção exibida no Plano; não muda a opção que o Diário sugere
  const opened = new Map(), mealKey = (id) => log.date + '-' + id; // refeições abertas ou fechadas à mão no Diário

  /* números */
  // "2.000" é dois mil; "2,5" e "2.5" são dois e meio
  const val = (s) => { s = String(s ?? '').trim(); return num(/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s) ? s.replace(/\./g, '') : s) ?? ''; };
  const r1 = (n) => Math.round(n * 10) / 10;
  const show = (n, k) => (k === 'kcal' ? Math.round(n) : r1(n)).toLocaleString('pt-BR');
  const est = (x) => (['p', 'c', 'g'].every((k) => x[k] === '' || x[k] == null) ? '' : Math.round(4 * (x.p || 0) + 4 * (x.c || 0) + 9 * (x.g || 0)));
  const sum = (meals) => { const t = { kcal: 0, p: 0, c: 0, g: 0, miss: 0, text: 0 }; meals.forEach((m) => m.items.forEach((x) => { K.forEach(([k]) => (t[k] += +x[k] || 0)); if (x.text) t.text++; else if (x.kcal === '') t.miss++; })); return t; };
  const norm = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

  /* medidas */
  const measure = (u) => u !== 'g' && u !== 'ml';
  const grams = (x) => (x?.unit === 'g' ? +x.qty || 0 : x?.w ? x.qty * x.w : 0);
  const amount = (x) => `${br(x.qty)} ${x.qty > 1 ? PLURAL[x.unit] || x.unit : x.unit}${x.w ? ` (${br(r1(x.qty * x.w))} g)` : ''}`;
  const suggestion = (name) => MEASURES.find(([re]) => re.test(norm(name)))?.[1] || {};
  // o peso que o usuário já salvou vale mais que a sugestão
  const weight = (name, unit) => (measure(unit) ? Object.values(stores.foods).find((f) => f.unit === unit && f.w && norm(f.name) === norm(name))?.w || suggestion(name)[unit] || '' : '');

  /* dias da semana: refeição sem "days" vale para todos */
  const applies = (m, w) => !m.days?.length || m.days.includes(w);
  const weekday = () => planDay ?? toD(today()).getDay();
  const repeats = (days) => { const off = ORDER.filter((d) => !days.includes(d)), on = ORDER.filter((d) => days.includes(d)); return off.length && off.length < 3 ? 'Exceto ' + off.map((d) => WD[d]).join(', ') : on.map((d) => WD[d]).join(', '); };
  const root = (m) => m.from || m.id; // cópias separadas por dia contam como a mesma refeição

  /* opções: meal.items é sempre a lista da opção em meal.option */
  const sync = (m) => { const o = m.options?.find((x) => x.id === m.option); if (o) o.items = clone(m.items); };
  const use = (m, id) => { if (!m.options?.length) return; const o = m.options.find((x) => x.id === id) || m.options[0]; m.option = o.id; m.items = clone(o.items); };
  const viewed = (m) => { if (tab !== 'plano' || !m.options) return m; const c = clone(m); use(c, viewing.get(m.id)); return c; };
  const textItem = (name) => ({ id: uid(), name, text: true, qty: 1, unit: 'porção', kcal: '', p: '', c: '', g: '' });
  const newOption = (name, items = []) => ({ id: uid(), name, items });
  const letter = (options) => [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].find((l) => !options.some((o) => o.name === l)) || String(options.length + 1);

  /* importação: títulos "REFEIÇÃO n – nome", "Opção X" e uma linha por item */
  const sentence = (s) => { if (s === s.toUpperCase()) s = s.toLowerCase(); return s.charAt(0).toUpperCase() + s.slice(1); };
  function parse(text) {
    const list = [], tips = [];
    let meal = null, option = null, inTips = false;
    for (const raw of String(text).split(/\r?\n/)) {
      const line = raw.trim();
      if (!line || /^[─━—–\-_=*]{3,}$/.test(line)) continue;
      if (/^(dicas|observa[çc][õo]es|orienta[çc][õo]es)\b.*:$/i.test(line)) { inTips = true; continue; }
      const head = line.match(/^(?:\d+\s*[).\-]\s*)?refei[çc][ãa]o(?![a-zà-ú])\s*(\d+|opcional)?\s*[–—:\-]?\s*(.*)$/i);
      const known = !head && MEALS.find((x) => norm(x) === norm(line.replace(/:$/, '')));
      if (head || known) {
        let name = known || head[2].trim(), time = '';
        const h = name.match(/\(?\b([01]?\d|2[0-3])[:h]([0-5]\d)\b\)?/);
        if (h) { time = h[1].padStart(2, '0') + ':' + h[2]; name = name.replace(h[0], ''); }
        name = sentence(name.replace(/^[\s–—:\-]+|[\s–—:\-]+$/g, '') || 'Refeição ' + (list.length + 1));
        if (head && /opcional/i.test(head[1] || '')) name += ' (opcional)';
        meal = { name: name.slice(0, 60), time, items: [], options: [] }; list.push(meal); option = null; inTips = false; continue;
      }
      if (inTips) { tips.push(line); continue; }
      if (!meal) continue;
      const opt = line.match(/^op[çc][ãa]o\s+([a-z]|\d{1,2})\s*(?:[:\-–—]\s*(.*))?$/i);
      const add = (t) => { const v = t.replace(/^[•·*\-–—]\s*/, '').trim(); if (v) (option || meal).items.push(textItem(v.slice(0, 400))); };
      if (opt) { option = newOption(opt[1].toUpperCase()); meal.options.push(option); if (opt[2]) add(opt[2]); }
      else add(line);
    }
    const meals = list.map(({ name, time, items, options }) => {
      const full = options.filter((o) => o.items.length);
      full.forEach((o) => (o.items = [...items.map((x) => ({ ...x, id: uid() })), ...o.items]));
      const m = { id: uid(), name, time, items };
      if (full.length) { m.options = full; use(m, full[0].id); }
      return m;
    }).filter((m) => m.items.length);
    return { meals, tips: tips.join('\n').slice(0, 4000) };
  }

  // resposta da IA → mesmo formato do importador de texto, conferindo cada campo
  function fromAI(out) {
    const clip = (v, max) => String(v ?? '').trim().slice(0, max);
    const item = (x) => {
      if (x.text) return textItem(clip(x.name, 400));
      const unit = UNITS.includes(x.unit) ? x.unit : 'porção', w = measure(unit) ? amountOf(x.w) : 0;
      return { id: uid(), name: clip(x.name, 80), qty: amountOf(x.qty) || 1, unit, ...(w ? { w } : {}), kcal: amountOf(x.kcal), p: amountOf(x.p), c: amountOf(x.c), g: amountOf(x.g), ...(x.src ? { src: x.src } : {}) };
    };
    const meals = (out.meals || []).slice(0, 20).map((m, i) => {
      const options = (m.options || []).slice(0, 26).map((o) => newOption(clip(o.name, 20), (o.items || []).slice(0, 40).map(item).filter((x) => x.name))).filter((o) => o.items.length);
      const days = [...new Set(m.days || [])].filter((n) => Number.isInteger(n) && n >= 0 && n <= 6);
      const meal = { id: uid(), name: clip(m.name, 60) || 'Refeição ' + (i + 1), time: /^([01]\d|2[0-3]):[0-5]\d$/.test(m.time) ? m.time : '', ...(days.length && days.length < 7 ? { days } : {}), items: options[0]?.items || [] };
      if (options.length > 1) { options.forEach((o) => (o.name ||= letter(options))); meal.options = options; use(meal, options[0].id); }
      return meal;
    });
    return { meals, tips: clip(out.tips, 4000) };
  }

  /* dados */
  const plan = () => stores.diet.plan || { goal: {}, meals: [] };
  const order = (a) => a.map((m, i) => [m, i]).sort(([a, i], [b, j]) => (a.time || '99').localeCompare(b.time || '99') || i - j).map(([m]) => m);
  const kept = (m) => m.done || m.own; // refeição que já pertence ao dia e não segue mais o plano
  function build(d) {
    const s = stores.dietlog[d], old = (s?.meals || []).filter(kept), used = new Set(old.map(root)), w = toD(d).getDay();
    return { date: d, note: s?.note || '', meals: order([...clone(old), ...clone(plan().meals).filter((m) => applies(m, w) && !used.has(root(m))).map((m) => ({ ...m, done: false, own: false }))]) };
  }
  const load = () => (log = build(date || today()));

  /* repetir o dia anterior: copia o que foi feito, sem marcar e sem mexer no que já está feito */
  const eaten = () => (stores.dietlog[shift(log.date, -1)]?.meals || []).filter((m) => m.done && !m.skip && m.items.length);
  const match = (list, m) => list.find((x) => x.id === m.id) || list.find((x) => norm(x.name) === norm(m.name));
  const foods = (m) => JSON.stringify(m.items.map((x) => [x.name, x.qty, x.unit, x.w, x.kcal, x.p, x.c, x.g]));
  const differs = (from) => { const to = match(log.meals, from); return !to || to.skip || (!to.done && foods(to) !== foods(from)); };
  function repeat(list) {
    const done = undoable(list.length > 1 ? 'Refeições copiadas' : 'Refeição copiada');
    list.forEach((from) => {
      const items = clone(from.items).map((x) => ({ ...x, id: uid() })), to = match(log.meals, from);
      const id = to?.id || uid();
      const choice = from.options ? { options: clone(from.options), option: from.option } : {};
      if (to) Object.assign(to, { items, ...choice, own: true, skip: false, done: false });
      else log.meals.push({ id, name: from.name, time: from.time, items, ...choice, done: false, own: true });
      opened.set(mealKey(id), true);
    });
    log.meals = order(log.meals); saveLog(); render(); done();
  }
  const saveLog = () => {
    date = log.date === today() ? null : log.date;
    const d = { date: log.date, note: log.note, meals: log.meals.filter(kept) };
    put('dietlog/' + log.date, d); stores.dietlog[log.date] = clone(d);
  };
  const savePlan = (p) => { p.meals = order(p.meals); stores.diet.plan = p; put('diet/plan', p); };
  const meals = () => (tab === 'plano' ? plan().meals.map(viewed) : log.meals);
  function change(id, fn) { // altera uma refeição do plano ou do dia aberto
    if (tab === 'plano') { const p = clone(plan()), m = p.meals.find((x) => x.id === id); if (m) { const chosen = m.option; use(m, viewing.get(id)); fn(m); sync(m); use(m, chosen); savePlan(p); } }
    else {
      const fresh = pending.find((x) => x.id === id);
      if (fresh && !log.meals.some((x) => x.id === id)) log.meals = order([...log.meals, { ...fresh, items: [], done: true, own: true }]);
      const m = log.meals.find((x) => x.id === id); if (m) { fn(m); sync(m); m.own = true; saveLog(); } }
    render();
  }
  function undoable(text) { // guarda o estado atual para o Desfazer
    const t = tab, p = clone(plan()), l = clone(log);
    return () => toast(text, () => { if (t === 'plano') savePlan(p); else { log = l; saveLog(); } render(); });
  }

  // separa o dia exibido numa cópia própria, para mudar só nele
  function split(id) {
    const done = undoable('Agora esta refeição muda só neste dia'), w = weekday(), p = clone(plan()), m = p.meals.find((x) => x.id === id);
    const days = m.days?.length ? m.days : ORDER;
    p.meals.push({ ...clone(m), id: uid(), from: root(m), days: [w] });
    m.days = days.filter((d) => d !== w);
    savePlan(p); render(); done();
  }

  /* tela: resumo do dia, refeições numa linha do tempo e um botão fixo para a ação principal */
  // Só informa a diferença; passar da meta não muda cor nem tom
  const left = (t, goal) => { const g = +goal.kcal || 0, n = Math.round(g - t.kcal); return !g ? '' : n > 0 ? `Restam ${show(n, 'kcal')} kcal` : n < 0 ? `${show(-n, 'kcal')} kcal acima da meta` : 'Meta de calorias atingida'; };
  const planLeft = (t, goal) => { const g = +goal.kcal || 0, n = Math.round(g - t.kcal); return !g ? '' : n > 0 ? `Faltam ${show(n, 'kcal')} kcal no plano deste dia` : n < 0 ? `O plano deste dia passa ${show(-n, 'kcal')} kcal da meta` : 'O plano deste dia bate a meta'; };
  const missing = (n, text) => (n ? `<p class="mute">${n === 1 ? '1 alimento está' : n + ' alimentos estão'} sem calorias, então o total está incompleto.</p>` : '') + (text ? '<p class="mute">Itens em texto não entram na soma.</p>' : '');
  const MORE = '<svg class="a-ellipsis" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle class="e1" pathLength="1" cx="12" cy="12" r="1"/><circle class="e2" pathLength="1" cx="19" cy="12" r="1"/><circle class="e3" pathLength="1" cx="5" cy="12" r="1"/></svg>';
  // anel de calorias: para em 100% e não muda de cor acima da meta
  let lastRing = 0; // anima só quando o valor muda, a partir do anterior
  const ring = (v, g) => { const pct = Math.min(100, Math.round(v / g * 100)), from = lastRing; lastRing = pct; return `<div class="ring" role="img" aria-label="${pct}% da meta de calorias"><svg viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="15.5" pathLength="100"/><circle class="on${from !== pct ? ' grow' : ''}" cx="18" cy="18" r="15.5" pathLength="100" stroke-dasharray="${pct} 100" style="--from:${from}"/></svg><span>${pct}%</span></div>`; };
  const macros = (t, goal) => `<dl class="macros">${K.slice(1).map(([k, n]) => `<div><dt><abbr title="${n}">${n.charAt(0)}</abbr></dt><dd>${show(t[k], k)}${+goal[k] ? `<span class="mute">/${show(+goal[k], k)}</span>` : ''} g</dd></div>`).join('')}</dl>`;
  const summary = (t, goal, main, sub, foot) => `<section class="card sum" aria-label="Resumo de calorias"><div class="sumrow">${+goal.kcal ? ring(t.kcal, +goal.kcal) : ''}<div class="sumk"><strong>${main}</strong>${sub ? `<span class="mute">${sub}</span>` : ''}</div>${macros(t, goal)}</div>${foot ? `<div class="sumfoot">${foot}</div>` : ''}${missing(t.miss, t.text)}</section>`;
  const openKey = (id) => (tab === 'plano' ? 'plano-' + id : mealKey(id)); // aberta ou fechada à mão, separado por aba
  const card = (m, next) => {
    const t = sum([m]), day = tab === 'dia', cur = day && m.id === next, open = opened.get(openKey(m.id)) ?? cur;
    const meta = [day && m.done && m.options && 'Opção ' + esc(m.options.find((o) => o.id === m.option)?.name), m.items.some((x) => !x.text) && show(t.kcal, 'kcal') + ' kcal', m.items.some((x) => !x.text) && show(t.p, 'p') + ' g de proteína', !day && (m.days?.length ? repeats(m.days) : 'Todos os dias')].filter(Boolean).join(' · ') || (m.items.length ? '' : 'Sem alimentos');
    const again = day && eaten().some((x) => match(log.meals, x)?.id === m.id && differs(x));
    return `<li class="${day && m.done ? 'done' : cur || (!day && open) ? 'now' : ''}"><article class="card ex meal${open ? ' open' : ''}${cur ? ' current' : ''}" data-m="${esc(m.id)}"><div class="head"><div><h3><button class="toggle" data-a="toggle" aria-expanded="${open}"><span>${esc(m.name)}${m.time ? ` <small>${esc(m.time)}</small>` : ''}</span></button></h3><p class="mute">${meta}</p></div>
      <button class="more" data-a="menu" aria-label="Mais ações de ${esc(m.name)}">${MORE}</button>${day && m.items.length ? `<button class="ok" data-a="done" aria-pressed="${!!m.done}" aria-label="${esc(m.name)} feita">${check}</button>` : ''}</div>
      <div class="exbody">${m.options ? `<div class="days opts" role="group" aria-label="Opções de ${esc(m.name)}">${m.options.map((o) => `<button data-opt="${esc(o.id)}" aria-pressed="${o.id === m.option}" aria-label="Opção ${esc(o.name)}">Opção ${esc(o.name)}</button>`).join('')}</div>` : ''}${m.items.length ? `<div class="list nested">${m.items.map((x) => x.text ? `<button data-a="item" data-i="${esc(x.id)}" aria-label="Editar ${esc(x.name)}"><span class="t">${esc(x.name)}</span></button>` : `<button data-a="item" data-i="${esc(x.id)}" aria-label="Editar ${esc(x.name)}"><span class="t">${esc(x.name)}<br><span class="mute">${esc(amount(x))}</span></span><span class="mute">${x.kcal === '' ? 'sem calorias' : show(x.kcal, 'kcal') + ' kcal'}</span></button>`).join('')}</div>` : ''}
      <div class="row"><button class="link" data-a="add">${ICON.plus} Alimento</button>${again ? `<button class="link" data-a="repeat">Repetir ${log.date === today() ? 'de ontem' : 'do dia anterior'}</button>` : ''}</div></div></article></li>`;
  };
  // seção recolhível; lembra se estava aberta enquanto o app está aberto
  function week() {
    const D = [];
    for (let i = 6; i >= 0; i--) { const d = toD(log.date); d.setDate(d.getDate() - i); const k = iso(d), t = sum((stores.dietlog[k]?.meals || []).filter((m) => m.done && !m.skip)); D.push([k, t]); }
    const on = D.filter(([, t]) => t.kcal); if (!on.length) return '';
    const g = +plan().goal?.kcal || 0, mx = Math.max(g, ...on.map(([, t]) => t.kcal)), avg = (k) => on.reduce((n, [, t]) => n + t[k], 0) / on.length;
    return fold('week', 'Últimos 7 dias', `média ${show(avg('kcal'), 'kcal')} kcal`, `<p>Média dos dias registrados: <strong>${show(avg('kcal'), 'kcal')} kcal</strong> e <strong>${show(avg('p'), 'p')} g de proteína</strong></p><div class="weeks kcal">${g ? `<hr class="goal" style="bottom:calc(var(--sp-24) + ${g / mx * 70}%)" aria-hidden="true">` : ''}${D.map(([k, t]) => `<div>${t.kcal ? `<b>${show(t.kcal, 'kcal')}</b>` : ''}<i style="height:${t.kcal ? Math.max(3, t.kcal / mx * 70) : 0}%"></i><span>${dm(k)}</span></div>`).join('')}</div>${g ? `<p class="mute">Linha tracejada: meta de ${show(g, 'kcal')} kcal</p>` : ''}`);
  }
  const fab = (a, text) => `<div class="fab"><button class="btn main" data-a="${a}">${text}</button></div>`;
  const section = (list, title, text) => {
    const day = tab === 'dia', next = day ? list.find((m) => !m.done)?.id : null, copy = day && eaten().some(differs);
    const empty = `<div class="card empty"><h2>${title}</h2><p>${text}</p><div class="row${day ? '' : ' tight'}">${day ? '' : aiButton('dieta') || '<button class="btn" data-a="import">Importar</button>'}<button class="btn main" data-a="newmeal">${day ? 'Adicionar refeição' : 'Adicionar'}</button></div></div>`;
    return `<section class="sec"><div class="head"><h2>Refeições</h2>${!day && list.length ? aiButton('dieta') : ''}${copy ? `<button class="link" data-a="copyday">Copiar ${log.date === today() ? 'de ontem' : 'do dia anterior'}</button>` : ''}</div>
      ${list.length ? `<ol class="tl">${list.map((m) => card(m, next)).join('')}</ol>${day ? `<div class="row"><button class="link" data-a="newmeal">${ICON.plus} Adicionar refeição</button></div>` : ''}` : empty}</section>`;
  };
  const firstLine = (s) => esc(String(s || '').split('\n')[0].slice(0, 48));
  const comboList = () => Object.entries(stores.combos).sort((a, b) => a[1].name.localeCompare(b[1].name, 'pt'));
  const comboInfo = (c) => (c.items.length === 1 ? '1 item' : c.items.length + ' itens') + (c.items.some((x) => !x.text) ? ', ' + show(sum([c]).kcal, 'kcal') + ' kcal' : '');
  function combos() {
    const C = comboList();
    const rows = C.map(([id, c]) => `<div><span class="t"><strong>${esc(c.name)}</strong><span class="mute">${comboInfo(c)}</span></span><button class="link" data-a="editcombo" data-c="${esc(id)}" aria-label="Editar ${esc(c.name)}">Editar</button><button class="link" data-a="delcombo" data-c="${esc(id)}" aria-label="Excluir ${esc(c.name)}">Excluir</button></div>`).join('');
    return fold('combos', 'Refeições prontas', C.length ? String(C.length) : 'Tapioca com queijo, cuscuz com ovo…', `${C.length ? `<div class="list nested">${rows}</div>` : '<p class="mute">Monte uma vez e registre tudo com um toque em Adicionar alimento.</p>'}<div class="row"><button class="link" data-a="newcombo">${ICON.plus} Criar refeição pronta</button></div>`);
  }
  function view() {
    load();
    const P = plan(), goal = P.goal || {}, g = +goal.kcal || 0, has = K.some(([k]) => +goal[k]);
    const tabs = `<div class="days" role="group" aria-label="Visualização">${[['dia', 'Diário'], ['plano', 'Plano']].map(([v, t]) => `<button data-tab="${v}" aria-pressed="${tab === v}">${t}</button>`).join('')}</div>`;
    const goalBtn = `<button class="link" data-a="goal">${has ? 'Editar metas' : 'Definir metas'}</button>`;
    if (tab === 'plano') {
      const w = weekday(), list = P.meals.filter((m) => applies(m, w)).map(viewed), t = sum(list);
      const picker = `<div class="days" role="group" aria-label="Dia da semana">${ORDER.map((d) => `<button data-wd="${d}" aria-pressed="${d === w}" aria-label="${WDL[d]}">${WD[d]}</button>`).join('')}</div>`;
      const F = Object.entries(stores.foods).sort((a, b) => a[1].name.localeCompare(b[1].name, 'pt'));
      const saved = `<div class="list nested">${F.map(([id, f]) => `<div><span class="t"><strong>${esc(f.name)}</strong><span class="mute">${esc(amount(f))}${f.kcal === '' ? '' : ', ' + show(f.kcal, 'kcal') + ' kcal'}</span></span><button class="link" data-a="delfood" data-f="${esc(id)}" aria-label="Excluir ${esc(f.name)} dos salvos">Excluir</button></div>`).join('')}</div>`;
      return shell('Dieta', P.meals.length && !aiConfig().key ? '<button class="btn" data-a="import">Importar dieta</button>' : '', tabs + picker, `${summary(t, goal, `${show(t.kcal, 'kcal')}${g ? ' / ' + show(g, 'kcal') : ''} kcal`, 'Total de ' + WDL[w], `<span class="mute">${planLeft(t, goal)}</span>${goalBtn}`)}
        ${section(list, P.meals.length ? 'Nenhuma refeição neste dia da semana' : 'Nenhuma refeição no plano', 'Cadastre as refeições que se repetem. Elas aparecem no Diário nos dias escolhidos, prontas para marcar.')}
        <div class="sec">${combos()}${P.tips != null ? fold('tips', 'Orientações', firstLine(P.tips), `<label>Texto das orientações<textarea id="dtips" maxlength="4000" rows="8">${esc(P.tips)}</textarea></label>`) : ''}${F.length ? fold('foods', 'Alimentos salvos', F.length === 1 ? '1 alimento' : F.length + ' alimentos', saved) : ''}</div>
        <p class="mute sec">Alimentos das tabelas TACO, 4ª ed., NEPA/UNICAMP, 2011, e TBCA, FoRC/USP (tbca.net.br).</p>${P.meals.length ? fab('newmeal', `${ICON.plus} Adicionar refeição`) : ''}`);
    }
    const M = log.meals.filter((m) => !m.skip), now = log.date === today(), eat = sum(M.filter((m) => m.done));
    const nav = dayNav(log.date, 'ddate');
    const main = `<b id="dkcal">${show(eat.kcal, 'kcal')}</b>${g ? ' / ' + show(g, 'kcal') : ''} kcal`;
    return shell('Dieta', nav, tabs, `${summary(eat, goal, main, now && g ? `<span id="dleft">${left(eat, goal)}</span>` : 'Consumido')}
      ${section(M, 'Nenhuma refeição neste dia', 'Adicione uma aqui ou monte sua rotina em Plano.')}
      <div class="sec">${combos()}${fold('note', 'Observações', firstLine(log.note) || 'Fome, água, refeição fora de casa', `<label>Anotação do dia<textarea id="dnote" maxlength="1000" placeholder="Fome, água, refeição fora de casa">${esc(log.note)}</textarea></label>`)}${week()}</div>
      ${fab('quick', `${ICON.plus} Registrar alimento`)}`);
  }

  /* dados de hoje para a tela Início; abrir a Dieta a partir dele mostra o diário de hoje */
  function agenda() {
    tab = 'dia'; date = null;
    const goal = plan().goal || {}, M = build(today()).meals.filter((m) => !m.skip), g = +goal.kcal || 0;
    if (!M.length && !g) return null;
    const t = sum(M.filter((m) => m.done)), meals = M.filter((m) => !m.done);
    const line = `<p class="mute">${show(t.kcal, 'kcal')} kcal${g ? ` de ${show(g, 'kcal')}. ${left(t, goal)}.` : ' consumidas.'}</p>${missing(t.miss, t.text)}`;
    return { meals, line };
  }
  const openPlan = () => { tab = 'plano'; };
  const openMeal = (id) => { tab = 'dia'; date = null; opened.set(today() + '-' + id, true); };

  /* formulários: painel inferior no celular, centralizado no desktop */
  dlg.addEventListener('close', () => { if (!dlg.open) dlg.classList.remove('sheet'); });
  const sheet = () => { dlg.classList.add('sheet'); if (!dlg.open) dlg.showModal(); };
  const actions = (del, more) => `<div class="row"><button class="btn main" type="submit">Salvar</button>${more ? '<button class="btn" type="submit" value="more">Salvar e adicionar outro</button>' : ''}<button class="btn" type="button" data-x>Cancelar</button>${del ? '<button class="btn red" type="button" id="ddel">Excluir</button>' : ''}</div>`;
  const field = (id, label, v, extra = '') => `<label>${label}<input id="${id}" inputmode="decimal" maxlength="8" autocomplete="off" value="${esc(br(v))}" ${extra}></label>`;
  const clean = (f) => f.addEventListener('input', (e) => { if (e.target.inputMode === 'decimal') { const c = e.target.value.replace(/[^\d.,]/g, ''); if (c !== e.target.value) e.target.value = c; } }, true);

  function goalForm() {
    const g = plan().goal || {};
    dlg.innerHTML = `<form method="dialog" id="df"><h2>Metas por dia</h2><div class="two">${K.map(([k, n, u]) => field('dg-' + k, `${n} (${u})`, g[k])).join('')}</div><p class="mute" id="dsum" role="status"></p>${actions()}</form>`;
    const f = $('df'), read = () => Object.fromEntries(K.map(([k]) => [k, val($('dg-' + k).value)]));
    const note = () => { const x = read(), e = est(x); $('dsum').textContent = e === '' ? 'Preencha só o que você acompanha.' : `Os macros somam ${show(e, 'kcal')} kcal.` + (x.kcal && Math.abs(e - x.kcal) > 25 ? ` São ${show(Math.abs(e - x.kcal), 'kcal')} kcal ${e > x.kcal ? 'acima' : 'abaixo'} da meta.` : ''); };
    clean(f); f.addEventListener('input', note); note();
    f.onsubmit = (e) => { e.preventDefault(); const p = clone(plan()); p.goal = read(); savePlan(p); dlg.close(); render(); };
    sheet();
  }
  function mealForm(m) {
    dlg.innerHTML = `<form method="dialog" id="df"><h2>${m ? 'Editar refeição' : 'Nova refeição'}</h2><label>Nome<input id="dn" required maxlength="60" list="dmeals" autocomplete="off" value="${esc(m?.name)}"></label><datalist id="dmeals">${MEALS.map((x) => `<option value="${x}">`).join('')}</datalist><label>Horário<input id="dt" type="time" value="${esc(m?.time)}"></label>${tab === 'plano' ? `<fieldset class="checks"><legend>Repete em</legend>${ORDER.map((d) => `<label><input type="checkbox" name="wd" value="${d}"${!m || applies(m, d) ? ' checked' : ''}>${WD[d]}</label>`).join('')}</fieldset><p class="mute" id="dwarn" role="status"></p>` : ''}${actions(m)}</form>`;
    $('df').onsubmit = (e) => {
      e.preventDefault(); const name = $('dn').value.trim(), time = $('dt').value; if (!name) return;
      const days = [...e.target.querySelectorAll('[name=wd]:checked')].map((x) => +x.value), some = days.length && days.length < 7;
      if (tab === 'plano') { if (!days.length) { $('dwarn').textContent = 'Escolha pelo menos um dia.'; return; } if (!days.includes(weekday())) planDay = days[0]; }
      dlg.close();
      if (m) return change(m.id, (x) => { x.name = name; x.time = time; if (tab === 'plano') { if (some) x.days = days; else delete x.days; } });
      const n = { id: uid(), name, time, items: [], ...(some ? { days } : {}) };
      opened.set(openKey(n.id), true);
      if (tab === 'plano') { const p = clone(plan()); p.meals.push(n); savePlan(p); } else { log.meals.push({ ...n, done: true, own: true }); saveLog(); }
      render();
    };
    if (m) $('ddel').onclick = () => { dlg.close(); removeMeal(m); };
    sheet();
  }
  // no Plano sai de todos os dias dela; no Diário fica oculta só neste dia
  function removeMeal(m) {
    const done = undoable(tab === 'plano' ? ((m.days?.length || 7) > 1 ? 'Refeição excluída de todos os dias dela' : 'Refeição excluída') : 'Refeição excluída deste dia');
    if (tab === 'plano') { const p = clone(plan()); p.meals = p.meals.filter((x) => x.id !== m.id); savePlan(p); }
    else { const x = log.meals.find((y) => y.id === m.id); x.skip = x.own = true; x.done = false; saveLog(); }
    render(); done();
  }
  // menu ⋯ da refeição, como painel de ações
  function menu(m) {
    const plano = tab === 'plano', w = weekday(), b = (a, t, red) => `<button type="button" class="act${red ? ' red' : ''}" data-a="${a}">${t}</button>`;
    const list = [b('meal', 'Editar refeição'), m.items.length && b('savecombo', 'Salvar como refeição pronta'), m.options && b('addtext', 'Adicionar texto'),
      plano && b('newopt', 'Nova opção'), plano && m.options && b('delopt', `Excluir opção ${esc(m.options.find((o) => o.id === m.option)?.name || '')}`),
      plano && (m.days?.length || 7) > 1 && b('asksplit', 'Mudar só na ' + WDL[w] + '<span class="mute">Pede confirmação</span>'),
      b('delmeal', plano ? 'Excluir refeição' : 'Excluir só deste dia', true)].filter(Boolean);
    dlg.innerHTML = `<div class="stk" data-m="${esc(m.id)}"><div class="sheethead"><div><h2>${esc(m.name)}</h2>${m.time ? `<p class="mute">${esc(m.time)}</p>` : ''}</div><button type="button" class="x" data-x aria-label="Fechar">${ICON.close}</button></div><div class="acts">${list.join('')}</div></div>`;
    const wire = () => dlg.querySelectorAll('[data-a]').forEach((el) => (el.onclick = () => {
      if (el.dataset.a === 'asksplit') {
        dlg.querySelector('.acts').outerHTML = `<p>A refeição passa a ter uma cópia própria na ${WDL[w]}. Mudanças nessa cópia não afetam os outros dias.</p><div class="row"><button type="button" class="btn main" data-a="split">Mudar só na ${WDL[w]}</button><button type="button" class="btn" data-x>Cancelar</button></div>`;
        return wire();
      }
      dlg.close(); click(el);
    }));
    wire(); sheet();
  }
  const newCombo = (items = []) => ({ id: uid(), name: '', items: clone(items).map((x) => ({ ...x, id: uid() })) });
  function comboForm(draft) {
    const old = stores.combos[draft.id];
    dlg.innerHTML = `<form method="dialog" id="df"><div class="sheethead"><h2>${old ? 'Editar refeição pronta' : 'Nova refeição pronta'}</h2><button type="button" class="x" data-x aria-label="Fechar">${ICON.close}</button></div>
      <label>Nome<input id="dcn" required maxlength="60" autocomplete="off" placeholder="Ex.: Tapioca com queijo" value="${esc(draft.name)}"></label>
      ${draft.items.length ? `<div class="list nested">${draft.items.map((x) => `<div><span class="t">${esc(x.name)}${x.text ? '' : `<span class="mute">${esc(amount(x))}${x.kcal === '' ? '' : ', ' + show(x.kcal, 'kcal') + ' kcal'}${x.src ? ', ' + esc(x.src) : ''}</span>`}</span>${x.text ? '' : `<button type="button" class="link" data-e="${esc(x.id)}" aria-label="Editar ${esc(x.name)}">Editar</button>`}<button type="button" class="link" data-r="${esc(x.id)}" aria-label="Remover ${esc(x.name)}">Remover</button></div>`).join('')}</div><p class="mute">Total: ${comboInfo(draft)}</p>` : '<p class="mute">Adicione os alimentos que fazem parte dela.</p>'}
      ${aiConfig().key ? `<label>Alimentos para a IA<textarea id="dcai" rows="3" maxlength="4000" placeholder="Ex.: 2 ovos, 1 pão francês e café com leite"></textarea></label><button type="button" class="btn" id="dcgo">Adicionar com IA</button><p class="mute">O texto e nomes parecidos dos seus alimentos salvos são enviados ${aiTo()}.</p>` : ''}<div class="row"><button type="button" class="link" id="dcadd">${ICON.plus} Alimento</button></div><p class="mute" id="dchint" role="status"></p>${actions(old)}</form>`;
    $('dcn').oninput = () => (draft.name = $('dcn').value);
    $('dcadd').onclick = () => foodForm(draft);
    if ($('dcgo')) $('dcgo').onclick = async () => {
      // Sem nada escrito, a IA calcula os itens que estão só em texto.
      const typed = $('dcai').value.trim(), loose = typed ? [] : draft.items.filter((x) => x.text);
      const text = typed || loose.map((x) => x.name).join('\n');
      if (!text) { $('dchint').textContent = 'Escreva os alimentos.'; return; }
      const form = $('df'), round = aiRound, button = $('dcgo');
      button.disabled = true; $('dchint').textContent = 'Lendo…';
      let out, error;
      try { out = await aiReadFoods(text); if (!out.items.length) throw Error('A IA não encontrou alimentos nesse texto.'); } catch (err) { error = err; }
      // Diálogo fechado ou refeito durante a espera: a resposta é descartada.
      if (round !== aiRound || !form.isConnected) return;
      if (error) { button.disabled = false; $('dchint').textContent = error.message; return; }
      draft.items = [...draft.items.filter((x) => !loose.includes(x)), ...out.items];
      draft.name ||= out.name;
      comboForm(draft);
      $('dchint').textContent = out.warning || 'Confira os alimentos antes de salvar.';
    };
    dlg.querySelectorAll('[data-e]').forEach((b) => (b.onclick = () => foodForm(draft, draft.items.find((x) => x.id === b.dataset.e))));
    dlg.querySelectorAll('[data-r]').forEach((b) => (b.onclick = () => { draft.items = draft.items.filter((x) => x.id !== b.dataset.r); comboForm(draft); }));
    $('df').onsubmit = (e) => {
      e.preventDefault(); const name = draft.name.trim(); if (!name) return;
      if (!draft.items.length) { $('dchint').textContent = 'Adicione pelo menos um alimento.'; return; }
      const c = { name, items: clone(draft.items), uses: old?.uses || 0 };
      put('combos/' + draft.id, c); stores.combos[draft.id] = clone(c); dlg.close(); render(); toast('Refeição pronta salva');
    };
    if (old) $('ddel').onclick = () => { dlg.close(); removeCombo(draft.id); };
    sheet();
  }
  function removeCombo(id) {
    const old = clone(stores.combos[id]); delete stores.combos[id]; put('combos/' + id, null); render();
    toast('Refeição pronta excluída', () => { stores.combos[id] = old; put('combos/' + id, old); render(); });
  }
  // lança todos os itens da refeição pronta de uma vez; "replaces" é o item em texto que ela substitui
  function addCombo(mealId, id, replaces) {
    const c = stores.combos[id], done = undoable(c.name + ' adicionado');
    c.uses = (c.uses || 0) + 1; put('combos/' + id, c);
    change(mealId, (m) => { m.items = [...m.items.filter((y) => y.id !== replaces), ...clone(c.items).map((x) => ({ ...x, id: uid() }))]; });
    done();
  }
  function textForm(mealId, it) {
    dlg.innerHTML = `<form method="dialog" id="df"><h2>${it ? 'Editar item' : 'Adicionar texto'}</h2><label>Item<textarea id="dtx" required maxlength="400">${esc(it?.name)}</textarea></label>${it ? '<button class="link" type="button" id="dswap">Trocar por alimento com calorias</button>' : ''}${actions(it)}</form>`;
    $('df').onsubmit = (e) => {
      e.preventDefault(); const name = $('dtx').value.trim(); if (!name) return; dlg.close();
      change(mealId, (m) => { const x = m.items.find((y) => y.id === it?.id); x ? (x.name = name) : m.items.push(textItem(name)); });
    };
    if (it) {
      $('ddel').onclick = () => { const done = undoable('Item excluído'); dlg.close(); change(mealId, (m) => (m.items = m.items.filter((y) => y.id !== it.id))); done(); };
      $('dswap').onclick = () => { dlg.close(); foodForm(mealId, null, it.name, it.id); };
    }
    sheet();
  }
  function importForm() {
    const n = plan().meals.length;
    dlg.innerHTML = `<form method="dialog" id="df"><h2>Importar dieta</h2><label>Texto da dieta<textarea id="dimp" rows="8" maxlength="30000" placeholder="REFEIÇÃO 1 – Café da manhã&#10;Opção A&#10;• 2 fatias de pão integral"></textarea></label><p class="mute">Com uma chave de IA em Perfil, a IA lê e organiza o texto.</p><div id="dprev" role="status"></div>${n ? `<fieldset class="checks"><label><input type="checkbox" id="drep" checked>Substituir ${n === 1 ? 'a refeição atual' : 'as ' + n + ' refeições atuais'} do plano</label></fieldset>` : ''}<div class="row"><button class="btn main" type="submit" id="dgo" disabled>Salvar</button><button class="btn" type="button" data-x>Cancelar</button></div></form>`;
    let found = { meals: [], tips: '' };
    const items = (list) => `<ul>${list.map((x) => `<li>${x.text ? esc(x.name) : `${esc(amount(x))} de ${esc(x.name)}, ${show(x.kcal, 'kcal')} kcal`}</li>`).join('')}</ul>`;
    const preview = () => {
      $('dgo').disabled = !found.meals.length;
      $('dprev').innerHTML = found.meals.length ? found.meals.map((m) => `<details><summary>${esc(m.name)}: ${m.options ? 'opções ' + m.options.map((o) => esc(o.name)).join(', ') : m.items.length + ' itens'}</summary>${m.options ? m.options.map((o) => `<p><strong>Opção ${esc(o.name)}</strong></p>${items(o.items)}`).join('') : items(m.items)}</details>`).join('') + (found.tips ? '<p class="mute">Orientações reconhecidas.</p>' : '') : $('dimp').value.trim() ? '<p class="mute">Nenhuma refeição reconhecida. Comece cada uma com "REFEIÇÃO 1 – Nome"</p>' : '';
    };
    $('dimp').oninput = () => {
      found = parse($('dimp').value); preview();
    };
    $('df').onsubmit = (e) => {
      e.preventDefault(); if (!found.meals.length) return;
      const done = undoable('Dieta importada'), p = clone(plan());
      p.meals = [...($('drep')?.checked ? [] : p.meals), ...found.meals];
      if (found.tips) p.tips = found.tips;
      viewing.clear(); dlg.close(); savePlan(p); render(); done();
    };
    sheet();
  }
  // tabelas de composição, na ordem de prioridade da busca; se uma não carregar, as outras seguem valendo
  const source = ([file, src]) => fetch(file).then((r) => { if (!r.ok) throw 0; return r.json(); }).then((a) => a.map(([name, kcal, p, c, g]) => ({ name, qty: 100, unit: 'g', kcal, p: p ?? '', c: c ?? '', g: g ?? '', src, key: norm(name) }))).catch(() => null);
  const table = () => (taco ??= Promise.all(SOURCES.map(source)).then((all) => { if (all.every((a) => !a)) { taco = null; return null; } return all.flatMap((a) => a || []); }));
  function search(q, T) {
    const w = norm(q).split(/\s+/).filter(Boolean);
    if (!w.length) return Object.values(stores.foods).sort((a, b) => (b.uses || 0) - (a.uses || 0) || (b.updatedAt || 0) - (a.updatedAt || 0)).slice(0, 6);
    const hit = (a) => a.filter((f) => w.every((x) => f.key.includes(x))).sort((a, b) => b.key.startsWith(w[0]) - a.key.startsWith(w[0]) || a.key.length - b.key.length);
    return [...hit(Object.values(stores.foods).map((f) => ({ ...f, key: norm(f.name) }))), ...hit(T || [])].slice(0, 12);
  }
  // Alimentos parecidos (seus e das tabelas) para a IA escolher; o primeiro termo precisa aparecer.
  async function candidates(q) {
    const w = norm(q).split(/[^a-z0-9]+/).filter((x) => x.length > 1);
    if (!w.length) return [];
    const pool = [...Object.values(stores.foods).map((f) => ({ ...f, src: f.src || 'seus alimentos', key: norm(f.name) })), ...(await table() || [])];
    const score = (f) => w.filter((x) => f.key.includes(x)).length;
    return pool.filter((f) => f.key.includes(w[0]) && f.kcal !== '' && (!measure(f.unit) || f.w))
      .map((f) => [score(f), f]).sort((a, b) => b[0] - a[0] || b[1].key.startsWith(w[0]) - a[1].key.startsWith(w[0]) || a[1].key.length - b[1].key.length)
      .slice(0, 10).map(([, f]) => f);
  }
  // mealId é a refeição de destino, ou o rascunho quando se está montando uma refeição pronta
  // refeições ainda não criadas no dia, oferecidas na troca: só entram ao salvar o alimento
  let pending = [];
  function mealTargets() {
    if (tab === 'plano') return plan().meals.filter((m) => applies(m, weekday())).map(viewed);
    const M = log.meals.filter((x) => !x.skip);
    pending = MEALS.filter((n) => !M.some((x) => norm(x.name) === norm(n))).map((name) => pending.find((p) => p.name === name) || { id: uid(), name, time: '', items: [] });
    return [...M, ...pending];
  }
  const byHour = () => { const h = new Date().getHours(); return MEALS[h < 10 ? 0 : h < 12 ? 1 : h < 15 ? 2 : h < 18 ? 3 : h < 22 ? 6 : 7]; };
  function quickAdd() {
    const M = log.meals.filter((x) => !x.skip), now = new Date(), mins = (s) => { const [h, m] = s.split(':'); return h * 60 + +m; };
    const timed = log.date === today() ? M.filter((x) => x.time) : [], at = now.getHours() * 60 + now.getMinutes();
    const t = timed.sort((a, b) => Math.abs(mins(a.time) - at) - Math.abs(mins(b.time) - at))[0] || M.find((x) => norm(x.name) === norm(byHour())) || M.find((x) => !x.done) || M[M.length - 1];
    const id = t?.id || mealTargets().find((x) => x.name === byHour()).id;
    opened.set(mealKey(id), true); foodForm(id);
  }
  function foodForm(mealId, it, saved, replaces) {
    const draft = typeof mealId === 'object' ? mealId : null;
    const apply = (fn) => { if (draft) { fn(draft); comboForm(draft); } else change(mealId, fn); };
    let base = it && it.qty ? clone(it) : null, found = [], unit = it?.unit || 'g';
    const typed = {}, U = [...new Set([unit, ...UNITS])]; // pesos já informados neste formulário, por medida
    const targets = draft || it || replaces ? [] : mealTargets(); // só ao incluir dá para trocar a refeição
    const find = () => draft || meals().find((x) => x.id === mealId) || targets.find((x) => x.id === mealId);
    let meal = find();
    const subtitle = () => {
      if (draft) return esc(draft.name || 'Nova refeição pronta');
      const opt = meal?.options?.find((o) => o.id === meal.option);
      return [meal && esc(meal.name), meal?.time && esc(meal.time), opt && 'Opção ' + esc(opt.name)].filter(Boolean).join(' · ');
    };
    dlg.innerHTML = `<form method="dialog" id="df"><div class="sheethead"><div><h2>${it ? 'Editar alimento' : 'Adicionar alimento'}</h2><p class="mute" id="dsub"></p></div><button type="button" class="x" ${draft ? `id="dback" aria-label="Voltar">${ICON.left}` : `data-x aria-label="Fechar">${ICON.close}`}</button></div>
      ${targets.length ? `<label id="dpick">Refeição<select id="dmeal">${targets.map((x) => `<option value="${esc(x.id)}"${x.id === mealId ? ' selected' : ''}>${esc(x.name)}${pending.includes(x) ? ' (nova)' : ''}</option>`).join('')}</select></label>` : ''}
      <label id="dnl">Alimento<input id="dn" type="search" required maxlength="100" autocomplete="off" placeholder="Busque ou digite um novo" value="${esc(it?.name)}"></label><p class="mute" id="drec" hidden>Usados com frequência</p><div class="list results" id="dres" role="group" aria-label="Resultados da busca"></div>
      <p class="chosen" id="dhead" hidden><strong id="dchosen"></strong><button type="button" class="link" id="dchg">Trocar alimento</button></p>
      <div id="dform"><div class="qty"><label for="dq">Quantidade</label><div class="stepper"><button type="button" data-s="-1" aria-label="Diminuir">${ICON.minus}</button><input id="dq" inputmode="decimal" maxlength="8" autocomplete="off" required value="${esc(br(it?.qty ?? 100))}"><button type="button" data-s="1" aria-label="Aumentar">${ICON.plus}</button><select id="du" aria-label="Unidade"></select></div><span class="mute" id="dqt"></span></div>
      <div id="dwbox" hidden><label>Gramas na medida<input id="dw" inputmode="decimal" maxlength="6" autocomplete="off" value="${esc(br(it?.w ?? ''))}"></label></div>
      <div class="units quick" role="group" aria-label="Quantidades comuns" id="dquick"></div>
      <div class="preview" id="dpv" role="status"></div>
      <details id="dmore"${it && it.kcal === '' ? ' open' : ''}><summary id="dsm">Editar valores manualmente</summary><div class="two">${K.map(([k, n, u]) => field('dv-' + k, `${n} (${u})`, it?.[k])).join('')}</div></details>
      <p class="mute" id="dhint" role="status">Os valores valem para a quantidade informada.</p></div>
      ${saved ? `<p class="mute" id="dsaved" role="status">${esc(saved)}</p>` : ''}
      <div class="sheetfoot"><button class="btn main" type="submit">${it ? 'Salvar' : 'Adicionar'}</button>${it ? '<button class="btn red" type="button" id="ddel">Excluir</button>' : '<button class="btn" type="submit" value="more">Adicionar e continuar</button>'}</div></form>`;
    const f = $('df'), el = (k) => $('dv-' + k), vals = () => Object.fromEntries(K.map(([k]) => [k, val(el(k).value)]));
    let chosen = !!it; // etapa 1: escolher o alimento; etapa 2: quantidade e unidade
    const reveal = () => { // tela 1: refeição e alimento; tela 2: quantidade e valores
      const two = chosen && !!$('dn').value.trim(), solo = two && !it;
      $('dform').hidden = !two; f.querySelector('.sheetfoot').hidden = !two; $('dnl').hidden = solo; $('dhead').hidden = !solo; $('dchosen').textContent = $('dn').value.trim();
      if ($('dpick')) $('dpick').hidden = two; $('dsub').innerHTML = it ? subtitle() : two ? '2. Quantidade · ' + subtitle() : draft ? '1. Escolha o alimento' : '1. Escolha a refeição e o alimento';
    };
    const hint = (t) => ($('dhint').textContent = t), more = () => ($('dmore').open = true);
    const wbox = () => { $('dwbox').hidden = !measure(unit); $('dw').parentElement.firstChild.textContent = 'Gramas em 1 ' + unit; };
    const wval = () => (measure(unit) ? val($('dw').value) || 0 : 0);
    const plural = (q, u) => (q > 1 ? PLURAL[u] || u : u);
    const chips = () => {
      if (!U.includes(unit)) U.unshift(unit);
      $('du').innerHTML = U.map((u) => `<option value="${esc(u)}"${u === unit ? ' selected' : ''}>${esc(u)}</option>`).join('');
      $('dquick').innerHTML = (measure(unit) ? [1, 2, 3, 4] : [50, 100, 150, 200]).map((n) => `<button type="button" data-q="${n}">${n} ${esc(measure(unit) ? plural(n, unit) : unit)}</button>`).join('');
    };
    // prévia sempre visível: valores do item e como fica a refeição
    const preview = () => {
      const v = vals(), k = v.kcal === '' ? est(v) : v.kcal, q = val($('dq').value), g = grams({ qty: q, unit, w: wval() });
      $('dqt').textContent = measure(unit) && g ? `${br(q)} ${plural(q, unit)} ≈ ${br(r1(g))} g` : '';
      if (k === '') { $('dpv').innerHTML = '<span class="mute">Escolha um alimento da lista ou preencha os valores.</span>'; return; }
      const rest = meal ? sum([{ items: meal.items.filter((y) => y.id !== (it?.id || replaces)) }]).kcal : 0;
      $('dpv').innerHTML = `<strong>${show(k, 'kcal')} kcal</strong><span>${K.slice(1).map(([kk, n]) => `${n.charAt(0)} ${v[kk] === '' ? '–' : show(v[kk], kk)} g`).join(' · ')}</span>${meal ? `<span class="mute">${esc(meal.name || 'A refeição pronta')} passa a ter ${show(rest + k, 'kcal')} kcal</span>` : ''}`;
    };
    const guess = () => { const v = vals(), e = est(v); el('kcal').placeholder = e === '' ? '' : e; preview(); };
    const list = async () => {
      const q = $('dn').value, typed = !!q.trim(), T = typed ? await table() : []; if (!f.isConnected || q !== $('dn').value) return;
      if (!T) hint('A tabela de alimentos não carregou. Preencha os valores do rótulo.');
      const words = norm(q).split(/\s+/).filter(Boolean);
      const ready = it || draft ? [] : comboList().filter(([, c]) => words.every((w) => norm(c.name).includes(w))).sort((a, b) => (b[1].uses || 0) - (a[1].uses || 0)).slice(0, 6).map(([combo, c]) => ({ ...c, combo }));
      found = [...ready, ...search(q, T)]; $('drec').hidden = typed || !found.length; if (typed && !found.length) { chosen = true; more(); } reveal(); $('dres').innerHTML = found.map((x, i) => x.combo ? `<button type="button" data-r="${i}"><span class="t">${esc(x.name)}</span><span class="mute">Refeição pronta · ${comboInfo(x)}</span></button>` : `<div class="res"><button type="button" data-r="${i}"><span class="t">${esc(x.name)}</span><span class="mute">${x.kcal === '' ? '' : show(x.kcal, 'kcal') + ' kcal em '}${esc(amount(x))}${x.src ? ' · ' + x.src : ''}</span></button>${!it && !x.src ? `<button type="button" class="plus" data-add="${i}" aria-label="Adicionar ${esc(x.name)}, ${esc(amount(x))}">${ICON.plus}</button>` : ''}</div>`).join('') + (typed && found.length && !it ? `<button type="button" data-new><span class="t">Usar “${esc(q.trim())}” como novo alimento</span></button>` : '');
    };
    // proporção entre o que está no formulário e a referência; por peso quando os dois lados têm gramas
    const factor = (q) => { const now = grams({ qty: q, unit, w: wval() }), ref = grams(base); return now && ref ? now / ref : unit === base.unit && !base.w ? q / base.qty : 0; };
    const scale = () => { const q = val($('dq').value); if (!base || !base.qty || !q) return preview(); const n = factor(q); K.forEach(([k]) => (el(k).value = !n || base[k] === '' ? '' : br(k === 'kcal' ? Math.round(base[k] * n) : r1(base[k] * n)))); guess(); };
    function switchUnit(next) {
      const q = val($('dq').value), had = grams({ qty: q, unit, w: wval() });
      if (base && base.unit === unit && !base.w && wval()) base.w = wval(); // o peso informado permite converter
      if (wval()) typed[unit] = wval();
      const from = unit; unit = next; $('dw').value = br(typed[unit] || weight($('dn').value, unit)); wbox(); chips();
      if (measure(unit)) { if (!measure(from)) $('dq').value = 1; }
      else if (unit === 'g' && had) $('dq').value = br(r1(had));
      else if (measure(from)) $('dq').value = 100;
      if (!base) return preview();
      scale();
      if (factor(val($('dq').value))) return hint(measure(unit) ? 'Peso aproximado. Ajuste se a sua medida for diferente.' : 'Os valores acompanham a quantidade.');
      more(); hint(measure(unit) ? `Informe quantos gramas tem 1 ${unit} ou preencha os valores.` : 'Unidade trocada. Informe os valores para esta quantidade.');
    }
    clean(f);
    f.addEventListener('input', (e) => {
      const id = e.target.id;
      if (id === 'dn') { chosen = !!it; if (!it || e.target.value.trim()) list(); }
      else if (id === 'dq') scale();
      else if (id === 'dw') { if (base) { scale(); if (factor(val($('dq').value))) hint('Peso aproximado. Ajuste se a sua medida for diferente.'); } else preview(); }
      else if (id.startsWith('dv-')) { base = { ...vals(), qty: val($('dq').value), unit, w: wval() }; guess(); }
    });
    f.addEventListener('change', (e) => {
      if (e.target.id === 'dmeal') { mealId = e.target.value; meal = find(); opened.set(openKey(mealId), true); reveal(); preview(); return; }
      if (e.target.id === 'du' && e.target.value !== unit) switchUnit(e.target.value); });
    f.addEventListener('click', (e) => {
      const b = e.target.closest('button[type=button]'); if (!b) return;
      if (b.id === 'dchg') { chosen = false; base = null; reveal(); list(); $('dn').focus(); return; }
      if (b.dataset.add) return put1(found[b.dataset.add]);
      if (b.dataset.q) { $('dq').value = br(+b.dataset.q); scale(); }
      else if (b.dataset.s) { const step = measure(unit) ? 1 : 10, q = val($('dq').value) || 0, n = r1(q + b.dataset.s * step); if (n > 0) { $('dq').value = br(n); scale(); } }
    });
    // grava pelo id: quem substitui um item em texto não pode duplicá-lo
    const upsert = (x) => (m) => { const i = m.items.findIndex((y) => y.id === x.id); i < 0 ? m.items.push(x) : (m.items[i] = x); };
    // um toque: lança o alimento salvo como da última vez e mantém o formulário aberto
    const put1 = ({ name, qty, unit, w, kcal, p, c, g }) => {
      const x = { id: replaces || uid(), name, qty, unit, kcal, p, c, g, ...(w ? { w } : {}) };
      keep(x, true); dlg.close(); apply(upsert(x));
      foodForm(mealId, null, `${name} adicionado${draft ? '' : ' em ' + meal.name}.`);
    };
    $('dres').onclick = (e) => {
      if (e.target.closest('[data-new]')) { chosen = true; base = null; $('dres').innerHTML = ''; $('drec').hidden = true; reveal(); more(); hint('Informe os valores do alimento.'); $('dq').focus(); return; }
      const x = found[e.target.closest('[data-r]')?.dataset.r]; if (!x) return;
      if (x.combo) { dlg.close(); return addCombo(mealId, x.combo, replaces); }
      base = x; chosen = true; $('dn').value = x.name; reveal(); $('dres').innerHTML = ''; $('drec').hidden = true; $('dmore').open = x.kcal === '';
      unit = x.unit; chips(); $('dw').value = br(x.w ?? ''); wbox(); $('dq').value = br(x.qty); scale();
      const m = Object.keys(suggestion(x.name));
      hint(x.unit === 'g' && m.length ? `Ajuste a quantidade. Também dá para medir em ${m.join(' ou ')}.` : 'Ajuste a quantidade: os valores acompanham.'); $('dq').focus(); $('dq').select();
    };
    f.onsubmit = (e) => {
      e.preventDefault(); const name = $('dn').value.trim(), qty = val($('dq').value), v = vals(); if (!name) return;
      if (!(qty > 0)) { hint('Informe uma quantidade maior que zero.'); $('dq').focus(); return; }
      if (v.kcal === '') v.kcal = est(v);
      const x = { id: it?.id || replaces || uid(), name, qty, unit, ...v, ...(wval() > 0 ? { w: wval() } : {}) };
      keep(x, !it); dlg.close();
      const again = e.submitter?.value === 'more';
      if (draft && again) upsert(x)(draft); else apply(upsert(x));
      if (again) foodForm(mealId, null, name + ' adicionado.');
      else if (targets.length) toast(`${name} adicionado em ${meal.name}`);
    };
    if (it) $('ddel').onclick = () => { const done = draft ? null : undoable('Alimento excluído'); dlg.close(); apply((m) => (m.items = m.items.filter((y) => y.id !== it.id))); done?.(); };
    if (draft) $('dback').onclick = () => comboForm(draft);
    chips(); wbox(); guess(); reveal(); sheet();
    if (!it) list();
  }
  function keep({ id, ...x }, added) { // lembra o alimento, a última quantidade e quantas vezes foi usado
    if (x.kcal === '') return;
    const old = Object.entries(stores.foods).find(([, f]) => norm(f.name) === norm(x.name) && f.unit === x.unit);
    if (!added && old && ['qty', 'w', ...K.map(([k]) => k)].every((k) => old[1][k] === x[k])) return;
    const key = old?.[0] || uid(); x.uses = (old?.[1].uses || 0) + (added ? 1 : 0); put('foods/' + key, x); stores.foods[key] = clone(x);
  }

  /* eventos, repassados pelo app.js quando a aba Dieta está aberta (e pelo menu ⋯, que fica no diálogo) */
  function click(b) {
    if (b.dataset.tab) { tab = b.dataset.tab; render(); document.querySelector(`[data-tab="${tab}"]`)?.focus(); return; }
    if (b.dataset.opt) {
      const id = b.closest('[data-m]').dataset.m, o = b.dataset.opt;
      if (tab === 'plano') { viewing.set(id, o); render(); }
      else { opened.set(mealKey(id), true); change(id, (m) => { const same = m.done && m.option === o; sync(m); use(m, o); m.done = !same; }); } // no Diário, tocar na opção é dizer que escolheu aquela; tocar de novo desmarca
      document.querySelector(`[data-opt="${CSS.escape(o)}"]`)?.focus(); return;
    }
    if (b.dataset.wd) { planDay = +b.dataset.wd; render(); document.querySelector(`[data-wd="${planDay}"]`)?.focus(); return; }
    const a = b.dataset.a, id = b.closest('[data-m]')?.dataset.m, m = id && meals().find((x) => x.id === id);
    if (a === 'prevday' || a === 'nextday') { const d = shift(log.date, a === 'prevday' ? -1 : 1); if (d > today()) return; date = d === today() ? null : d; render(); document.querySelector(`[data-a="${a}"]:not(:disabled)`)?.focus(); }
    else if (a === 'copyday') repeat(eaten().filter(differs));
    else if (a === 'goal') goalForm();
    else if (a === 'newmeal') mealForm();
    else if (a === 'import') importForm();
    else if (a === 'quick') quickAdd();
    else if (a === 'delfood') { const k = b.dataset.f, old = clone(stores.foods[k]); delete stores.foods[k]; put('foods/' + k, null); render(); toast('Alimento excluído dos salvos', () => { stores.foods[k] = old; put('foods/' + k, old); render(); }); }
    else if (a === 'newcombo') comboForm(newCombo());
    else if (a === 'editcombo') { const k = b.dataset.c; comboForm({ id: k, name: stores.combos[k].name, items: clone(stores.combos[k].items) }); }
    else if (a === 'delcombo') removeCombo(b.dataset.c);
    else if (!m) return;
    else if (a === 'toggle') { const card = b.closest('.ex'), open = card.classList.toggle('open'); opened.set(openKey(id), open); b.setAttribute('aria-expanded', open); }
    else if (a === 'menu') menu(m);
    else if (a === 'add') { opened.set(openKey(id), true); foodForm(id); }
    else if (a === 'item') { const x = m.items.find((y) => y.id === b.dataset.i); x.text ? textForm(id, x) : foodForm(id, x); }
    else if (a === 'addtext') { opened.set(openKey(id), true); textForm(id); }
    else if (a === 'newopt') {
      const p = clone(plan()), x = p.meals.find((y) => y.id === id);
      if (!x.options) { x.options = [newOption('A', clone(x.items))]; x.option = x.options[0].id; }
      const o = newOption(letter(x.options)); x.options.push(o); viewing.set(id, o.id); opened.set(openKey(id), true); savePlan(p); render();
    } else if (a === 'delopt') {
      const done = undoable('Opção excluída'), p = clone(plan()), x = p.meals.find((y) => y.id === id);
      x.options = x.options.filter((o) => o.id !== m.option);
      if (x.options.length > 1) use(x, x.option);
      else { x.items = x.options[0]?.items || []; delete x.options; delete x.option; }
      viewing.delete(id); savePlan(p); render(); done();
    }
    else if (a === 'meal') mealForm(m);
    else if (a === 'savecombo') comboForm(newCombo(m.items));
    else if (a === 'delmeal') removeMeal(m);
    else if (a === 'split') split(id);
    else if (a === 'repeat') repeat(eaten().filter((x) => match(log.meals, x)?.id === id && differs(x)));
    else if (a === 'done') { m.done = !m.done; opened.delete(mealKey(id)); saveLog(); render(); document.querySelector(`[data-m="${CSS.escape(id)}"] [data-a="done"]`)?.focus(); }
  }
  const input = (t) => { if (t.id === 'dnote') { log.note = t.value; saveLog(); } else if (t.id === 'dtips') { const p = clone(plan()); p.tips = t.value; savePlan(p); } };
  const changeEv = (t) => { if (t.id === 'ddate' && t.value && t.value <= today()) { date = t.value === today() ? null : t.value; render(); } };
  // usado pela IA: troca as refeições do plano e devolve como desfazer
  const replaceMeals = (meals, tips) => { const old = clone(plan()); viewing.clear(); savePlan({ ...clone(old), meals, ...(tips ? { tips } : {}) }); return () => savePlan(old); };
  return { stores, plan, replaceMeals, fromAI, candidates, units: UNITS, view, agenda, openPlan, openMeal, click, input, change: changeEv };
};
