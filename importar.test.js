// Testes da importação. Rodar com: node --test importar.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const I = require('./importar.js');

const file = n => new Uint8Array(readFileSync(`${__dirname}/exemplos/${n}`));
const cats = ['Mercado', 'Transporte', 'Saúde', 'Contas', 'Moradia', 'Educação', 'Lazer', 'Outros'].map(name => ({id:I.plain(name), name, archived:false}));
const ctx = (o = {}) => ({categories:cats, rules:{}, members:[{id:'ana', name:'Ana'}, {id:'clara', name:'Clara'}], me:'ana', expenses:[], incomes:[], pending:[], ...o});
const readCsv = (n, card) => {
  const {rows} = I.parseCsv(I.decodeText(file(n))), h = I.findHeader(rows);
  return I.fromBank(rows, h, {...I.guessMapping(rows[h]), ...(card && {card})});
};

test('tipo pelo conteúdo', () => {
  assert.equal(I.detectType(file('modelo-preenchido.xlsx')), 'xlsx');
  assert.equal(I.detectType(file('conta-sgml.ofx')), 'ofx');
  assert.equal(I.detectType(file('cartao-parcelas.ofx')), 'ofx');
  assert.equal(I.detectType(file('cartao-virgula.csv')), 'csv');
  assert.equal(I.detectType(file('extrato-ponto-e-virgula.csv')), 'csv');
  assert.equal(I.detectType(new TextEncoder().encode('%PDF-1.7')), null);
});

test('datas', () => {
  assert.equal(I.parseData('09/12/2026'), '2026-12-09');
  assert.equal(I.parseData('2026-12-09'), '2026-12-09');
  assert.equal(I.parseData(46365), '2026-12-09');
  for (const bad of ['31/02/2026', '09/12/26', '', 'ontem', 12]) assert.equal(I.parseData(bad), null, String(bad));
});

test('valores', () => {
  const ok = {'R$ 1.234,56':123456, '1234.56':123456, '1.234':123400, '-10,5':-1050, '10,00 D':-1000, '(3,00)':-300, 'R$ -2.000,00':-200000, '1,234.56':123456, '10-':-1000};
  for (const [s, v] of Object.entries(ok)) assert.equal(I.parseValor(s), v, s);
  assert.equal(I.parseValor(-18.5), -1850);
  assert.ok(Number.isNaN(I.parseValor('abc')));
  assert.ok(Number.isNaN(I.parseValor('')));
});

test('normalização e limpeza', () => {
  assert.equal(I.normalize('PAG*Padaria Central 05/12 SAO PAULO BR'), 'padaria central');
  assert.equal(I.normalize('UBER *TRIP SAO PAULO BR'), 'uber trip');
  assert.equal(I.normalize('Loja Fictícia Parcela 03/10'), I.normalize('LOJA FICTICIA 04/10'));
  assert.equal(I.scrub('PIX ENVIADO Salão Ag 0000 Cc 00000-0'), 'PIX ENVIADO Salão');
  assert.equal(I.scrub('Agência 1234 Conta: 56789-0 Padaria'), 'Padaria');
  assert.equal(I.safeName('extrato_123456-7.ofx'), 'extrato_….ofx');
});

test('categorização na ordem certa', () => {
  const rules = {'supermercado x':'lazer'};
  assert.deepEqual(I.categorize('Supermercado X', 'SAUDE', cats, rules), {categoryId:'saude', source:'planilha'});
  assert.deepEqual(I.categorize('Supermercado X', '', cats, rules), {categoryId:'lazer', source:'aprendido'});
  assert.deepEqual(I.categorize('Supermercado Y', '', cats, rules), {categoryId:'mercado', source:'sugerido'});
  assert.deepEqual(I.categorize('Loja Qualquer', 'Inexistente', cats, {}), {categoryId:'', source:''});
  assert.equal(I.categorize('Consulta sexta-feira', '', cats, {}).categoryId, '');
  assert.equal(I.categorize('Mercado Livre', '', cats, {}).categoryId, '');
  const archived = cats.map(c => c.id === 'mercado' ? {...c, archived:true} : c);
  assert.equal(I.categorize('Atacadão', 'Mercado', archived, {}).categoryId, '');
});

test('CSV com ; , windows-1252, débito/crédito e linha ilegível', () => {
  const {rows, sep} = I.parseCsv(I.decodeText(file('extrato-ponto-e-virgula.csv')));
  assert.equal(sep, ';');
  assert.equal(rows[2][1], 'Feira da praça; banca 3');
  const {items, errors} = readCsv('extrato-ponto-e-virgula.csv');
  assert.deepEqual(items.map(x => [x.value, x.out]), [[3290, true], [5800, true], [123456, false], [90000, true]]);
  assert.equal(errors[0], 'Linha 6: use o formato dd/mm/aaaa.');
});

test('CSV com , e ponto decimal, fatura de cartão', () => {
  assert.equal(I.parseCsv(I.decodeText(file('cartao-virgula.csv'))).sep, ',');
  const {items} = readCsv('cartao-virgula.csv', true);
  assert.deepEqual(items.map(x => [x.value, x.out, x.pay]), [[4800, true, 'Crédito'], [123456, true, 'Crédito'], [50000, false, '']]);
});

test('cabeçalho depois de título, com datas seriais', () => {
  const rows = [['BANCO'], ['Extrato'], [], ['Data', 'Histórico', 'Valor'], [46357, 'PIX PADARIA', -18.5], [46358, 'SALDO DO DIA', 9]];
  assert.equal(I.findHeader(rows), 3);
  const {items} = I.fromBank(rows, 3, I.guessMapping(rows[3]));
  assert.deepEqual(items.map(x => [x.date, x.value, x.pay]), [['2026-12-01', 1850, 'Pix']]);
});

test('planilha modelo', () => {
  const rows = [['Data', 'Tipo', 'Categoria', 'Descrição', 'Valor', 'Forma de Pagamento', 'Destino', 'Quem gastou'],
    ['02/12/2026', 'Despesa', 'saude', 'Drogaria', '45,90', 'pix', '', 'clara'], ['05/12/2026', 'Receita Bônus', '', 'Venda', 300, '', 'Saldo Livre', ''],
    ['01/12/2026', 'Receita Fixa', '', 'Garagem', '200', '', '', ''], ['01/12/2026', 'Despesa', '', 'Sem forma', '1', '', '', '']];
  assert.ok(I.isModel(rows[0]));
  const {items, errors} = I.fromModel(rows, 0);
  assert.deepEqual(items.map(x => [x.type, x.pay, x.dest]), [['despesa', 'Pix', ''], ['bonus', '', 'livre'], ['fixa', '', '']]);
  assert.match(errors[0], /^Linha 5: a Forma/);
  const [first] = I.analyze(items, ctx());
  assert.deepEqual([first.categoryId, first.source, first.memberId], ['saude', 'planilha', 'clara']);
});

test('limite de linhas', () => {
  const rows = [['Data', 'Histórico', 'Valor'], ...Array(3001).fill(['01/12/2026', 'x', '1'])];
  assert.ok(I.fromBank(rows, 0, I.guessMapping(rows[0])).tooBig);
});

test('OFX SGML em windows-1252: acentos, sem conta e estorno', () => {
  const {items, errors} = I.parseOfx(file('conta-sgml.ofx'));
  assert.equal(errors.length, 0);
  assert.equal(items[0].desc, 'Condomínio Edifício Fictício');
  assert.equal(items[0].value, 8990);
  assert.equal(items[1].desc, 'PIX ENVIADO Salão da Esquina');
  assert.equal(items[1].pay, 'Pix');
  const rows = I.analyze(items, ctx());
  assert.deepEqual(rows.map(r => r.status), ['', '', 'ignorado', 'ignorado']);
});

test('OFX XML de cartão com parcelas', () => {
  const {items} = I.parseOfx(file('cartao-parcelas.ofx'));
  assert.deepEqual(items.map(x => x.pay), ['Crédito', 'Crédito', '']);
  assert.ok(items.every(x => x.card));  // é o que liga a leitura de parcelas
  assert.deepEqual(I.parcela(items[0].desc), {n:3, total:10, rest:'LOJA FICTICIA'});
  const rows = I.analyze(items, ctx());
  assert.equal(rows[1].categoryId, 'transporte');
  assert.equal(rows[2].reason, 'Pagamento de fatura do cartão');
});

test('nunca a mesma linha duas vezes; possível duplicado; conta; receita fixa repetida', () => {
  const read = () => I.parseOfx(file('conta-sgml.ofx')).items;
  const [a] = I.analyze(read(), ctx());
  assert.equal(I.analyze(read(), ctx({expenses:[{externo_id:a.externo_id, value:1, date:'2020-01-01'}]}))[0].status, 'importado');
  assert.equal(I.analyze(read(), ctx({expenses:[{value:8990, date:'2026-12-04'}]}))[0].status, 'duplicado');
  assert.equal(I.analyze(read(), ctx({expenses:[{value:8990, date:'2026-12-05'}]}))[0].status, '');
  const bill = I.analyze(read(), ctx({pending:[{bill:{id:'b', desc:'Condomínio'}, key:'2026-12', due:'2026-12-05', value:9000}]}))[0];
  assert.deepEqual([bill.bill.id, bill.payBill], ['b', false]);
  const same = [{date:'2026-12-01', value:100, out:true, desc:'Café'}, {date:'2026-12-01', value:100, out:true, desc:'Café'}];
  assert.equal(new Set(I.externalIds(same).map(x => x.externo_id)).size, 2);
  const sal = ['2026-10-01', '2026-11-01'].map(date => ({date, value:500000, out:false, type:'fixa', desc:'Salário'}));
  assert.deepEqual(I.analyze(sal, ctx()).map(r => r.status), ['', 'duplicado']);
});
