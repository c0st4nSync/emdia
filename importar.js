/* Importação de planilhas e extratos: leitores, conversões, normalização e categorização.
   Funções puras, sem DOM. Valores em centavos; datas em "aaaa-mm-dd". Testes: importar.test.js */
(function (root) {
  'use strict';

  const MAX_BYTES = 5 * 1024 * 1024, MAX_ROWS = 3000;
  const plain = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

  /* ===== Arquivo ===== */
  // Pelo conteúdo, não pela extensão.
  function detectType(bytes) {
    if (bytes[0] === 0x50 && bytes[1] === 0x4B) return 'xlsx';
    if (bytes[0] === 0xD0 && bytes[1] === 0xCF && bytes[2] === 0x11 && bytes[3] === 0xE0) return 'xls';
    const head = decodeText(bytes.subarray(0, 4096));
    const utf16 = bytes[0] === 0xFF && bytes[1] === 0xFE;
    if (/OFXHEADER|<OFX[\s>]/i.test(head)) return 'ofx';
    if (/^\W*(<\?xml[^>]*>\s*)?<(html|table|!doctype html|workbook)/i.test(head)) return 'xls';  // "xls" de banco que é HTML ou XML
    if (!utf16 && (/^(%PDF|.PNG|GIF8)/.test(head) || /[\x00-\x08\x0E-\x1F]/.test(head))) return null;  // outro binário
    return 'csv';
  }
  function decodeText(bytes, charset) {
    if (bytes[0] === 0xEF && bytes[1] === 0xBB && bytes[2] === 0xBF) return new TextDecoder('utf-8').decode(bytes);
    if (bytes[0] === 0xFF && bytes[1] === 0xFE) return new TextDecoder('utf-16le').decode(bytes);
    if (charset) return new TextDecoder(charset).decode(bytes);
    try { return new TextDecoder('utf-8', {fatal:true}).decode(bytes); }
    catch { return new TextDecoder('windows-1252').decode(bytes); }
  }

  /* ===== CSV ===== */
  function detectSep(text) {
    const count = {';':0, ',':0, '\t':0};
    let quoted = false, lines = 0;
    for (const ch of text) {
      if (ch === '"') quoted = !quoted;
      else if (!quoted && ch in count) count[ch]++;
      else if (!quoted && ch === '\n' && ++lines >= 20) break;
    }
    // ";" ganha o empate: em pt-BR a vírgula costuma ser decimal.
    return count['\t'] > count[';'] && count['\t'] > count[','] ? '\t' : count[';'] && count[';'] * 2 >= count[','] ? ';' : ',';
  }
  function parseCsv(text) {
    text = text.replace(/^﻿/, '');
    const sep = detectSep(text), rows = [];
    let row = [], cell = '', quoted = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (quoted) {
        if (ch !== '"') cell += ch;
        else if (text[i + 1] === '"') { cell += '"'; i++; }
        else quoted = false;
      } else if (ch === '"' && !cell.trim()) { quoted = true; cell = ''; }
      else if (ch === sep) { row.push(cell.trim()); cell = ''; }
      else if (ch === '\n') { row.push(cell.trim()); rows.push(row); row = []; cell = ''; }
      else if (ch !== '\r') cell += ch;
    }
    if (cell || row.length) { row.push(cell.trim()); rows.push(row); }
    return {rows, sep};
  }

  /* ===== Datas e valores ===== */
  function validDate(y, m, d) {
    const t = new Date(Date.UTC(y, m - 1, d));
    return y >= 1990 && y <= 2100 && t.getUTCMonth() === m - 1 && t.getUTCDate() === d ? t.toISOString().slice(0, 10) : null;
  }
  // dd/mm/aaaa, aaaa-mm-dd ou número serial do Excel.
  function parseData(v) {
    if (typeof v === 'number') return v > 32874 && v < 73415 ? new Date(Date.UTC(1899, 11, 30) + Math.floor(v) * 864e5).toISOString().slice(0, 10) : null;
    const s = String(v ?? '').trim();
    let m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:[ T].*)?$/);
    if (m) return validDate(+m[3], +m[2], +m[1]);
    m = s.match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T].*)?$/);
    return m ? validDate(+m[1], +m[2], +m[3]) : null;
  }
  // Devolve centavos com sinal, ou NaN. Aceita "R$ 1.234,56", "1234.56", "-10", "(10,00)", "10,00 D".
  function parseValor(v) {
    if (typeof v === 'number') return Number.isFinite(v) ? Math.round(v * 100) : NaN;
    let s = String(v ?? '').replace(/R\$|\s/g, '').replace(/−/g, '-');
    let sign = 1;
    if (/^\(.*\)$/.test(s)) { sign = -1; s = s.slice(1, -1); }
    const dc = s.match(/^(.*\d)([DC])$/i);
    if (dc) { s = dc[1]; if (/d/i.test(dc[2])) sign = -1; }
    if (/^-|-$/.test(s)) sign = -1;
    s = s.replace(/^[+-]|[+-]$/g, '');
    const comma = s.lastIndexOf(','), dot = s.lastIndexOf('.');
    if (comma >= 0 && dot >= 0) s = comma > dot ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
    else if (comma >= 0) s = s.replace(',', '.');
    else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
    return /^\d+(\.\d+)?$/.test(s) ? sign * Math.round(Number(s) * 100) : NaN;
  }

  /* ===== Descrição ===== */
  // Não guardamos número de conta nem agência, nem quando vêm no meio da descrição.
  const scrub = s => String(s ?? '').replace(/(?<![\p{L}\d])(ag[eê]ncia|ag|conta|c\/c|cc|cp)(?![\p{L}])[\s.:º°]*\d[\d.\-\/xX]*/giu, '')
    .replace(/\b\d{4,}-[\dxX]\b/g, '').replace(/\s+/g, ' ').replace(/(\s*[-–|]\s*){2,}/g, ' - ').replace(/^[\s\-–|:]+|[\s\-–|:]+$/g, '');
  const safeName = s => String(s).replace(/\d{5,}(-\d)?/g, '…').slice(0, 80) || 'arquivo';

  // Chave das regras aprendidas: sem datas, parcelas, "*", códigos, UF, caixa e acentos.
  function normalize(desc) {
    const base = plain(desc).replace(/\*/g, ' ').replace(/\b\d{1,2}\/\d{1,2}(\/\d{2,4})?\b/g, ' ').replace(/\bparc(ela)?\b\.?/g, ' ').trim();
    const out = base
      .replace(/^(compra( (no|com|de))?( (debito|credito|cartao))?|pix( (enviado|recebido|transferencia))?( (para|de))?|pagamento( de)?|pagto|pgto|pag|debito automatico)\b/, ' ')
      .replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(t => t && !/\d/.test(t)).join(' ')
      .replace(/( (br|bra|sp|rj|mg|pr|rs|sc|ba|pe|ce|df|go|es))+$/, '')
      .replace(/ (sao paulo|rio de janeiro|belo horizonte|curitiba|porto alegre|brasilia|salvador|recife|fortaleza)$/, '');
    return (out || base.replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ')).slice(0, 80).trim();
  }

  const DICIONARIO = [
    ['mercado', /supermerc|\bmercado\b(?! ?(livre|pago))|\bmercad(inho|ao)\b|atacad|hortifruti|(?<!(segunda|terca|quarta|quinta|sexta)[ -])\bfeira\b/],
    ['transporte', /\bposto\b|combusti|gasolina|\buber\b|\b99(app|pop)?\b|estacionamento|pedagio/],
    ['saude', /farmacia|drogaria|\bdroga|laboratorio/],
    ['contas', /\benergia\b|eletric|saneamento|\bagua\b|\bgas\b|internet|telefon/],
    ['moradia', /aluguel|condominio/],
    ['educacao', /\bescola\b|\bcurso\b|livraria|colegio|faculdade/],
    ['lazer', /\bcinema|streaming|netflix|spotify|restaurante|\bbar\b|lanchonete|pizzaria/]
  ];
  // a) coluna da planilha  b) regra aprendida  c) dicionário  d) sem confiança.
  function categorize(desc, catName, categories, rules) {
    const active = categories.filter(c => !c.archived);
    const byName = n => active.find(c => plain(c.name) === n);
    const sheet = catName && byName(plain(catName));
    if (sheet) return {categoryId:sheet.id, source:'planilha'};
    const learned = rules[normalize(desc)];
    if (learned && active.some(c => c.id === learned)) return {categoryId:learned, source:'aprendido'};
    const text = plain(desc);
    for (const [name, re] of DICIONARIO) if (re.test(text) && byName(name)) return {categoryId:byName(name).id, source:'sugerido'};
    return {categoryId:'', source:''};
  }

  /* ===== Planilha (matriz de células) ===== */
  const HEADER_WORD = /^(data|dt\b|date|descri|historico|lancamento|valor|montante|amount|title|debito|credito|tipo|categoria|forma de pagamento|destino|quem gastou|documento|saldo|titulo|identificador)/;
  const filled = r => r.some(c => String(c ?? '').trim() !== '');
  // Acha o cabeçalho mesmo com título ou logo antes. -1 = não há.
  function findHeader(rows) {
    let best = -1, score = 1;
    rows.slice(0, 40).forEach((r, i) => {
      const n = r.filter(c => typeof c === 'string' && HEADER_WORD.test(plain(c))).length;
      if (n > score) { score = n; best = i; }
    });
    if (best >= 0) return best;
    const first = rows.findIndex(r => r.some(c => typeof c === 'string' && parseData(c)));
    return first > 0 && rows[first - 1].filter(c => String(c).trim()).length >= 2 ? first - 1 : -1;
  }
  const MODEL = ['data', 'tipo', 'categoria', 'descricao', 'valor', 'forma de pagamento'];
  const isModel = header => { const h = header.map(plain); return MODEL.every(c => h.includes(c)); };
  const headerKey = header => header.map(plain).join('|');

  const parcela = desc => {
    const m = String(desc).match(/(?:\bparc(?:ela)?\.?\s*)?\b(\d{1,2})\s*\/\s*(\d{1,2})\b/i);
    return m && +m[1] >= 1 && +m[1] <= +m[2] && +m[2] >= 2 && +m[2] <= 24 ? {n:+m[1], total:+m[2], rest:scrub(String(desc).replace(m[0], ''))} : null;
  };

  function eachRow(rows, start, read) {
    const items = [], errors = [];
    const data = rows.map((r, i) => [r, i + 1]).slice(start).filter(([r]) => filled(r));
    if (data.length > MAX_ROWS) return {items, errors, tooBig:true};
    for (const [r, line] of data) {
      const out = read(r);
      if (typeof out === 'string') errors.push(`Linha ${line}: ${out}`);
      else if (out) items.push({line, ...out});
    }
    return {items, errors};
  }
  const BAD_DATE = 'use o formato dd/mm/aaaa.', BAD_VALUE = 'não entendi o valor.';

  function fromModel(rows, headerIdx) {
    const h = rows[headerIdx].map(plain), col = n => h.indexOf(n);
    const TIPOS = {despesa:'despesa', 'receita fixa':'fixa', 'receita bonus':'bonus'};
    const PAYS = {dinheiro:'Dinheiro', debito:'Débito', credito:'Crédito', pix:'Pix'};
    return eachRow(rows, headerIdx + 1, r => {
      const get = n => col(n) < 0 ? '' : r[col(n)] ?? '';
      const date = parseData(get('data')), cents = parseValor(get('valor')), type = TIPOS[plain(get('tipo'))];
      if (!date) return BAD_DATE;
      if (!type) return 'o Tipo deve ser Despesa, Receita Fixa ou Receita Bônus.';
      if (!cents) return BAD_VALUE;
      const pay = PAYS[plain(get('forma de pagamento'))];
      if (type === 'despesa' && !pay) return 'a Forma de Pagamento deve ser Dinheiro, Débito, Crédito ou Pix.';
      const dest = {meta:'meta', 'saldo livre':'livre'}[plain(get('destino'))] || '';
      return {date, value:Math.abs(cents), out:type === 'despesa', type, desc:scrub(get('descricao')), pay:type === 'despesa' ? pay : '',
        dest:type === 'bonus' ? dest : '', catName:String(get('categoria')).trim(), who:String(get('quem gastou')).trim()};
    });
  }

  // Palpite inicial para a pessoa confirmar. -1 = nenhuma coluna.
  function guessMapping(header) {
    const h = header.map(plain), find = re => h.findIndex(c => re.test(c));
    return {date:find(/^(data|dt|date)/), desc:find(/descri|historico|lancamento|estabelecimento|titulo|title|memo|detalhe/), value:find(/^(valor|montante|amount|quantia)/),
      debit:find(/^(debito|saida)/), credit:find(/^(credito|entrada)/), dc:find(/^(d\/c|c\/d|natureza|debito\/credito|tipo)$/), card:false};
  }
  const payFor = (desc, card) => card ? 'Crédito' : /\bpix\b/.test(plain(desc)) ? 'Pix' : 'Débito';
  function bankItem(date, cents, desc, card, extra) {
    const out = cents < 0;
    return {date, value:Math.abs(cents), out, type:out ? 'despesa' : 'bonus', desc, pay:out ? payFor(desc, card) : '', dest:'', catName:'', who:'', card, bank:true, ...extra};
  }
  function fromBank(rows, headerIdx, map) {
    return eachRow(rows, headerIdx + 1, r => {
      const get = i => i < 0 ? '' : r[i] ?? '';
      const desc = scrub(get(map.desc));
      if (/^saldo\b/.test(plain(desc))) return null;  // linhas de saldo não são lançamentos
      const debit = parseValor(get(map.debit)), credit = parseValor(get(map.credit));
      let cents = debit ? -Math.abs(debit) : credit ? Math.abs(credit) : parseValor(get(map.value));
      const date = parseData(get(map.date));
      if (!date) return BAD_DATE;
      if (!cents) return BAD_VALUE;
      const dc = plain(get(map.dc));
      if (/^(d|debito)$/.test(dc)) cents = -Math.abs(cents);
      else if (/^(c|credito)$/.test(dc)) cents = Math.abs(cents);
      else if (map.card && !debit && !credit) cents = -cents;  // fatura em planilha: compra vem positiva
      return bankItem(date, cents, desc, !!map.card);
    });
  }

  /* ===== OFX 1.x (SGML) e 2.x (XML) ===== */
  function parseOfx(bytes) {
    const head = decodeText(bytes.subarray(0, 600), 'windows-1252');
    const charset = /CHARSET:\s*(1252|ISO-?8859-?1)|encoding="(windows-1252|iso-8859-1)"/i.test(head) ? 'windows-1252'
      : /ENCODING:\s*UTF-?8|CHARSET:\s*UTF-?8|encoding="utf-8"/i.test(head) ? 'utf-8' : null;
    const text = decodeText(bytes, charset);
    const entity = {amp:'&', lt:'<', gt:'>', quot:'"', apos:"'"};
    const tag = (block, name) => (block.match(new RegExp(`<${name}>([^<\\r\\n]*)`, 'i'))?.[1] || '')
      .replace(/&(#x?[0-9a-f]+|\w+);/gi, (all, e) => e[0] === '#' ? String.fromCodePoint(Number('0' + e.slice(1))) : entity[e.toLowerCase()] ?? all).trim();
    const items = [], errors = [];
    // Cada trecho começa em <STMTRS> (conta) ou <CCSTMTRS> (cartão). Número de conta e agência não são lidos.
    let card = false, n = 0;
    for (const part of text.split(/(?=<(?:CC)?STMTRS>|<STMTTRN>)/i)) {
      if (/^<CCSTMTRS>/i.test(part)) card = true;
      else if (/^<STMTRS>/i.test(part)) card = false;
      if (!/^<STMTTRN>/i.test(part)) continue;
      if (++n > MAX_ROWS) return {items:[], errors, tooBig:true};
      const block = part.split(/<\/STMTTRN>|<\/BANKTRANLIST>/i)[0];
      const raw = tag(block, 'DTPOSTED');
      const date = parseData(`${raw.slice(0, 4)}-${raw.slice(4, 6)}-${raw.slice(6, 8)}`);
      const cents = parseValor(tag(block, 'TRNAMT'));
      if (!date) { errors.push(`Lançamento ${n}: data ilegível.`); continue; }
      if (!cents) { errors.push(`Lançamento ${n}: ${BAD_VALUE}`); continue; }
      const name = tag(block, 'NAME'), memo = tag(block, 'MEMO');
      const desc = scrub(!name || plain(memo).includes(plain(name)) ? memo || name : !memo || plain(name).includes(plain(memo)) ? name : `${name} - ${memo}`);
      items.push({line:n, ...bankItem(date, cents, desc, card, {fitid:tag(block, 'FITID')})});
    }
    return {items, errors};
  }

  /* ===== Duplicados, motivos para ignorar e contas ===== */
  function hash(s) {  // cyrb53
    let a = 0xdeadbeef, b = 0x41c6ce57;
    for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
    a = Math.imul(a ^ a >>> 16, 2246822507) ^ Math.imul(b ^ b >>> 13, 3266489909);
    b = Math.imul(b ^ b >>> 16, 2246822507) ^ Math.imul(a ^ a >>> 13, 3266489909);
    return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
  }
  // FITID quando existe; senão data + valor + descrição. O número final separa linhas iguais do mesmo arquivo.
  function externalIds(items) {
    const seen = {};
    for (const x of items) {
      const key = x.fitid ? `f:${hash(`${x.fitid}|${x.date}|${x.value}`)}` : `h:${hash(`${x.date}|${x.out ? '-' : ''}${x.value}|${plain(x.desc)}`)}`;
      x.externo_id = `${key}:${seen[key] = (seen[key] || 0) + 1}`;
    }
    return items;
  }
  const IGNORE = [
    [/pag(amento|to)?\.?( (de|da))? (fatura|cartao)|pagamento recebido|fatura do cartao/, 'Pagamento de fatura do cartão'],
    [/transf\w*\.? entre contas|mesma titularidade|conta propria|entre contas proprias/, 'Transferência entre contas próprias'],
    [/\baplicac|\bresgate\b|\brdb\b|\bcdb\b|poupanca automatica/, 'Aplicação ou resgate']
  ];
  const gap = (a, b) => Math.abs(Date.parse(a) - Date.parse(b)) / 864e5;
  function markIgnored(items) {
    const bank = items.filter(x => x.bank);
    for (const x of bank) x.reason = IGNORE.find(([re]) => re.test(plain(x.desc)))?.[1] || '';
    const REVERSAL = /estorno|cancelament|devoluc|reembolso/;
    for (const e of bank.filter(x => REVERSAL.test(plain(x.desc)))) {
      if (e.reason) continue;
      const pair = bank.find(x => x !== e && !x.reason && x.out !== e.out && x.value === e.value && gap(x.date, e.date) <= 30);
      if (pair) e.reason = pair.reason = 'Estorno que se anula';
    }
    return items;
  }

  // ctx: {categories, rules, members, me, expenses, incomes, pending: vencimentos ainda sem pagamento}
  function analyze(items, ctx) {
    markIgnored(externalIds(items));
    const known = new Set([...ctx.expenses, ...ctx.incomes].map(x => x.externo_id).filter(Boolean));
    const used = new Set(), fixed = ctx.incomes.filter(i => i.type === 'fixa').map(i => ({desc:normalize(i.desc), value:i.value, date:i.date}));
    return items.map(x => {
      const row = {...x, on:true, status:'', reason:x.reason || '', bill:null, payBill:false};
      row.memberId = ctx.members.find(m => plain(m.name) === plain(x.who))?.id || ctx.me;
      row.padrao = normalize(x.desc);
      Object.assign(row, x.out ? categorize(x.desc, x.catName, ctx.categories, ctx.rules) : {categoryId:'', source:''});
      if (known.has(x.externo_id)) return {...row, on:false, status:'importado', reason:'Já importado antes'};
      if (x.reason) return {...row, on:false, status:'ignorado'};
      // Entrada de extrato começa ignorada.
      const entry = x.bank && !x.out && {on:false, status:'ignorado', reason:'Entrada no extrato'};
      const same = (x.out ? ctx.expenses : ctx.incomes).find(e => !used.has(e) && e.value === x.value && gap(e.date, x.date) <= 3);
      if (same) { used.add(same); return {...row, on:false, status:'duplicado', reason:'Já anotado com o mesmo valor e data parecida'}; }
      if (entry) return {...row, ...entry};
      if (x.type === 'fixa') {
        // Receita fixa se repete sozinha: lançar de novo todo mês multiplicaria o limite.
        const again = fixed.some(f => f.desc === row.padrao && (f.value === x.value || f.date.slice(0, 7) !== x.date.slice(0, 7)));
        fixed.push({desc:row.padrao, value:x.value, date:x.date});
        if (again) return {...row, on:false, status:'duplicado', reason:'Essa receita fixa já se repete todo mês'};
      }
      if (x.out) {
        const near = ctx.pending.filter(o => !used.has(o.bill.id + o.key) && gap(o.due, x.date) <= 5 && Math.abs(o.value - x.value) <= o.value * .05)
          .sort((a, b) => Math.abs(a.value - x.value) - Math.abs(b.value - x.value) || gap(a.due, x.date) - gap(b.due, x.date))[0];
        if (near) {
          used.add(near.bill.id + near.key);
          row.bill = {id:near.bill.id, key:near.key, desc:near.bill.desc, due:near.due};
          row.payBill = near.value === x.value;  // valor igual já vem marcado; parecido, a pessoa decide
        }
      }
      return row;
    });
  }
  const pending = r => r.on && (r.type === 'despesa' ? !r.categoryId : r.type === 'bonus' && !r.dest);

  const api = {MAX_BYTES, MAX_ROWS, plain, detectType, decodeText, detectSep, parseCsv, parseData, parseValor, scrub, safeName, normalize, categorize,
    findHeader, isModel, headerKey, parcela, fromModel, guessMapping, fromBank, parseOfx, externalIds, markIgnored, analyze, pending};
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Importar = api;
})(this);
