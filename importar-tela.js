/* Tela de importação: modal, revisão, gravação e histórico. Os leitores ficam em importar.js.
   Usa as funções do index.html só na hora do clique (este arquivo apenas declara). Nada sai do navegador. */
'use strict';

const SHEETJS = 'https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js';
const MAP_KEY = 'financas-da-casa:mapeamentos';  // colunas lembradas por cabeçalho (neste aparelho)
const OFFLINE = 'Sem internet por aqui. Ainda não salvamos: tente quando voltar.';
let sheetjs, imp;  // imp: importação em andamento

const loadSheetJs = () => sheetjs ||= new Promise((ok, fail) => {
  if (window.XLSX) return ok(window.XLSX);
  const s = Object.assign(document.createElement('script'), {src:SHEETJS});
  s.onload = () => ok(window.XLSX);
  s.onerror = () => { sheetjs = null; s.remove(); fail(new Error('Não deu para carregar o leitor de planilhas. Confira a internet e tente de novo.')); };
  document.head.append(s);
});

/* ===== Janela ===== */
function impView(title, body, buttons = '') {
  const d = $('#dlg');
  d.innerHTML = `<form novalidate><h3 id="dlg-title">${title}</h3>${body}<p class="error" role="alert"></p>
    <div class="row imp-foot"><button type="button" class="btn btn--secondary" data-imp="close">Cancelar</button>${buttons}</div></form>`;
  const form = d.querySelector('form');
  form.onsubmit = ev => ev.preventDefault();
  form.onclick = ev => { const el = ev.target.closest('[data-imp]'); if (el) impActions[el.dataset.imp](el); };
  if (!d.open) d.showModal();
  d.scrollTop = 0;
  return form;
}
const impError = msg => $('#dlg .error').textContent = msg ? '! ' + msg : '';

function openImport() {
  imp = null;
  const form = impView('Importar Excel / CSV',
    `<p>Planilhas (.xlsx, .xls, .csv) e extratos (.ofx), até 5 MB e 3.000 linhas. O arquivo é lido só aqui, no seu aparelho.</p>
    <p><button type="button" class="btn btn--secondary" data-imp="template">Baixar planilha modelo (.xlsx)</button></p>
    <label>Arquivo<input type="file" name="file" accept=".xlsx,.xls,.csv,.ofx"></label>`);
  form.elements.file.onchange = ev => readFile(ev.target.files[0]);
}

async function downloadTemplate() {
  try {
    const X = await loadSheetJs();
    const cats = STATE.categories.filter(c => !c.archived).map(c => c.name);
    const cols = [['Categoria', cats], ['Tipo', ['Despesa', 'Receita Fixa', 'Receita Bônus']], ['Forma de Pagamento', PAY],
      ['Destino (só para bônus)', ['Meta', 'Saldo Livre']], ['Quem gastou (opcional)', STATE.members.map(m => m.name)]];
    const lists = [cols.map(c => c[0]), ...Array.from({length:Math.max(...cols.map(c => c[1].length))}, (_, i) => cols.map(c => c[1][i] || ''))];
    const wb = X.utils.book_new();
    const sheet = rows => Object.assign(X.utils.aoa_to_sheet(rows), {'!cols':rows[0].map(() => ({wch:24}))});
    X.utils.book_append_sheet(wb, sheet([['Data', 'Tipo', 'Categoria', 'Descrição', 'Valor', 'Forma de Pagamento', 'Destino', 'Quem gastou']]), 'Lançamentos');
    X.utils.book_append_sheet(wb, sheet(lists), 'Listas');
    X.writeFile(wb, 'planilha-modelo-financas.xlsx');
  } catch (e) { impError(e.message); }
}

/* ===== Leitura ===== */
async function readFile(file) {
  if (!file) return;
  impError('');
  if (file.size > Importar.MAX_BYTES) return impError('O arquivo passa de 5 MB. Divida em partes menores.');
  try {
    const bytes = new Uint8Array(await file.arrayBuffer()), type = Importar.detectType(bytes);
    imp = {file:Importar.safeName(file.name)};
    if (!type) return impError('Esse arquivo não parece uma planilha nem um extrato.');
    if (type === 'ofx') return review(Importar.parseOfx(bytes));
    if (type === 'csv') return useRows(Importar.parseCsv(Importar.decodeText(bytes)).rows);
    const X = await loadSheetJs();
    // Só valores: fórmulas e macros não são lidas nem executadas.
    const wb = X.read(bytes, {type:'array', cellFormula:false, cellHTML:false, cellStyles:false, sheetRows:Importar.MAX_ROWS + 50});
    const rowsOf = name => {
      const ws = wb.Sheets[name];
      if (!ws['!ref']) return [];
      const range = X.utils.decode_range(ws['!ref']);
      range.s = {r:0, c:0};  // mantém o número da linha igual ao do Excel
      return X.utils.sheet_to_json(ws, {header:1, raw:true, defval:'', blankrows:true, range});
    };
    let names = wb.SheetNames.filter(n => rowsOf(n).length);
    if (names.includes('Lançamentos') && names.includes('Listas')) names = names.filter(n => n !== 'Listas');
    if (!names.length) return impError('A planilha está vazia.');
    if (names.length === 1) return useRows(rowsOf(names[0]));
    const form = impView('Qual aba?', select('Aba com os lançamentos', 'sheet', names.map(n => [n, n])), '<button class="btn" data-imp="sheet">Continuar</button>');
    imp.pickSheet = () => useRows(rowsOf(form.elements.sheet.value));
  } catch (e) {
    console.error(e);
    impError(/internet/.test(e.message) ? e.message : 'Não deu para ler esse arquivo. Salve de novo como .xlsx ou .csv e tente outra vez.');
  }
}

function useRows(rows) {
  const idx = Importar.findHeader(rows);
  if (idx >= 0 && Importar.isModel(rows[idx])) return review(Importar.fromModel(rows, idx));
  mappingStep(rows, idx);
}

function mappingStep(rows, idx) {
  const width = Math.max(0, ...rows.slice(0, 40).map(r => r.length));
  if (!width) return impError('O arquivo está vazio.');
  const header = Array.from({length:width}, (_, i) => String(idx >= 0 ? rows[idx][i] ?? '' : '').trim() || `Coluna ${String.fromCharCode(65 + i % 26)}`);
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(MAP_KEY)) || {}; } catch {}
  const key = Importar.headerKey(header), map = saved[key] || Importar.guessMapping(header);
  const options = [['-1', '(nenhuma)'], ...header.map((h, i) => [String(i), h])];
  const pick = (label, name) => select(label, name, options, String(map[name]));
  const preview = rows.slice(idx + 1).filter(r => r.some(c => String(c).trim())).slice(0, 4);
  const form = impView('Quais são as colunas?',
    `<div class="imp-table" tabindex="0"><table><thead><tr>${header.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead>
      <tbody>${preview.map(r => `<tr>${header.map((_, i) => `<td>${esc(/^(data|dt)\b/.test(Importar.plain(header[i])) && Importar.parseData(r[i]) ? br(Importar.parseData(r[i])) : r[i] ?? '')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` +
    pick('Data', 'date') + pick('Descrição', 'desc') + pick('Valor (negativo = saída)', 'value') +
    `<details ${map.debit >= 0 || map.credit >= 0 || map.dc >= 0 ? 'open' : ''}><summary>Colunas de débito e crédito</summary>${pick('Débito (saídas)', 'debit')}${pick('Crédito (entradas)', 'credit')}${pick('Coluna que diz D ou C', 'dc')}</details>` +
    `<label class="imp-check"><input type="checkbox" name="card" ${map.card ? 'checked' : ''}> É fatura de cartão de crédito</label>`,
    '<button class="btn" data-imp="map">Continuar</button>');
  imp.confirmMap = () => {
    const el = form.elements, m = Object.fromEntries(['date', 'desc', 'value', 'debit', 'credit', 'dc'].map(n => [n, Number(el[n].value)]));
    m.card = el.card.checked;
    if (m.date < 0 || m.desc < 0 || (m.value < 0 && m.debit < 0 && m.credit < 0)) return impError('Aponte a data, a descrição e o valor.');
    try { localStorage.setItem(MAP_KEY, JSON.stringify({...saved, [key]:m})); } catch {}
    review(Importar.fromBank(rows, idx, m));
  };
}

/* ===== Revisão ===== */
function review({items, errors, tooBig}) {
  if (tooBig) return impError('O arquivo passa de 3.000 linhas. Divida em partes menores.');
  if (!items.length) return impView('Nada para importar', errorList(errors) || '<p>Não achei lançamentos nesse arquivo.</p>');
  const rows = Importar.analyze(items, {categories:STATE.categories, rules:STATE.rules, members:STATE.members,
    me:STATE.me || (STATE.members.find(m => m.role === STATE.role) || STATE.members[0])?.id,
    expenses:STATE.expenses, incomes:STATE.incomes,
    pending:occurrences(addDays(items.reduce((a, x) => x.date > a ? x.date : a, ''), 5)).filter(o => !o.paidId)});
  const groups = new Map();
  rows.forEach((r, i) => {
    r.i = i;
    const kind = r.status === 'ignorado' || r.status === 'importado' ? 'off' : r.out ? 'out' : 'in';
    const key = `${kind}|${r.padrao || i}|${r.source === 'planilha' ? r.categoryId : ''}`;
    if (!groups.has(key)) groups.set(key, {rows:[], remember:true, open:false, name:r.desc || (r.out ? 'Sem descrição' : 'Receita sem descrição')});
    groups.get(key).rows.push(r);
  });
  // "Precisa de você" primeiro; o que está desmarcado por último.
  const rank = g => g.rows.some(Importar.pending) ? 0 : g.rows.some(r => r.on) ? 1 : 2;
  imp.rows = rows;
  imp.errors = errors;
  imp.groups = [...groups.values()].sort((a, b) => rank(a) - rank(b));
  imp.groups.forEach(g => g.open = g.rows.some(r => r.on && r.type === 'bonus' && !r.dest));
  const form = impView('Revisão', '<div id="imp-body"></div>', '<button type="button" class="btn" data-imp="commit" id="imp-ok">Importar</button>');
  form.onchange = reviewChange;
  drawReview();
}

const errorList = errors => errors.length ? `<details class="imp-errors"><summary><span class="status status--warn"><span aria-hidden="true">!</span> ${errors.length} linha(s) não deu para ler</span></summary><ul>${errors.slice(0, 200).map(e => `<li>${esc(e)}</li>`).join('')}</ul></details>` : '';

const SOURCE = {planilha:['✓', 'Da planilha', 'ok'], aprendido:['✓', 'Aprendido', 'ok'], sugerido:['~', 'Sugerido', 'wait'], escolhido:['✓', 'Escolhido', 'ok']};
function seal(r) {
  const [icon, text, k] = !r.on ? (r.status === 'duplicado' ? ['⧉', 'Possível duplicado', 'warn'] : ['⊘', 'Ignorado', 'wait'])
    : Importar.pending(r) ? ['!', 'Precisa de você', 'warn'] : SOURCE[r.source] || ['✓', 'Pronto', 'ok'];
  return `<span class="status status--${k}"><span aria-hidden="true">${icon}</span>${text}</span>`;
}
const catOptions = () => [['', 'Escolha a categoria'], ...STATE.categories.filter(c => !c.archived).map(c => [c.id, `${c.icon} ${c.name}`])];
const TYPE_NAME = {despesa:'Despesa', bonus:'Receita Bônus', fixa:'Receita Fixa'};
const selectFor = (attrs, label, options, current) => `<label>${label}<select ${attrs}>${options.map(([v, t]) => `<option value="${esc(v)}" ${v === current ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;

function rowHtml(r) {
  const p = r.type === 'despesa' && r.card && Importar.parcela(r.desc);
  const at = f => `data-row="${r.i}" data-f="${f}"`;
  return `<li class="imp-row"><label class="imp-check"><input type="checkbox" ${at('on')} ${r.on ? 'checked' : ''} ${r.status === 'importado' ? 'disabled' : ''}>
      <span class="grow">${br(r.date)} · ${TYPE_NAME[r.type]}<br>${esc(r.desc || 'Sem descrição')}</span><span class="money">${r.out ? '−' : '+'} ${brl(r.value)}</span></label>
    ${seal(r)}${r.reason && !r.on ? `<p class="muted">${esc(r.reason)}</p>` : ''}${p ? `<p class="muted">Parcela ${p.n}/${p.total}</p>` : ''}
    ${r.out ? `<p class="muted">Categoria: ${r.categoryId ? esc(cat(r.categoryId).name) : 'falta escolher'} · ${r.pay}</p>` : ''}
    ${r.on && r.out ? selectFor(at('memberId'), 'Quem gastou', STATE.members.map(m => [m.id, m.name]), r.memberId) : ''}
    ${r.on && !r.out && r.bank ? selectFor(at('type'), 'Entra como', [['bonus', 'Receita Bônus'], ['fixa', 'Receita Fixa']], r.type) : ''}
    ${r.on && r.type === 'fixa' ? '<p class="status status--warn"><span aria-hidden="true">!</span> Receita fixa muda o limite deste mês e dos próximos</p>' : ''}
    ${r.on && r.type === 'bonus' ? selectFor(at('dest'), 'Destino', [['', 'Escolha o destino'], ['meta', 'Meta de Economia'], ['livre', 'Saldo Livre']], r.dest) : ''}
    ${r.on && r.bill ? `<label class="imp-check"><input type="checkbox" ${at('payBill')} ${r.payBill ? 'checked' : ''}> Marcar a conta ${esc(r.bill.desc)} (${br(r.bill.due)}) como paga</label>` : ''}</li>`;
}

function groupHtml(g, n) {
  const first = g.rows[0], marked = g.rows.filter(r => r.on), expense = first.out && marked.length > 0;
  const cats = [...new Set(g.rows.map(r => r.categoryId))];
  return `<div class="card imp-group"><div class="row"><strong class="grow">${esc(g.name)}</strong><span class="money">${brl(sum(g.rows))}</span></div>
    <p class="muted">${g.rows.length} lançamento(s) · ${marked.length} marcado(s)</p>${seal(marked.find(Importar.pending) || marked[0] || first)}
    ${expense ? selectFor(`data-group="${n}" data-f="categoryId"`, 'Categoria', catOptions(), cats.length === 1 ? cats[0] : '') +
      (first.padrao ? `<label class="imp-check"><input type="checkbox" data-group="${n}" data-f="remember" ${g.remember ? 'checked' : ''}> Lembrar para as próximas</label>` : '') : ''}
    <details data-open="${n}" ${g.open ? 'open' : ''}><summary>Ver lançamentos</summary><ul class="list">${g.open ? g.rows.map(rowHtml).join('') : ''}</ul></details></div>`;
}

// Totais do que está marcado e o efeito nos limites de cada mês.
function summaryHtml(marked) {
  const out = marked.filter(r => r.type === 'despesa'), income = marked.filter(r => r.type !== 'despesa');
  const line = (label, v) => `<li><span class="grow">${label}</span><span class="money">${brl(v)}</span></li>`;
  const byCat = STATE.categories.map(c => [c, sum(out.filter(r => r.categoryId === c.id))]).filter(([, v]) => v);
  const effects = [...new Set(out.map(r => keyOf(r.date)))].sort().flatMap(k => byCat.flatMap(([c]) => {
    const added = sum(out.filter(r => r.categoryId === c.id && keyOf(r.date) === k)), limit = limitsOf(k)[c.id];
    if (!added || !limit) return [];
    const pct = (spentIn(k, c.id) + added) / limit * 100, [s, icon] = level(pct);
    return [`<li><span class="status status--${s}"><span aria-hidden="true">${icon}</span>${esc(c.name)} vai para ${Math.round(pct)}% do limite de ${monthLabel(k)}</span></li>`];
  }));
  const fixed = sum(income.filter(r => r.type === 'fixa'));
  const limitNow = summary().limit;
  return `<div class="card"><h3>Resumo</h3><ul class="list">${line('Despesas', sum(out))}${line('Receitas', sum(income))}${byCat.map(([c, v]) => line(`${esc(c.icon)} ${esc(c.name)}`, v)).join('')}</ul>
    ${effects.length ? `<ul class="list">${effects.join('')}</ul>` : '<p class="muted">Nenhum limite por categoria é afetado.</p>'}
    ${fixed ? `<p class="status status--warn"><span aria-hidden="true">!</span> A receita fixa nova soma ${brl(Math.round(fixed * (100 - STATE.settings.rate) / 100))} ao limite do mês (hoje ${brl(limitNow)})</p>` : ''}</div>`;
}

const tableHtml = rows => `<div class="imp-table" tabindex="0"><table><thead><tr><th>Data</th><th>Tipo</th><th>Descrição</th><th>Valor</th><th>Importar</th></tr></thead><tbody>${rows.map(r =>
  `<tr><td>${br(r.date)}</td><td>${TYPE_NAME[r.type]}</td><td>${esc(r.desc)}</td><td class="money">${r.out ? '−' : '+'} ${brl(r.value)}</td><td>${r.on ? 'Sim' : 'Não'}</td></tr>`).join('')}</tbody></table></div>`;

function drawReview() {
  const d = $('#dlg'), top = d.scrollTop, focus = document.activeElement?.closest('#imp-body') && document.activeElement;
  const sel = focus && ['row', 'group', 'f'].filter(k => focus.dataset[k] !== undefined).map(k => `[data-${k}="${focus.dataset[k]}"]`).join('');
  const marked = imp.rows.filter(r => r.on), missing = marked.filter(Importar.pending).length;
  $('#imp-body').innerHTML = `<p class="muted">${esc(imp.file)} · ${imp.rows.length} lançamento(s)</p>
    <div class="card totals"><div><div class="muted">Total de despesas</div><span class="money">${brl(sum(marked.filter(r => r.type === 'despesa')))}</span></div>
      <div><div class="muted">Total de receitas</div><span class="money">${brl(sum(marked.filter(r => r.type !== 'despesa')))}</span></div></div>
    ${errorList(imp.errors)}
    <details id="imp-all" ${imp.table ? 'open' : ''}><summary>Ver em tabela</summary>${imp.table ? tableHtml(imp.rows) : ''}</details>
    <div class="stack">${imp.groups.map(groupHtml).join('')}${summaryHtml(marked)}</div>
    <p role="status">${missing ? `<span class="status status--warn"><span aria-hidden="true">!</span> ${missing === 1 ? 'Falta 1' : `Faltam ${missing}`} para escolher</span>` : marked.length ? `${marked.length} pronto(s) para importar.` : 'Nada marcado para importar.'}</p>`;
  $('#imp-ok').disabled = missing > 0 || !marked.length;
  // O conteúdo das listas só é montado quando a pessoa abre (arquivos grandes no celular).
  d.querySelectorAll('[data-open]').forEach(el => el.ontoggle = () => {
    const g = imp?.groups[el.dataset.open];  // o evento pode chegar depois de fechar
    if (!g || g.open === el.open) return;
    g.open = el.open;
    el.querySelector('ul').innerHTML = el.open ? g.rows.map(rowHtml).join('') : '';
  });
  $('#imp-all').ontoggle = ev => { if (imp && !!imp.table !== ev.target.open) { imp.table = ev.target.open; drawReview(); } };
  d.scrollTop = top;
  if (sel) d.querySelector(sel)?.focus({preventScroll:true});
}

function reviewChange(ev) {
  const el = ev.target, {row, group, f} = el.dataset;
  if (!f) return;
  if (group !== undefined) {
    const g = imp.groups[group];
    if (f === 'remember') return g.remember = el.checked;
    g.rows.forEach(r => Object.assign(r, {categoryId:el.value, source:el.value ? 'escolhido' : ''}));
  } else {
    const r = imp.rows[row];
    r[f] = el.type === 'checkbox' ? el.checked : el.value;
    if (f === 'on') imp.groups.forEach(g => { if (g.rows.includes(r)) g.open = true; });
  }
  drawReview();
}

/* ===== Gravação ===== */
async function existingIds(table, ids) {
  const found = [];
  for (const part of chunks(ids)) found.push(...await ok(sb.from(table).select('externo_id').in('externo_id', part)));
  return found.map(x => x.externo_id);
}

async function commitImport() {
  const button = $('#imp-ok');
  if (button.disabled) return;
  if (!DEMO && !navigator.onLine) return impError(OFFLINE);
  button.disabled = true;
  button.textContent = 'Anotando…';
  const fail = msg => { button.disabled = false; button.textContent = 'Importar'; impError(msg); };
  let marked = imp.rows.filter(r => r.on);
  if (!DEMO) {  // outra pessoa da casa pode ter importado o mesmo arquivo agora há pouco
    try {
      await saving;
      const ids = marked.map(r => r.externo_id);
      const taken = new Set([...await existingIds('expenses', ids), ...await existingIds('incomes', ids)]);
      marked = marked.filter(r => !taken.has(r.externo_id));
    } catch { return fail(OFFLINE); }
    if (!marked.length) return fail('Tudo isso já foi importado por alguém da casa. Recarregue a página para ver.');
  }
  const batch = uid(), added = {expenses:[], incomes:[]}, paid = [], rulesBefore = {...STATE.rules};
  for (const r of marked) {
    const base = {id:uid(), value:r.value, date:r.date, origem:'importado', externo_id:r.externo_id, importacao:batch};
    if (r.type !== 'despesa') {
      added.incomes.push({...base, desc:(r.desc || 'Receita importada').slice(0, 60), type:r.type, ...(r.type === 'bonus' && {dest:r.dest})});
      continue;
    }
    const p = r.card && Importar.parcela(r.desc);  // só a parcela do extrato; as futuras não são criadas
    const x = {...base, desc:(p ? p.rest : r.desc).slice(0, 60), categoryId:r.categoryId, memberId:r.memberId, pay:r.pay, att:[],
      ...(p && {group:uid(), n:p.n, total:p.total})};
    const bill = r.payBill && STATE.bills.find(b => b.id === r.bill.id);
    if (bill && !bill.paid[r.bill.key]) { x.bill = {id:bill.id, key:r.bill.key}; bill.paid[r.bill.key] = x.id; paid.push([bill, r.bill.key]); }
    added.expenses.push(x);
  }
  for (const g of imp.groups) {
    const r = g.rows.find(x => x.on && x.type === 'despesa' && x.categoryId);
    if (g.remember && r?.padrao) STATE.rules[r.padrao] = r.categoryId;
  }
  STATE.expenses.push(...added.expenses);
  STATE.incomes.push(...added.incomes);
  STATE.imports.push({id:batch, file:imp.file, at:new Date().toISOString()});

  if (await save() === false) {  // não gravou: desfaz na tela para não parecer salvo
    STATE.expenses = STATE.expenses.filter(x => x.importacao !== batch);
    STATE.incomes = STATE.incomes.filter(x => x.importacao !== batch);
    STATE.imports = STATE.imports.filter(x => x.id !== batch);
    paid.forEach(([bill, key]) => delete bill.paid[key]);
    STATE.rules = rulesBefore;
    render();
    return fail(DEMO ? 'Não deu para salvar neste aparelho.' : OFFLINE);
  }
  $('#dlg').close();
  render();
  toast(`Anotado! ${added.expenses.length + added.incomes.length} lançamento(s) importado(s).`);
  imp = null;
}

/* ===== Histórico ===== */
const importItems = id => [STATE.expenses, STATE.incomes].map(list => list.filter(x => x.importacao === id));
function renderImports() {
  $('#imports').innerHTML = `<h2>Importações</h2><ul class="list">${[...STATE.imports].sort((a, b) => b.at.localeCompare(a.at)).map(h => {
    const n = importItems(h.id).flat().length;
    return `<li style="flex-wrap:wrap"><div class="grow" style="min-width:10rem">${esc(h.file)}<div class="muted">${br(iso(new Date(h.at)))} · ${n} item(ns)</div></div>
      <button class="btn btn--secondary small-btn" data-act="imp-undo" data-id="${esc(h.id)}">Desfazer esta importação</button></li>`;
  }).join('') || '<li class="muted">Nenhuma importação ainda.</li>'}</ul>`;
}

function undoImport(id) {
  const [expenses, incomes] = importItems(id), n = expenses.length + incomes.length;
  openDialog('Desfazer importação', `<p>Apagar os ${n} lançamento(s) desta importação? Não dá para desfazer.</p>`, 'Excluir', () => {
    for (const e of expenses) {
      const bill = e.bill && STATE.bills.find(b => b.id === e.bill.id);
      if (bill && bill.paid[e.bill.key] === e.id) delete bill.paid[e.bill.key];
      dropFiles(e.att || []);
    }
    STATE.expenses = STATE.expenses.filter(x => x.importacao !== id);
    STATE.incomes = STATE.incomes.filter(x => x.importacao !== id);
    STATE.imports = STATE.imports.filter(x => x.id !== id);
  });
}

const impActions = {
  close: () => $('#dlg').close(),
  template: downloadTemplate,
  sheet: () => imp.pickSheet(),
  map: () => imp.confirmMap(),
  commit: commitImport
};
