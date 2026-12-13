// Testes do leitor de código. Rodar com: node --test leitor-codigo.test.js
// Os códigos são montados aqui com um cálculo de DV escrito à parte do leitor.
const test = require('node:test');
const assert = require('node:assert/strict');
const { lerCodigo, _mod10, _mod11Consumo, _dataDoFator } = require('./leitor-codigo.js');

const HOJE = '2026-12-09';

// --- DVs calculados de outro jeito (índices crescentes, pesos derivados da posição) ---
function dv10(s) {
  const t = [...s].reverse().reduce((acc, d, i) => { const p = +d * (i % 2 ? 1 : 2); return acc + Math.floor(p / 10) + p % 10; }, 0);
  return String((10 - t % 10) % 10);
}
const pesos = s => [...s].reverse().reduce((acc, d, i) => acc + +d * (2 + i % 8), 0);
const dv11c = s => { const r = pesos(s) % 11; return String(r === 0 || r === 1 ? 0 : r === 10 ? 1 : 11 - r); };
const dv11b = s => { const r = 11 - pesos(s) % 11; return String([0, 10, 11].includes(r) ? 1 : r); };

// Conta de consumo: 8 + segmento + identificador + DV + valor(11) + 29 dígitos de empresa/uso livre.
function contaConsumo(seg, id, centavos, resto = '00470000000000000000201706128') {
  const sem = '8' + seg + id + String(centavos).padStart(11, '0') + resto;
  const calc = +id <= 7 ? dv10 : dv11c;
  const barras = sem.slice(0, 3) + calc(sem) + sem.slice(3);
  const linha = [0, 1, 2, 3].map(b => { const bloco = barras.slice(b * 11, b * 11 + 11); return bloco + '-' + calc(bloco); }).join(' ');
  return { barras, linha };
}
// Boleto: banco(3) + moeda(1) + DV + fator(4) + valor(10) + campo livre(25).
function boletoBancario(fator, centavos, banco = '341', livre = '1091234567891012345678900') {
  const sem = banco + '9' + String(fator).padStart(4, '0') + String(centavos).padStart(10, '0') + livre;
  const barras = sem.slice(0, 4) + dv11b(sem) + sem.slice(4);
  const c1 = barras.slice(0, 4) + barras.slice(19, 24), c2 = barras.slice(24, 34), c3 = barras.slice(34, 44);
  const fmt = c => c.slice(0, 5) + '.' + c.slice(5);
  const linha = [fmt(c1 + dv10(c1)), fmt(c2 + dv10(c2)), fmt(c3 + dv10(c3)), barras[4], barras.slice(5, 19)].join(' ');
  return { barras, linha };
}
const trocaDigito = (s, i) => s.slice(0, i) + ((+s[i] + 1) % 10) + s.slice(i + 1);

// --- Exemplos do manual FEBRABAN ---
test('DV módulo 10 e 11 do exemplo do manual (01230067896)', () => {
  assert.equal(_mod10('01230067896'), 3);
  assert.equal(_mod11Consumo('01230067896'), 0);
});

// --- Conta de consumo ---
test('luz com módulo 10 (3º dígito 6): valor, segmento e nome', () => {
  const { linha, barras } = contaConsumo('3', '6', 28750);
  for (const entrada of [linha, linha.replace(/\D/g, ''), barras]) {
    const r = lerCodigo(entrada, HOJE);
    assert.equal(r.ok, true, entrada);
    assert.deepEqual([r.tipo, r.segmento, r.nome, r.valor, r.vencimento], ['consumo', 'Luz/Gás', 'Luz', 28750, null]);
    assert.equal(r.barras, barras);
  }
});

test('água com módulo 11 (3º dígito 8) e linha com pontos e traços', () => {
  const { linha } = contaConsumo('2', '8', 12345);
  const r = lerCodigo(linha.replace(/ /g, '.'), HOJE);
  assert.equal(r.ok, true);
  assert.deepEqual([r.segmento, r.nome, r.valor], ['Água', 'Água', 12345]);
});

test('internet com 3º dígito 7 ou 9: valor de referência não é usado', () => {
  for (const id of ['7', '9']) {
    const r = lerCodigo(contaConsumo('4', id, 9990).linha, HOJE);
    assert.equal(r.ok, true, id);
    assert.equal(r.segmento, 'Telefone/Internet');
    assert.equal(r.valor, null);
  }
});

test('vários DVs de módulo 11 (cobre restos 0, 1 e 10)', () => {
  for (let v = 1; v <= 60; v++) assert.equal(lerCodigo(contaConsumo('3', '8', v * 731).linha, HOJE).ok, true, String(v));
});

test('conta de consumo com DV de bloco errado aponta o bloco', () => {
  const digitos = contaConsumo('3', '6', 28750).linha.replace(/\D/g, '');
  const r = lerCodigo(trocaDigito(digitos, 13), HOJE);
  assert.equal(r.ok, false);
  assert.match(r.erro, /bloco 2/);
});

test('conta de consumo com DV geral errado', () => {
  const { barras } = contaConsumo('3', '6', 28750);
  const r = lerCodigo(trocaDigito(barras, 3), HOJE);
  assert.equal(r.ok, false);
  assert.match(r.erro, /não confere/);
});

test('consumo com 3º dígito inválido (0 a 5) é recusado', () => {
  const barras = '8350' + '0'.repeat(40);
  assert.equal(lerCodigo(barras, HOJE).ok, false);
});

// --- Boleto bancário ---
test('boleto: valor e vencimento no ciclo novo do fator (após 22/02/2025)', () => {
  const { linha, barras } = boletoBancario(1000 + 655, 15990);  // 22/02/2025 + 655 dias
  for (const entrada of [linha, barras]) {
    const r = lerCodigo(entrada, HOJE);
    assert.equal(r.ok, true, entrada);
    assert.deepEqual([r.tipo, r.valor, r.vencimento], ['boleto', 15990, '2026-12-09']);
  }
});

test('fator de vencimento: datas de referência dos dois ciclos', () => {
  assert.equal(_dataDoFator(1000, '2001-01-01'), '2000-07-03');
  assert.equal(_dataDoFator(9999, '2025-01-01'), '2025-02-21');
  assert.equal(_dataDoFator(1000, '2025-03-01'), '2025-02-22');
  assert.equal(_dataDoFator(1001, HOJE), '2025-02-23');
  assert.equal(_dataDoFator(9999, HOJE), '2025-02-21');  // boleto antigo ainda é mais perto de hoje
  assert.equal(_dataDoFator(0, HOJE), null);
});

test('boleto sem valor e sem vencimento (valor 0, fator 0)', () => {
  const r = lerCodigo(boletoBancario(0, 0).linha, HOJE);
  assert.equal(r.ok, true);
  assert.equal(r.valor, null);
  assert.equal(r.vencimento, null);
});

test('boleto: cada campo e o DV geral são conferidos', () => {
  const d = boletoBancario(1655, 15990).linha.replace(/\D/g, '');
  assert.match(lerCodigo(trocaDigito(d, 2), HOJE).erro, /campo 1/);
  assert.match(lerCodigo(trocaDigito(d, 12), HOJE).erro, /campo 2/);
  assert.match(lerCodigo(trocaDigito(d, 25), HOJE).erro, /campo 3/);
  assert.match(lerCodigo(trocaDigito(d, 32), HOJE).erro, /não confere/);  // DV geral
  assert.match(lerCodigo(trocaDigito(d, 40), HOJE).erro, /não confere/);  // valor alterado
});

test('vários boletos válidos (DV geral de 1 a 9)', () => {
  for (let v = 1; v <= 60; v++) assert.equal(lerCodigo(boletoBancario(1600 + v, v * 997).linha, HOJE).ok, true, String(v));
});

// --- Entradas inválidas não lançam erro ---
test('entradas inválidas devolvem mensagem amigável', () => {
  for (const x of ['', '   ', null, undefined, '123', 'abc', '8'.repeat(45), '836x0000002', '1'.repeat(50)]) {
    const r = lerCodigo(x, HOJE);
    assert.equal(r.ok, false, String(x));
    assert.equal(typeof r.erro, 'string');
  }
  assert.match(lerCodigo('123', HOJE).erro, /3 números/);
});
